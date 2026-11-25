package main

import "testing"

func TestFillProgressSummaryLeafAndParent(t *testing.T) {
	tree := []SectionTree{
		{
			ID:   1,
			Slug: "words",
			Name: "Words",
			Children: []SectionTree{
				{ID: 2, Slug: "alphabet", Name: "Alphabet"},
				{ID: 3, Slug: "lemmas", Name: "Lemmas"},
			},
		},
	}
	leafCards := map[uint32][]uint32{
		2: {10, 11, 12},
		3: {20, 21},
	}
	introduced := map[uint32]struct{}{
		10: {},
		20: {},
		21: {},
	}
	due := map[uint32]struct{}{
		10: {},
		21: {},
	}

	summary := make(map[string]SectionProgress)
	fillProgressSummary(summary, tree[0], leafCards, introduced, due)

	alphabet := summary["alphabet"]
	if alphabet.Total != 3 || alphabet.Progressed != 1 || alphabet.Due != 1 {
		t.Fatalf("alphabet = %+v, want {Total:3 Progressed:1 Due:1}", alphabet)
	}
	lemmas := summary["lemmas"]
	if lemmas.Total != 2 || lemmas.Progressed != 2 || lemmas.Due != 1 {
		t.Fatalf("lemmas = %+v, want {Total:2 Progressed:2 Due:1}", lemmas)
	}
	words := summary["words"]
	if words.Total != 5 || words.Progressed != 3 || words.Due != 2 {
		t.Fatalf("words = %+v, want {Total:5 Progressed:3 Due:2}", words)
	}
}
