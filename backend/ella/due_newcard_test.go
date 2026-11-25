package ella

import (
	"testing"
	"time"

	fsrs "github.com/open-spaced-repetition/go-fsrs/v4"
)

func TestDueIDsFromBlobIncludesFreshNewCards(t *testing.T) {
	now := time.Date(2026, 11, 24, 20, 0, 0, 0, time.UTC)
	blob := encodeProgress(progressFromFsrs(42, fsrs.NewCard(now)))

	set, err := dueIDsFromBlob(blob, now.Add(time.Second))
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := set[42]; !ok {
		t.Fatalf("expected card 42 due immediately after introduce, set=%v", set)
	}

	setEarly, err := dueIDsFromBlob(blob, now.Add(-time.Second))
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := setEarly[42]; ok {
		t.Fatal("card should not be due before introduce time")
	}
}
