package auth

import (
	"strings"
	"testing"
)

func TestMemoryStoreCreatePanicsOnNonCanonicalUsername(t *testing.T) {
	store := NewMemoryStore()
	defer func() {
		r := recover()
		if r == nil {
			t.Fatal("Create() did not panic")
		}
		msg, ok := r.(string)
		if !ok || !strings.Contains(msg, "canonical") {
			t.Fatalf("panic = %#v, want message mentioning canonical", r)
		}
	}()
	_ = store.Create(Account{
		Username:         "Gsytnik",
		PasswordHash:     "$argon2id$placeholder",
		RecoveryCodeHash: "$argon2id$placeholder",
	})
}

func TestMemoryStoreGetPanicsOnNonCanonicalUsername(t *testing.T) {
	store := NewMemoryStore()
	defer func() {
		r := recover()
		if r == nil {
			t.Fatal("GetByUsername() did not panic")
		}
		msg, ok := r.(string)
		if !ok || !strings.Contains(msg, "canonical") {
			t.Fatalf("panic = %#v, want message mentioning canonical", r)
		}
	}()
	_, _ = store.GetByUsername("Gsytnik")
}

func TestHashSecretEncodedShape(t *testing.T) {
	encoded, err := hashSecret("Abcdefgh1!")
	if err != nil {
		t.Fatalf("hashSecret() error = %v", err)
	}
	parts := strings.Split(encoded, "$")
	if len(parts) != 6 || parts[1] != "argon2id" {
		t.Fatalf("hashSecret() = %q, want PHC argon2id shape", encoded)
	}
	if err := verifySecret("Abcdefgh1!", encoded); err != nil {
		t.Fatalf("verifySecret() error = %v", err)
	}
}
