package auth

import (
	"crypto/rand"
	"encoding/base32"
	"errors"
	"fmt"
	"strings"

	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

// ErrInvalidCredentials is returned for unknown users and wrong passwords.
// Callers should treat both the same to avoid user enumeration.
var ErrInvalidCredentials = errors.New("invalid credentials")

const recoveryCodeBytes = 20

// Service provides account registration and authentication.
type Service struct {
	store AccountStore
}

// NewService returns a Service backed by store.
func NewService(store AccountStore) *Service {
	return &Service{store: store}
}

// Register creates an account and returns the one-time plaintext recovery code.
func (s *Service) Register(username, password string) (recoveryCode string, err error) {
	canonical, err := normalizeUsername(username)
	if err != nil {
		return "", err
	}
	if err := validatePassword(password); err != nil {
		return "", err
	}

	passwordHash, err := hashSecret(password)
	if err != nil {
		return "", fmt.Errorf("hash password: %w", err)
	}

	code, err := generateRecoveryCode()
	if err != nil {
		return "", err
	}
	codeHash, err := hashSecret(code)
	if err != nil {
		return "", fmt.Errorf("hash recovery code: %w", err)
	}

	assert.That(passwordHash != "" && passwordHash != password, "Register: password hash missing or plaintext")
	assert.That(codeHash != "" && codeHash != code, "Register: recovery hash missing or plaintext")

	err = s.store.Create(Account{
		Username:         canonical,
		PasswordHash:     passwordHash,
		RecoveryCodeHash: codeHash,
	})
	if err != nil {
		if errors.Is(err, ErrDuplicateUsername) {
			return "", ErrDuplicateUsername
		}
		return "", err
	}
	return code, nil
}

// Authenticate verifies username and password. Unknown user and wrong password
// both return ErrInvalidCredentials.
func (s *Service) Authenticate(username, password string) error {
	canonical, err := normalizeUsername(username)
	if err != nil {
		return ErrInvalidCredentials
	}

	account, err := s.store.GetByUsername(canonical)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			return ErrInvalidCredentials
		}
		return err
	}

	if err := verifySecret(password, account.PasswordHash); err != nil {
		return ErrInvalidCredentials
	}
	return nil
}

func generateRecoveryCode() (string, error) {
	buf := make([]byte, recoveryCodeBytes)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("generate recovery code: %w", err)
	}
	// Crockford-ish: standard base32 without padding, grouped for readability later if needed.
	return strings.TrimRight(base32.StdEncoding.EncodeToString(buf), "="), nil
}
