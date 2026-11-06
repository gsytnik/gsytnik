package rulearn

import (
	"bytes"
	"testing"
)

func TestEncodeDecodeProgressRoundTrip(t *testing.T) {
	in := &Progress{
		card_id:         42,
		due:             1_700_000_000,
		difficulty:      5.5,
		scheduled_days:  12,
		reps:            3,
		lapses:          1,
		state:           2,
		remaining_steps: 0,
		last_reviewed:   1_699_000_000,
		stability:       2.25,
	}

	blob := encodeProgress(in)
	if len(blob) != progressRecordSize {
		t.Fatalf("encodeProgress len = %d, want %d", len(blob), progressRecordSize)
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
	if _, err := decodeProgress(make([]byte, progressRecordSize-1)); err == nil {
		t.Fatal("decodeProgress(short) expected error")
	}
	if _, err := decodeProgress(make([]byte, progressRecordSize+1)); err == nil {
		t.Fatal("decodeProgress(long) expected error")
	}
}

func TestEncodeProgressClampsScheduledDays(t *testing.T) {
	in := &Progress{scheduled_days: 10000}
	out, err := decodeProgress(encodeProgress(in))
	if err != nil {
		t.Fatalf("decodeProgress() error = %v", err)
	}
	if out.scheduled_days != 9999 {
		t.Fatalf("scheduled_days = %d, want 9999", out.scheduled_days)
	}
}

func TestEncodeDecodeUserProgressRoundTrip(t *testing.T) {
	in := []*Progress{
		{
			card_id:         1,
			due:             1_700_000_000,
			difficulty:      1.5,
			scheduled_days:  1,
			reps:            0,
			lapses:          0,
			state:           0,
			remaining_steps: 0,
			last_reviewed:   0,
			stability:       0,
		},
		{
			card_id:         99,
			due:             1_800_000_000,
			difficulty:      7.25,
			scheduled_days:  30,
			reps:            10,
			lapses:          2,
			state:           3,
			remaining_steps: 1,
			last_reviewed:   1_750_000_000,
			stability:       4.5,
		},
	}

	blob := encodeUserProgress(in)
	if len(blob) != progressRecordSize*len(in) {
		t.Fatalf("encodeUserProgress len = %d, want %d", len(blob), progressRecordSize*len(in))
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
	if _, err := decodeUserProgress(make([]byte, progressRecordSize+1)); err == nil {
		t.Fatal("decodeUserProgress(record+1) expected error")
	}
}
