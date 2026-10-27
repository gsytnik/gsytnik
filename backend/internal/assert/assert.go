// Package assert provides always-on invariant checks for production code.
// Messages must not include secrets (passwords, tokens, raw hashes).
package assert

// That panics if cond is false. Assertions stay enabled in production builds.
func That(cond bool, msg string) {
	if !cond {
		panic("assert: " + msg)
	}
}
