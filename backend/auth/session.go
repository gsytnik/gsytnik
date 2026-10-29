package auth

import (
	"errors"
	"time"
)

// how long session stays valid
const DefaultSessionTTL = 30 * 24 * time.Hour

var ErrSessionNotFound = errors.New("session not found")

type SessionStore interface {
	// Create returns a plaintext token for the cookie (only the hash is stored).
	Create(username string, ttl time.Duration) (token string, err error)
	Restore(token string) (username string, err error)
	Delete(token string) error
}

