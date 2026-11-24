package ella

import (
	"context"
	"encoding/binary"
	"errors"
	"math"
	"sync"
	"time"

	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/account"
	"github.com/gsytnik/gsytnik/backend/ent/studycard"
	"github.com/gsytnik/gsytnik/backend/ent/userprogress"
	"github.com/gsytnik/gsytnik/backend/internal/assert"
	fsrs "github.com/open-spaced-repetition/go-fsrs/v4"
)

// ErrUnknownStudyCard is returned when grading a card ID that is not in the catalogue.
var ErrUnknownStudyCard = errors.New("study card not found")

// ErrCardNotInProgress is returned when grading a card that has not been introduced into the user's progress blob.
var ErrCardNotInProgress = errors.New("card not in user progress")

type ProgressStore struct {
	client *ent.Client
}

func NewProgressStore(client *ent.Client) *ProgressStore {
	return &ProgressStore{client: client}
}

// entry.expiresAt = time.Now().Add(progressCacheTTL)
type progressCacheEntry struct {
	blob                []byte
	rowVersion          int
	expiresAt           time.Time
	dayKey              string
	wordNewToday        int
	compositionNewToday int
	inflectionNewToday  int
	courseIntroCompleted bool
}

var progressCache = struct {
	mu sync.Mutex
	m  map[int]progressCacheEntry
}{m: make(map[int]progressCacheEntry)}

var accountProgress = struct {
	mu sync.Mutex
	m  map[int]*sync.Mutex
}{m: make(map[int]*sync.Mutex)}

var scheduler = fsrs.NewFSRS(fsrs.DefaultParam())

const progressCacheTTL = 15 * time.Minute
const progressBlobSize = 37
const progressCodecVersion = 1

type Progress struct {
	CardID         uint32
	Due            int64
	Difficulty     float32
	ScheduledDays  uint16
	Reps           uint16
	Lapses         uint16
	State          uint8
	RemainingSteps uint8
	LastReview     int64
	Stability      float32
}

var offset = struct {
	CardID, Due, Difficulty, ScheduledDays, Reps, Lapses int
	State, RemainingSteps, LastReview, Stability         int
}{
	CardID: 0, Due: 4, Difficulty: 12, ScheduledDays: 16,
	Reps: 18, Lapses: 20, State: 22, RemainingSteps: 23,
	LastReview: 24, Stability: 32,
}

type cardWrite struct {
	cardID   uint32
	cardBlob []byte
}

func (p *ProgressStore) UpdateProgress(accountID int, cardID uint32, rating fsrs.Rating) error {
	ctx := context.Background()
	exists, err := p.client.StudyCard.Query().
		Where(studycard.IDEQ(int(cardID))).
		Exist(ctx)
	if err != nil {
		return err
	}
	if !exists {
		return ErrUnknownStudyCard
	}

	lock := lockAccountProgress(accountID)
	defer lock.Unlock()
	entry, err := p.GetOrCreate(accountID)
	if err != nil {
		return err
	}
	entry.blob = append([]byte(nil), entry.blob...)

	idx := getCardIdx(entry.blob, cardID)
	if idx < 0 {
		return ErrCardNotInProgress
	}

	start := idx * progressBlobSize
	decoded, err := decodeProgress(entry.blob[start : start+progressBlobSize])
	if err != nil {
		return err
	}
	now := time.Now()
	info, err := scheduler.Next(progressToFsrs(decoded), now, rating)
	if err != nil {
		return err
	}

	cardBlob := encodeProgress(progressFromFsrs(cardID, info.Card))
	entry.blob = applyCard(entry.blob, cardID, cardBlob, idx)

	saved, err := p.upsertProgress(accountID, entry, []cardWrite{{cardID: cardID, cardBlob: cardBlob}})
	if err != nil {
		return err
	}

	cacheProgressEntry(accountID, saved)
	return nil
}

func lockAccountProgress(accountID int) *sync.Mutex {
	accountProgress.mu.Lock()
	lock, ok := accountProgress.m[accountID]
	if !ok {
		lock = &sync.Mutex{}
		accountProgress.m[accountID] = lock
	}
	accountProgress.mu.Unlock()
	lock.Lock()
	return lock
}

func (p *ProgressStore) GetOrCreate(accountID int) (progressCacheEntry, error) {

	progressCache.mu.Lock()
	if progress, ok := progressCache.m[accountID]; ok {
		if time.Now().Before(progress.expiresAt) {
			progress.expiresAt = time.Now().Add(progressCacheTTL)
			progressCache.m[accountID] = progress
			progressCache.mu.Unlock()
			return progress, nil
		}
		delete(progressCache.m, accountID)
	}
	progressCache.mu.Unlock()

	ctx := context.Background()
	row, err := p.client.UserProgress.Query().
		Where(userprogress.HasAccountWith(account.IDEQ(accountID))).
		Only(ctx)
	if ent.IsNotFound(err) {
		row, err = p.client.UserProgress.Create().SetAccountID(accountID).Save(ctx)
		if ent.IsConstraintError(err) {
			row, err = p.client.UserProgress.Query().
				Where(userprogress.HasAccountWith(account.IDEQ(accountID))).
				Only(ctx)
			if err != nil {
				return progressCacheEntry{}, err
			}
		} else if err != nil {
			return progressCacheEntry{}, err
		}
	}

	if err != nil {
		return progressCacheEntry{}, err
	}

	if row.CodecVersion != progressCodecVersion {
		return progressCacheEntry{}, errors.New("invalid codec version, contact support")
	}

	progress := progressCacheEntry{
		blob:                row.Blob,
		rowVersion:          row.RowVersion,
		expiresAt:           time.Now().Add(progressCacheTTL),
		dayKey:              row.DayKey,
		wordNewToday:        row.WordNewToday,
		compositionNewToday: row.CompositionNewToday,
		inflectionNewToday:  row.InflectionNewToday,
		courseIntroCompleted: row.CourseIntroCompleted,
	}
	progress = cacheProgressEntry(accountID, progress)
	return progress, nil
}

func (p *ProgressStore) CourseIntroCompleted(accountID int) (bool, error) {
	lock := lockAccountProgress(accountID)
	defer lock.Unlock()
	entry, err := p.GetOrCreate(accountID)
	if err != nil {
		return false, err
	}
	return entry.courseIntroCompleted, nil
}

func (p *ProgressStore) SetCourseIntroCompleted(accountID int, completed bool) error {
	lock := lockAccountProgress(accountID)
	defer lock.Unlock()
	entry, err := p.GetOrCreate(accountID)
	if err != nil {
		return err
	}
	entry.courseIntroCompleted = completed
	entry, err = p.upsertProgress(accountID, entry, []cardWrite{})
	if err != nil {
		return err
	}
	cacheProgressEntry(accountID, entry)
	return nil
}

// IntroducedCardSet returns the set of study-card IDs present in the account's progress blob.
func (p *ProgressStore) IntroducedCardSet(accountID int) (map[uint32]struct{}, error) {
	lock := lockAccountProgress(accountID)
	defer lock.Unlock()
	entry, err := p.GetOrCreate(accountID)
	if err != nil {
		return nil, err
	}
	return introducedIDsFromBlob(entry.blob)
}

// DueCardSet returns the set of study-card IDs due for review in the account's progress blob.
func (p *ProgressStore) DueCardSet(accountID int) (map[uint32]struct{}, error) {
	lock := lockAccountProgress(accountID)
	defer lock.Unlock()
	entry, err := p.GetOrCreate(accountID)
	if err != nil {
		return nil, err
	}
	return dueIDsFromBlob(entry.blob, time.Now())
}

func introducedIDsFromBlob(blob []byte) (map[uint32]struct{}, error) {
	if len(blob)%progressBlobSize != 0 {
		return nil, errors.New("invalid user progress blob length")
	}
	n := len(blob) / progressBlobSize
	set := make(map[uint32]struct{}, n)
	for i := range n {
		start := i * progressBlobSize
		set[getBlobID(blob[start:start+progressBlobSize])] = struct{}{}
	}
	return set, nil
}

func dueIDsFromBlob(blob []byte, now time.Time) (map[uint32]struct{}, error) {
	if len(blob)%progressBlobSize != 0 {
		return nil, errors.New("invalid user progress blob length")
	}
	nowUnix := now.Unix()
	n := len(blob) / progressBlobSize
	set := make(map[uint32]struct{})
	for i := range n {
		start := i * progressBlobSize
		prog, err := decodeProgress(blob[start : start+progressBlobSize])
		if err != nil {
			return nil, err
		}
		if prog.Due <= nowUnix {
			set[prog.CardID] = struct{}{}
		}
	}
	return set, nil
}

func (p *ProgressStore) upsertProgress(accountID int, entry progressCacheEntry, writes []cardWrite) (progressCacheEntry, error) {
	ctx := context.Background()
	n, err := p.client.UserProgress.Update().
		Where(
			userprogress.HasAccountWith(account.IDEQ(accountID)),
			userprogress.RowVersionEQ(entry.rowVersion),
		).
		SetBlob(entry.blob).
		SetRowVersion(entry.rowVersion + 1).
		SetDayKey(entry.dayKey).
		SetWordNewToday(entry.wordNewToday).
		SetCompositionNewToday(entry.compositionNewToday).
		SetInflectionNewToday(entry.inflectionNewToday).
		SetCourseIntroCompleted(entry.courseIntroCompleted).
		Save(ctx)
	if err != nil {
		return progressCacheEntry{}, err
	}
	if n == 1 {
		entry.rowVersion++
		return entry, nil
	}
	if n != 0 {
		return progressCacheEntry{}, errors.New("multiple progress entries found for the same account")
	}

	progressCache.mu.Lock()
	delete(progressCache.m, accountID)
	progressCache.mu.Unlock()

	fresh, err := p.GetOrCreate(accountID)
	if err != nil {
		return progressCacheEntry{}, err
	}

	fresh.blob = append([]byte(nil), fresh.blob...)
	for _, c := range writes {
		fresh.blob = applyCard(fresh.blob, c.cardID, c.cardBlob, getCardIdx(fresh.blob, c.cardID))
	}
	// Keep counter updates from the caller; conflict reload only refreshes blob base.
	fresh.dayKey = entry.dayKey
	fresh.wordNewToday = entry.wordNewToday
	fresh.compositionNewToday = entry.compositionNewToday
	fresh.inflectionNewToday = entry.inflectionNewToday
	fresh.courseIntroCompleted = entry.courseIntroCompleted

	n, err = p.client.UserProgress.Update().
		Where(
			userprogress.HasAccountWith(account.IDEQ(accountID)),
			userprogress.RowVersionEQ(fresh.rowVersion),
		).
		SetBlob(fresh.blob).
		SetRowVersion(fresh.rowVersion + 1).
		SetDayKey(fresh.dayKey).
		SetWordNewToday(fresh.wordNewToday).
		SetCompositionNewToday(fresh.compositionNewToday).
		SetInflectionNewToday(fresh.inflectionNewToday).
		SetCourseIntroCompleted(fresh.courseIntroCompleted).
		Save(ctx)
	if err != nil {
		return progressCacheEntry{}, err
	}
	if n != 1 {
		return progressCacheEntry{}, errors.New("progress version conflict after reload")
	}

	fresh.rowVersion++
	return fresh, nil
}

func getCardIdx(blob []byte, cardID uint32) int {
	n := len(blob) / progressBlobSize
	for i := range n {
		start := i * progressBlobSize
		if getBlobID(blob[start:start+progressBlobSize]) == cardID {
			return i
		}
	}
	return -1
}

func applyCard(blob []byte, cardID uint32, cardBlob []byte, idx int) []byte {
	if idx >= 0 {
		copy(blob[idx*progressBlobSize:(idx+1)*progressBlobSize], cardBlob)
		return blob
	}
	return append(blob, cardBlob...)
}

func encodeUserProgress(progresses []*Progress) []byte {
	blob := make([]byte, progressBlobSize*len(progresses))
	for i, progress := range progresses {
		copy(blob[i*progressBlobSize:], encodeProgress(progress))
	}
	return blob
}

func decodeUserProgress(blob []byte) ([]*Progress, error) {
	if len(blob)%progressBlobSize != 0 {
		return nil, errors.New("invalid user progress blob length")
	}

	progresses := make([]*Progress, len(blob)/progressBlobSize)
	for i := range progresses {
		p, err := decodeProgress(blob[i*progressBlobSize : (i+1)*progressBlobSize])
		if err != nil {
			return nil, err
		}
		progresses[i] = p
	}
	return progresses, nil
}

func encodeProgress(progress *Progress) []byte {
	blob := make([]byte, progressBlobSize)
	binary.BigEndian.PutUint32(blob[offset.CardID:], progress.CardID)
	binary.BigEndian.PutUint64(blob[offset.Due:], uint64(progress.Due))
	binary.BigEndian.PutUint32(blob[offset.Difficulty:], math.Float32bits(progress.Difficulty))
	days := min(progress.ScheduledDays, 9999)
	binary.BigEndian.PutUint16(blob[offset.ScheduledDays:], days)
	binary.BigEndian.PutUint16(blob[offset.Reps:], progress.Reps)
	binary.BigEndian.PutUint16(blob[offset.Lapses:], progress.Lapses)
	blob[offset.State] = progress.State
	blob[offset.RemainingSteps] = progress.RemainingSteps
	binary.BigEndian.PutUint64(blob[offset.LastReview:], uint64(progress.LastReview))
	stabilityBits := math.Float32bits(progress.Stability)
	binary.BigEndian.PutUint32(blob[offset.Stability:], stabilityBits)
	assert.That(
		binary.BigEndian.Uint32(blob[offset.Stability:]) == stabilityBits,
		"encodeProgress: stability encoding mismatch",
	)
	return blob
}

func decodeProgress(blob []byte) (*Progress, error) {
	if len(blob) != progressBlobSize {
		return nil, errors.New("invalid blob length")
	}
	p := &Progress{}
	p.CardID = binary.BigEndian.Uint32(blob[offset.CardID:])
	p.Due = int64(binary.BigEndian.Uint64(blob[offset.Due:]))
	p.Difficulty = math.Float32frombits(binary.BigEndian.Uint32(blob[offset.Difficulty:]))
	p.ScheduledDays = binary.BigEndian.Uint16(blob[offset.ScheduledDays:])
	p.Reps = binary.BigEndian.Uint16(blob[offset.Reps:])
	p.Lapses = binary.BigEndian.Uint16(blob[offset.Lapses:])
	p.State = blob[offset.State]
	p.RemainingSteps = blob[offset.RemainingSteps]
	p.LastReview = int64(binary.BigEndian.Uint64(blob[offset.LastReview:]))
	p.Stability = math.Float32frombits(binary.BigEndian.Uint32(blob[offset.Stability:]))
	return p, nil
}

func progressToFsrs(progress *Progress) fsrs.Card {
	var lastReview time.Time
	if progress.LastReview != 0 {
		lastReview = time.Unix(progress.LastReview, 0).UTC()
	}
	return fsrs.Card{
		Due:            time.Unix(progress.Due, 0).UTC(),
		Stability:      float64(progress.Stability),
		Difficulty:     float64(progress.Difficulty),
		ScheduledDays:  uint64(progress.ScheduledDays),
		Reps:           uint64(progress.Reps),
		Lapses:         uint64(progress.Lapses),
		State:          fsrs.State(progress.State),
		LastReview:     lastReview,
		RemainingSteps: int(progress.RemainingSteps),
	}
}

func progressFromFsrs(cardID uint32, card fsrs.Card) *Progress {
	var lastReview int64
	if !card.LastReview.IsZero() {
		lastReview = card.LastReview.Unix()
	}
	return &Progress{
		CardID:         cardID,
		Due:            card.Due.Unix(),
		Difficulty:     float32(card.Difficulty),
		ScheduledDays:  uint16(min(card.ScheduledDays, 9999)),
		Reps:           uint16(min(card.Reps, math.MaxUint16)),
		Lapses:         uint16(min(card.Lapses, math.MaxUint16)),
		State:          uint8(card.State),
		RemainingSteps: uint8(card.RemainingSteps),
		LastReview:     lastReview,
		Stability:      float32(card.Stability),
	}
}

func getBlobID(blob []byte) uint32 {
	return binary.BigEndian.Uint32(blob[offset.CardID:])
}

func cacheProgressEntry(accountID int, entry progressCacheEntry) progressCacheEntry {
	progressCache.mu.Lock()
	defer progressCache.mu.Unlock()
	entry.expiresAt = time.Now().Add(progressCacheTTL)
	progressCache.m[accountID] = entry
	return entry
}
