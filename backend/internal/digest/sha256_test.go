package digest

import "testing"

func TestHexSHA256(t *testing.T) {
	t.Parallel()
	if got, want := HexSHA256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"; got != want {
		t.Fatalf("HexSHA256(abc)=%q want %q", got, want)
	}
	if HexSHA256("a") == HexSHA256("b") {
		t.Fatal("different inputs produced same digest")
	}
}
