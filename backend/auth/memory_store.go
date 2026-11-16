package auth

import (
	"sync"

	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

// MemoryStore is an in-memory AccountStore. Safe for concurrent use.
// Used by unit tests; production wiring uses EntAccountStore.
type MemoryStore struct {
	mu     sync.Mutex
	byUser map[string]Account
	byID   map[int]Account
	nextID int
}

// NewMemoryStore returns an empty MemoryStore.
func NewMemoryStore() *MemoryStore {
	return &MemoryStore{
		byUser: make(map[string]Account),
		byID:   make(map[int]Account),
		nextID: 1,
	}
}

// Create inserts account keyed by its Username. Username must already be canonical.
func (store *MemoryStore) Create(account Account) error {
	canonical, err := normalizeUsername(account.Username)
	assert.That(err == nil && canonical == account.Username, "Create: username must be canonical")

	store.mu.Lock()
	defer store.mu.Unlock()
	if _, exists := store.byUser[account.Username]; exists {
		return ErrDuplicateUsername
	}
	account.ID = store.nextID
	store.nextID++
	store.byUser[account.Username] = account
	store.byID[account.ID] = account
	return nil
}

func (store *MemoryStore) IsUsernameAvailable(username string) (bool, error) {
	canonical, err := normalizeUsername(username)
	assert.That(err == nil && canonical == username, "IsUsernameAvailable: username must be canonical")

	store.mu.Lock()
	defer store.mu.Unlock()
	_, exists := store.byUser[username]
	return !exists, nil
}

// GetByUsername returns the account for a canonical username.
func (store *MemoryStore) GetByUsername(username string) (Account, error) {
	canonical, err := normalizeUsername(username)
	assert.That(err == nil && canonical == username, "GetByUsername: username must be canonical")

	store.mu.Lock()
	defer store.mu.Unlock()
	account, ok := store.byUser[username]
	if !ok {
		return Account{}, ErrNotFound
	}
	return account, nil
}

// GetByID returns the account for a numeric id.
func (store *MemoryStore) GetByID(id int) (Account, error) {
	store.mu.Lock()
	defer store.mu.Unlock()
	account, ok := store.byID[id]
	if !ok {
		return Account{}, ErrNotFound
	}
	return account, nil
}
