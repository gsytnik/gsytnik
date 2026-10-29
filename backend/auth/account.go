package auth

import "errors"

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
