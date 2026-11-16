package auth

import "time"

// how long session stays valid
const DefaultSessionTTL = 30 * 24 * time.Hour
const MaxSessionsPerUser = 5

type SessionStore interface {
	// Create returns a plaintext token for the cookie (only the hash is stored).
	Create(accountID int, ttl time.Duration) (token string, err error)
	Restore(token string) (id int, username string, err error)
	Delete(token string) error
}
