package backend

import "testing"

func TestGreeting(t *testing.T) {
	got := Greeting()
	if got != "hello" {
		t.Fatalf("Greeting() = %q, want %q", got, "hello")
	}
}
