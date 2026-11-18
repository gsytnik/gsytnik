package rulearn

import (
	"testing"

	"golang.org/x/text/unicode/norm"
)

func TestNormalizeTTSText(t *testing.T) {
	t.Parallel()
	cases := []struct {
		in, want string
	}{
		{"  привет  ", "привет"},
		{"Я\tработаю", "Я работаю"},
		{"а  б", "а б"},
		{"", ""},
	}
	for _, tc := range cases {
		if got := NormalizeTTSText(tc.in); got != tc.want {
			t.Fatalf("NormalizeTTSText(%q)=%q want %q", tc.in, got, tc.want)
		}
	}

	decomposed := norm.NFD.String("ё")
	if got := NormalizeTTSText(decomposed); got != norm.NFC.String(decomposed) {
		t.Fatalf("NormalizeTTSText did not NFC-compose: %q", got)
	}
	if TextHash(decomposed) != TextHash(norm.NFC.String(decomposed)) {
		t.Fatal("TextHash differs for NFD vs NFC forms")
	}
}

func TestTextHashStable(t *testing.T) {
	t.Parallel()
	if TextHash("слово") != TextHash("  слово  ") {
		t.Fatal("TextHash should ignore surrounding whitespace")
	}
	if TextHash("а") == TextHash("б") {
		t.Fatal("different text produced same hash")
	}
	if TextHash("кто-то") == TextHash("ктото") {
		t.Fatal("mid-word hyphen must remain part of the hash")
	}
}
