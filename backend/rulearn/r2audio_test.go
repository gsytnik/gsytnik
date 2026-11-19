package rulearn

import "testing"

func TestR2BaseEndpoint(t *testing.T) {
	t.Parallel()

	got, err := r2BaseEndpoint("https://abc.r2.cloudflarestorage.com/rulearn-audio")
	if err != nil {
		t.Fatalf("r2BaseEndpoint: %v", err)
	}
	want := "https://abc.r2.cloudflarestorage.com"
	if got != want {
		t.Fatalf("got %q, want %q", got, want)
	}

	if _, err := r2BaseEndpoint("not-a-url"); err == nil {
		t.Fatal("expected error for invalid endpoint")
	}
}
