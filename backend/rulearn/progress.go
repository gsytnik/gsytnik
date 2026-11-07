package rulearn

import (
	"encoding/binary"
	"errors"
	"math"
	"time"
	"sync"

	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/internal/assert"
	fsrs "github.com/open-spaced-repetition/go-fsrs/v4"
)

const progressRecordSize = 37

type ProgressStore struct {
	client *ent.Client
}


func NewProgressStore(client *ent.Client) *ProgressStore {
	return &ProgressStore{client: client}
}

type progressCacheEntry struct {
	blob []byte
	rowVersion int
	expiresAt time.Time
}

var progressCache = struct {
	mu sync.Mutex
	m map[int]progressCacheEntry
}{m: make(map[int]progressCacheEntry)}

const progressCacheTTL = 15 * time.Minute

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

func encodeUserProgress(progresses []*Progress) []byte {
	blob := make([]byte, progressRecordSize*len(progresses))
	for i, progress := range progresses {
		copy(blob[i*progressRecordSize:], encodeProgress(progress))
	}
	return blob
}

func decodeUserProgress(blob []byte) ([]*Progress, error) {
	if len(blob)%progressRecordSize != 0 {
		return nil, errors.New("invalid user progress blob length")
	}

	progresses := make([]*Progress, len(blob)/progressRecordSize)
	for i := range progresses {
		p, err := decodeProgress(blob[i*progressRecordSize : (i+1)*progressRecordSize])
		if err != nil {
			return nil, err
		}
		progresses[i] = p
	}
	return progresses, nil
}

func encodeProgress(progress *Progress) []byte {
	blob := make([]byte, progressRecordSize)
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
	if len(blob) != progressRecordSize {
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
