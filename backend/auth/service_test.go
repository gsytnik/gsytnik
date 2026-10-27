package auth

import (
	"errors"
	"strings"
	"testing"
)

const validPassword = "Abcdefgh1!"

func TestRegisterAndAuthenticate(t *testing.T) {
	svc := NewService(NewMemoryStore())

	code, err := svc.Register("Gsytnik", validPassword)
	if err != nil {
		t.Fatalf("Register() error = %v", err)
	}
	if code == "" {
		t.Fatal("Register() returned empty recovery code")
	}

	if err := svc.Authenticate("gsytnik", validPassword); err != nil {
		t.Fatalf("Authenticate() with matching password error = %v", err)
	}
	if err := svc.Authenticate("GSYTNIK", validPassword); err != nil {
		t.Fatalf("Authenticate() case-insensitive username error = %v", err)
	}
}

func TestAuthenticateWrongPassword(t *testing.T) {
	svc := NewService(NewMemoryStore())
	if _, err := svc.Register("testuser", validPassword); err != nil {
		t.Fatalf("Register() error = %v", err)
	}
	err := svc.Authenticate("testuser", "Abcdefgh2!")
	if !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("Authenticate() error = %v, want ErrInvalidCredentials", err)
	}
}

func TestAuthenticateUnknownUser(t *testing.T) {
	svc := NewService(NewMemoryStore())
	err := svc.Authenticate("nobody1", validPassword)
	if !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("Authenticate() error = %v, want ErrInvalidCredentials", err)
	}
}

func TestRegisterDuplicateUsernameCaseInsensitive(t *testing.T) {
	svc := NewService(NewMemoryStore())
	if _, err := svc.Register("gsytnik", validPassword); err != nil {
		t.Fatalf("first Register() error = %v", err)
	}
	_, err := svc.Register("Gsytnik", validPassword)
	if !errors.Is(err, ErrDuplicateUsername) {
		t.Fatalf("second Register() error = %v, want ErrDuplicateUsername", err)
	}
}

func TestRegisterRejectsWeakPasswords(t *testing.T) {
	svc := NewService(NewMemoryStore())
	cases := []struct {
		name     string
		username string
		password string
	}{
		{name: "too short", username: "testusera", password: "Ab1!short"},
		{name: "missing upper", username: "testuserb", password: "abcdefgh1!"},
		{name: "missing lower", username: "testuserc", password: "ABCDEFGH1!"},
		{name: "missing digit", username: "testuserd", password: "Abcdefgh!!"},
		{name: "missing symbol", username: "testusere", password: "Abcdefgh12"},
		{name: "leading space", username: "testuserf", password: " Abcdefgh1!"},
		{name: "trailing space", username: "testuserg", password: "Abcdefgh1! "},
		{name: "nul", username: "testuserh", password: "Abcdefgh1!\x00"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := svc.Register(tc.username, tc.password)
			if !errors.Is(err, ErrInvalidPassword) {
				t.Fatalf("Register() error = %v, want ErrInvalidPassword", err)
			}
		})
	}
}

func TestRegisterAllowsInternalSpace(t *testing.T) {
	svc := NewService(NewMemoryStore())
	password := "Abcd efgh1!"
	if _, err := svc.Register("spacey1", password); err != nil {
		t.Fatalf("Register() error = %v", err)
	}
	if err := svc.Authenticate("spacey1", password); err != nil {
		t.Fatalf("Authenticate() error = %v", err)
	}
}

func TestStoredPasswordIsNotPlaintext(t *testing.T) {
	store := NewMemoryStore()
	svc := NewService(store)
	if _, err := svc.Register("testuser", validPassword); err != nil {
		t.Fatalf("Register() error = %v", err)
	}
	account, err := store.GetByUsername("testuser")
	if err != nil {
		t.Fatalf("GetByUsername() error = %v", err)
	}
	if account.PasswordHash == validPassword {
		t.Fatal("PasswordHash stored as plaintext")
	}
	if !strings.HasPrefix(account.PasswordHash, "$argon2id$") {
		t.Fatalf("PasswordHash = %q, want argon2id encoding", account.PasswordHash)
	}
	if err := verifySecret(validPassword, account.PasswordHash); err != nil {
		t.Fatalf("verifySecret() error = %v", err)
	}
	if account.RecoveryCodeHash == "" || account.RecoveryCodeHash == validPassword {
		t.Fatalf("RecoveryCodeHash unexpected: %q", account.RecoveryCodeHash)
	}
}

func TestRegisterRejectsInvalidUsernames(t *testing.T) {
	svc := NewService(NewMemoryStore())
	cases := []string{
		"",
		" ",
		"short1",  // 6 chars
		"gen nady",
		"gen-nady",
		"gen_nady",
		"геннадий",
		"user!",
		"abcdefghijklmnopqrstuvwxyz0123456", // 33 chars
	}
	for _, username := range cases {
		t.Run(username, func(t *testing.T) {
			_, err := svc.Register(username, validPassword)
			if !errors.Is(err, ErrInvalidUsername) {
				t.Fatalf("Register(%q) error = %v, want ErrInvalidUsername", username, err)
			}
		})
	}
}

func TestAuthenticateDoesNotTrimPassword(t *testing.T) {
	svc := NewService(NewMemoryStore())
	password := "Abcdefgh1!"
	if _, err := svc.Register("testuser", password); err != nil {
		t.Fatalf("Register() error = %v", err)
	}
	err := svc.Authenticate("testuser", password+" ")
	if !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("Authenticate() error = %v, want ErrInvalidCredentials", err)
	}
}
