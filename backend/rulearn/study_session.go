package rulearn

import (
	"context"
	"errors"
	"sort"
	"time"

	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/catalogueitem"
	"github.com/gsytnik/gsytnik/backend/ent/section"
	"github.com/gsytnik/gsytnik/backend/ent/studycard"
	fsrs "github.com/open-spaced-repetition/go-fsrs/v4"
)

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
		return nil, errors.New("StartSession: can only start session for leaf sections")
	}

	sectionKind := resolveSectionKind(sec)
	cardIDs, err := p.sectionCardIDs(sec.ID)
	if err != nil {
		return nil, err
	}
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

	newIDs, err := p.newCards(accountID, cardIDs, sectionKind, settings)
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

func (p *ProgressStore) newCards(accountID int, cardIDs []uint32, sectionKind section.Kind, settings *ent.UserSettings) ([]uint32, error) {

	entry, err := p.GetOrCreate(accountID)
	if err != nil {
		return nil, err
	}
	rolloverDay(&entry)
	remaining := remainingNew(&entry, sectionKind, settings, len(cardIDs))
	if remaining <= 0 {
		return nil, nil
	}

	entry.blob = append([]byte(nil), entry.blob...)

	now := time.Now()
	out := make([]uint32, 0, remaining)
	writes := make([]cardWrite, 0, remaining)
	for _, id := range cardIDs {
		if getCardIdx(entry.blob, id) >= 0 {
			continue
		}
		cardBlob := encodeProgress(progressFromFsrs(id, fsrs.NewCard(now)))
		entry.blob = applyCard(entry.blob, id, cardBlob, -1)
		out = append(out, id)
		writes = append(writes, cardWrite{cardID: id, cardBlob: cardBlob})
		if len(out) == remaining {
			break
		}
	}
	if len(out) == 0 {
		return nil, nil
	}

	incrementNewToday(&entry, sectionKind, len(out))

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

func (p *ProgressStore) sectionCardIDs(sectionID int) ([]uint32, error) {
	ctx := context.Background()
	cards, err := p.client.StudyCard.Query().
		Where(studycard.HasItemWith(
			catalogueitem.HasSectionWith(section.IDEQ(sectionID)),
		)).
		WithItem().
		All(ctx)
	if err != nil {
		return nil, err
	}

	sort.SliceStable(cards, func(i, j int) bool {
		oi, oj := 0, 0
		if cards[i].Edges.Item != nil {
			oi = cards[i].Edges.Item.ItemOrder
		}
		if cards[j].Edges.Item != nil {
			oj = cards[j].Edges.Item.ItemOrder
		}
		if oi != oj {
			return oi < oj
		}
		return cards[i].ID < cards[j].ID
	})

	ids := make([]uint32, len(cards))
	for i, c := range cards {
		ids[i] = uint32(c.ID)
	}
	return ids, nil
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

func remainingNew(entry *progressCacheEntry, sectionKind section.Kind, settings *ent.UserSettings, sectionCardCount int) int {
	var remaining int
	switch sectionKind {
	case section.KindWord:
		remaining = settings.WordCardsDaily - entry.wordNewToday
	case section.KindComposition:
		remaining = settings.CompositionCardsDaily - entry.compositionNewToday
	case section.KindInflection:
		remaining = settings.InflectionCardsDaily - entry.inflectionNewToday
	default:
		// Alphabet / uncapped: limited only by cards in the section.
		return sectionCardCount
	}
	// If user reduces cap mid-day can be negative.
	return max(0, remaining)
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
