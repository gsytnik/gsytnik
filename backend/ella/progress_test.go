package ella

import (
	"bytes"
	"testing"
	"time"

	fsrs "github.com/open-spaced-repetition/go-fsrs/v4"
)

func TestEncodeDecodeProgressRoundTrip(t *testing.T) {
	in := &Progress{
		CardID:         42,
		Due:            1_700_000_000,
		Difficulty:     5.5,
		ScheduledDays:  12,
		Reps:           3,
		Lapses:         1,
		State:          2,
		RemainingSteps: 0,
		LastReview:     1_699_000_000,
		Stability:      2.25,
	}

	blob := encodeProgress(in)
	if len(blob) != progressBlobSize {
		t.Fatalf("encodeProgress len = %d, want %d", len(blob), progressBlobSize)
	}

	out, err := decodeProgress(blob)
	if err != nil {
		t.Fatalf("decodeProgress() error = %v", err)
	}

	if *out != *in {
		t.Fatalf("round-trip mismatch:\n got %#v\nwant %#v", out, in)
	}

	again := encodeProgress(out)
	if !bytes.Equal(blob, again) {
		t.Fatalf("re-encode produced different bytes")
	}
}

func TestDecodeProgressRejectsBadLength(t *testing.T) {
	if _, err := decodeProgress(nil); err == nil {
		t.Fatal("decodeProgress(nil) expected error")
	}
	if _, err := decodeProgress(make([]byte, progressBlobSize-1)); err == nil {
		t.Fatal("decodeProgress(short) expected error")
	}
	if _, err := decodeProgress(make([]byte, progressBlobSize+1)); err == nil {
		t.Fatal("decodeProgress(long) expected error")
	}
}

func TestEncodeProgressClampsScheduledDays(t *testing.T) {
	in := &Progress{ScheduledDays: 10000}
	out, err := decodeProgress(encodeProgress(in))
	if err != nil {
		t.Fatalf("decodeProgress() error = %v", err)
	}
	if out.ScheduledDays != 9999 {
		t.Fatalf("ScheduledDays = %d, want 9999", out.ScheduledDays)
	}
}

func TestEncodeDecodeUserProgressRoundTrip(t *testing.T) {
	in := []*Progress{
		{
			CardID:         1,
			Due:            1_700_000_000,
			Difficulty:     1.5,
			ScheduledDays:  1,
			Reps:           0,
			Lapses:         0,
			State:          0,
			RemainingSteps: 0,
			LastReview:     0,
			Stability:      0,
		},
		{
			CardID:         99,
			Due:            1_800_000_000,
			Difficulty:     7.25,
			ScheduledDays:  30,
			Reps:           10,
			Lapses:         2,
			State:          3,
			RemainingSteps: 1,
			LastReview:     1_750_000_000,
			Stability:      4.5,
		},
	}

	blob := encodeUserProgress(in)
	if len(blob) != progressBlobSize*len(in) {
		t.Fatalf("encodeUserProgress len = %d, want %d", len(blob), progressBlobSize*len(in))
	}

	out, err := decodeUserProgress(blob)
	if err != nil {
		t.Fatalf("decodeUserProgress() error = %v", err)
	}
	if len(out) != len(in) {
		t.Fatalf("len(out) = %d, want %d", len(out), len(in))
	}
	for i := range in {
		if *out[i] != *in[i] {
			t.Fatalf("record %d mismatch:\n got %#v\nwant %#v", i, out[i], in[i])
		}
	}
}

func TestEncodeDecodeUserProgressEmpty(t *testing.T) {
	blob := encodeUserProgress(nil)
	if len(blob) != 0 {
		t.Fatalf("encodeUserProgress(nil) len = %d, want 0", len(blob))
	}
	out, err := decodeUserProgress(blob)
	if err != nil {
		t.Fatalf("decodeUserProgress(empty) error = %v", err)
	}
	if len(out) != 0 {
		t.Fatalf("len(out) = %d, want 0", len(out))
	}
}

func TestDecodeUserProgressRejectsBadLength(t *testing.T) {
	if _, err := decodeUserProgress(make([]byte, 1)); err == nil {
		t.Fatal("decodeUserProgress(1 byte) expected error")
	}
	if _, err := decodeUserProgress(make([]byte, progressBlobSize+1)); err == nil {
		t.Fatal("decodeUserProgress(record+1) expected error")
	}
}

func TestProgressFsrsRoundTrip(t *testing.T) {
	in := &Progress{
		CardID:         7,
		Due:            1_700_000_000,
		Difficulty:     5.5,
		ScheduledDays:  12,
		Reps:           3,
		Lapses:         1,
		State:          uint8(fsrs.Review),
		RemainingSteps: 0,
		LastReview:     1_699_000_000,
		Stability:      2.25,
	}

	card := progressToFsrs(in)
	if card.State != fsrs.Review {
		t.Fatalf("State = %v, want Review", card.State)
	}
	if !card.Due.Equal(time.Unix(in.Due, 0).UTC()) {
		t.Fatalf("Due = %v, want %v", card.Due, time.Unix(in.Due, 0).UTC())
	}

	out := progressFromFsrs(in.CardID, card)
	if *out != *in {
		t.Fatalf("fsrs round-trip mismatch:\n got %#v\nwant %#v", out, in)
	}
}

func TestProgressToFsrsZeroLastReview(t *testing.T) {
	card := progressToFsrs(&Progress{Due: 1_700_000_000, LastReview: 0})
	if !card.LastReview.IsZero() {
		t.Fatalf("LastReview = %v, want zero time", card.LastReview)
	}
}

func TestGetCardIdxRequiresPresentCard(t *testing.T) {
	blob := encodeUserProgress([]*Progress{
		{CardID: 10, Due: 1},
		{CardID: 20, Due: 2},
	})
	if got := getCardIdx(blob, 20); got != 1 {
		t.Fatalf("getCardIdx(20) = %d, want 1", got)
	}
	if got := getCardIdx(blob, 99); got != -1 {
		t.Fatalf("getCardIdx(99) = %d, want -1", got)
	}
	if got := getCardIdx(nil, 10); got != -1 {
		t.Fatalf("getCardIdx(nil) = %d, want -1", got)
	}
}

func TestIntroducedIDsFromBlob(t *testing.T) {
	blob := encodeUserProgress([]*Progress{
		{CardID: 10, Due: 1},
		{CardID: 20, Due: 2},
	})
	set, err := introducedIDsFromBlob(blob)
	if err != nil {
		t.Fatalf("introducedIDsFromBlob() error = %v", err)
	}
	if len(set) != 2 {
		t.Fatalf("len(set) = %d, want 2", len(set))
	}
	if _, ok := set[10]; !ok {
		t.Fatal("missing card 10")
	}
	if _, ok := set[20]; !ok {
		t.Fatal("missing card 20")
	}

	empty, err := introducedIDsFromBlob(nil)
	if err != nil {
		t.Fatalf("introducedIDsFromBlob(nil) error = %v", err)
	}
	if len(empty) != 0 {
		t.Fatalf("len(empty) = %d, want 0", len(empty))
	}

	if _, err := introducedIDsFromBlob(make([]byte, 1)); err == nil {
		t.Fatal("introducedIDsFromBlob(1 byte) expected error")
	}
}
