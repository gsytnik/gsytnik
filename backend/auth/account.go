package auth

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
	IsUsernameAvailable(username string) (bool, error)
}
