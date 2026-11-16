package rulearn

import (
	"context"
	"errors"
	"sort"
	"time"

	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/catalogueitem"
	"github.com/gsytnik/gsytnik/backend/ent/section"
	fsrs "github.com/open-spaced-repetition/go-fsrs/v4"
)

type sectionItem struct {
	cardIDs []uint32
}

// ErrNotLeafSection is returned when StartSession is called for a section with children.
var ErrNotLeafSection = errors.New("start session requires a leaf section")

func (p *ProgressStore) StartSession(accountID int, sectionID int) ([]uint32, error) {
	ctx := context.Background()
	sec, err := p.client.Section.Query().
		Where(section.IDEQ(sectionID)).
		WithParent().
		WithChildren().
		Only(ctx)
	if err != nil {
		return nil, err
	}

	if len(sec.Edges.Children) > 0 {
		return nil, ErrNotLeafSection
	}

	sectionKind := resolveSectionKind(sec)
	items, err := p.sectionItems(sec.ID)
	if err != nil {
		return nil, err
	}
	cardIDs := flattenItemCardIDs(items)
	settings, err := GetOrCreateSettings(context.Background(), p.client, accountID)
	if err != nil {
		return nil, err
	}

	lock := lockAccountProgress(accountID)
	defer lock.Unlock()
	dueIDs, err := p.dueCards(accountID, cardIDs, time.Now())
	if err != nil {
		return nil, err
	}

	newIDs, err := p.newCards(accountID, items, sectionKind, settings)
	if err != nil {
		return nil, err
	}

	total := make([]uint32, 0, len(dueIDs)+len(newIDs))
	total = append(total, dueIDs...)
	total = append(total, newIDs...)
	return total, nil
}

func (p *ProgressStore) dueCards(accountID int, cardIDs []uint32, now time.Time) ([]uint32, error) {
	entry, err := p.GetOrCreate(accountID)
	if err != nil {
		return nil, err
	}

	nowUnix := now.Unix()
	due := make([]uint32, 0)
	for _, id := range cardIDs {
		idx := getCardIdx(entry.blob, id)
		if idx < 0 {
			continue
		}
		start := idx * progressBlobSize
		prog, err := decodeProgress(entry.blob[start : start+progressBlobSize])
		if err != nil {
			return nil, err
		}
		if prog.Due <= nowUnix {
			due = append(due, id)
		}
	}
	return due, nil
}

func (p *ProgressStore) newCards(accountID int, items []sectionItem, sectionKind section.Kind, settings *ent.UserSettings) ([]uint32, error) {
	entry, err := p.GetOrCreate(accountID)
	if err != nil {
		return nil, err
	}
	rolloverDay(&entry)
	remaining, introduceAll := remainingNew(&entry, sectionKind, settings)
	if !introduceAll && remaining <= 0 {
		return nil, nil
	}

	entry.blob = append([]byte(nil), entry.blob...)

	now := time.Now()
	out := make([]uint32, 0)
	writes := make([]cardWrite, 0)
	itemsIntroduced := 0
	for _, item := range items {
		ids, itemWrites := introduceItem(&entry, item, now)
		if len(itemWrites) == 0 {
			continue
		}
		out = append(out, ids...)
		writes = append(writes, itemWrites...)
		itemsIntroduced++
		if !introduceAll && itemsIntroduced == remaining {
			break
		}
	}
	if itemsIntroduced == 0 {
		return nil, nil
	}

	incrementNewToday(&entry, sectionKind, itemsIntroduced)

	saved, err := p.upsertProgress(accountID, entry, writes)
	if err != nil {
		return nil, err
	}

	progressCache.mu.Lock()
	saved.expiresAt = time.Now().Add(progressCacheTTL)
	progressCache.m[accountID] = saved
	progressCache.mu.Unlock()
	return out, nil
}

func (p *ProgressStore) sectionItems(sectionID int) ([]sectionItem, error) {
	ctx := context.Background()
	rows, err := p.client.CatalogueItem.Query().
		Where(catalogueitem.HasSectionWith(section.IDEQ(sectionID))).
		WithCards().
		Order(catalogueitem.ByItemOrder()).
		All(ctx)
	if err != nil {
		return nil, err
	}

	out := make([]sectionItem, 0, len(rows))
	for _, row := range rows {
		cards := append([]*ent.StudyCard(nil), row.Edges.Cards...)
		sort.SliceStable(cards, func(i, j int) bool {
			return cards[i].ID < cards[j].ID
		})
		ids := make([]uint32, len(cards))
		for i, card := range cards {
			ids[i] = uint32(card.ID)
		}
		out = append(out, sectionItem{cardIDs: ids})
	}
	return out, nil
}

func introduceItem(entry *progressCacheEntry, item sectionItem, now time.Time) (ids []uint32, writes []cardWrite) {
	for _, id := range item.cardIDs {
		if getCardIdx(entry.blob, id) >= 0 {
			continue
		}
		cardBlob := encodeProgress(progressFromFsrs(id, fsrs.NewCard(now)))
		entry.blob = applyCard(entry.blob, id, cardBlob, -1)
		ids = append(ids, id)
		writes = append(writes, cardWrite{cardID: id, cardBlob: cardBlob})
	}
	return ids, writes
}


func flattenItemCardIDs(items []sectionItem) []uint32 {
	n := 0
	for _, item := range items {
		n += len(item.cardIDs)
	}
	ids := make([]uint32, 0, n)
	for _, item := range items {
		ids = append(ids, item.cardIDs...)
	}
	return ids
}

func resolveSectionKind(sec *ent.Section) section.Kind {
	if sec.Kind != "" {
		return sec.Kind
	}
	if sec.Edges.Parent != nil && sec.Edges.Parent.Kind != "" {
		return sec.Edges.Parent.Kind
	}
	return ""
}

func rolloverDay(entry *progressCacheEntry) {
	todayKey := time.Now().UTC().Format("2006-01-02")
	if entry.dayKey == todayKey {
		return
	}
	entry.dayKey = todayKey
	entry.wordNewToday = 0
	entry.compositionNewToday = 0
	entry.inflectionNewToday = 0
}

func remainingNew(entry *progressCacheEntry, sectionKind section.Kind, settings *ent.UserSettings) (int, bool) {
	var remaining int
	switch sectionKind {
	case section.KindWord:
		remaining = settings.WordCardsDaily - entry.wordNewToday
	case section.KindComposition:
		remaining = settings.CompositionCardsDaily - entry.compositionNewToday
	case section.KindInflection:
		remaining = settings.InflectionCardsDaily - entry.inflectionNewToday
	default:
		// Alphabet / uncapped: limited only by items in the section.
		return 0, true
	}
	// If user reduces cap mid-day can be negative.
	return max(0, remaining), false
}

func incrementNewToday(entry *progressCacheEntry, sectionKind section.Kind, amount int) {
	rolloverDay(entry)
	switch sectionKind {
	case section.KindWord:
		entry.wordNewToday += amount
	case section.KindComposition:
		entry.compositionNewToday += amount
	case section.KindInflection:
		entry.inflectionNewToday += amount
	default:
		return
	}
}
