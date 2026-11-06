package rulearn

import (
	"encoding/binary"
	"errors"
	"math"

	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

const progressRecordSize = 37

type ProgressStore struct {
	client *ent.Client
}

func NewProgressStore(client *ent.Client) *ProgressStore {
	return &ProgressStore{client: client}
}

type Progress struct {
	card_id         uint32
	due             int64
	difficulty      float32
	scheduled_days  uint16
	reps            uint16
	lapses          uint16
	state           uint8
	remaining_steps uint8
	last_reviewed   int64
	stability       float32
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
	binary.BigEndian.PutUint32(blob[offset.CardID:], progress.card_id)
	binary.BigEndian.PutUint64(blob[offset.Due:], uint64(progress.due))
	binary.BigEndian.PutUint32(blob[offset.Difficulty:], math.Float32bits(progress.difficulty))
	days := uint16(min(progress.scheduled_days, 9999))
	binary.BigEndian.PutUint16(blob[offset.ScheduledDays:], days)
	binary.BigEndian.PutUint16(blob[offset.Reps:], progress.reps)
	binary.BigEndian.PutUint16(blob[offset.Lapses:], progress.lapses)
	blob[offset.State] = progress.state
	blob[offset.RemainingSteps] = progress.remaining_steps
	binary.BigEndian.PutUint64(blob[offset.LastReview:], uint64(progress.last_reviewed))
	stabilityBits := math.Float32bits(progress.stability)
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
	p.card_id = binary.BigEndian.Uint32(blob[offset.CardID:])
	p.due = int64(binary.BigEndian.Uint64(blob[offset.Due:]))
	p.difficulty = math.Float32frombits(binary.BigEndian.Uint32(blob[offset.Difficulty:]))
	p.scheduled_days = binary.BigEndian.Uint16(blob[offset.ScheduledDays:])
	p.reps = binary.BigEndian.Uint16(blob[offset.Reps:])
	p.lapses = binary.BigEndian.Uint16(blob[offset.Lapses:])
	p.state = blob[offset.State]
	p.remaining_steps = blob[offset.RemainingSteps]
	p.last_reviewed = int64(binary.BigEndian.Uint64(blob[offset.LastReview:]))
	p.stability = math.Float32frombits(binary.BigEndian.Uint32(blob[offset.Stability:]))
	return p, nil
}
