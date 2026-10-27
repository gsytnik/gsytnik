package assert_test

import (
	"strings"
	"testing"

	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

func TestThatPanicsWithPrefix(t *testing.T) {
	defer func() {
		r := recover()
		if r == nil {
			t.Fatal("That() did not panic")
		}
		msg, ok := r.(string)
		if !ok || !strings.HasPrefix(msg, "assert: ") || !strings.Contains(msg, "demo invariant") {
			t.Fatalf("panic = %#v", r)
		}
	}()
	assert.That(false, "demo invariant")
}

func TestThatDoesNotPanicWhenTrue(t *testing.T) {
	assert.That(true, "should not panic")
}
