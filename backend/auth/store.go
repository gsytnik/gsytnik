package auth

import (
	"errors"
	"sync"

	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

// Account is the persisted credential record for one user.
type Account struct {
	Username         string
	PasswordHash     string
	RecoveryCodeHash string
}

// AccountStore persists accounts. Lookups are by canonical (lowercased) username.
type AccountStore interface {
	Create(account Account) error
	GetByUsername(username string) (Account, error)
}

var (
	// ErrDuplicateUsername is returned when Create would violate uniqueness.
	ErrDuplicateUsername = errors.New("username already taken")
	// ErrNotFound is returned when GetByUsername finds no account.
	ErrNotFound = errors.New("account not found")
)

// MemoryStore is an in-memory AccountStore. Safe for concurrent use.
type MemoryStore struct {
	mu       sync.Mutex
	byUser   map[string]Account
}

// NewMemoryStore returns an empty MemoryStore.
func NewMemoryStore() *MemoryStore {
	return &MemoryStore{byUser: make(map[string]Account)}
}

// Create inserts account keyed by its Username. Username must already be canonical.
func (s *MemoryStore) Create(account Account) error {
	canonical, err := normalizeUsername(account.Username)
	assert.That(err == nil && canonical == account.Username, "Create: username must be canonical")

	s.mu.Lock()
	defer s.mu.Unlock()
	if _, exists := s.byUser[account.Username]; exists {
		return ErrDuplicateUsername
	}
	s.byUser[account.Username] = account
	return nil
}

// GetByUsername returns the account for a canonical username.
func (s *MemoryStore) GetByUsername(username string) (Account, error) {
	canonical, err := normalizeUsername(username)
	assert.That(err == nil && canonical == username, "GetByUsername: username must be canonical")

	s.mu.Lock()
	defer s.mu.Unlock()
	account, ok := s.byUser[username]
	if !ok {
		return Account{}, ErrNotFound
	}
	return account, nil
}
