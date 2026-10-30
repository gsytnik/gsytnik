package auth

import "errors"

var (
	// ErrInvalidUsername is returned when a username fails validation.
	ErrInvalidUsername = errors.New("invalid username")
	// ErrInvalidPassword is returned when a password fails the registration policy.
	ErrInvalidPassword = errors.New("invalid password")
	// ErrDuplicateUsername is returned when Create would violate uniqueness.
	ErrDuplicateUsername = errors.New("username already taken")
	// ErrNotFound is returned when GetByUsername finds no account.
	ErrNotFound = errors.New("account not found")
	// ErrInvalidCredentials is returned for unknown users and wrong passwords.
	// Callers should treat both the same to avoid user enumeration.
	ErrInvalidCredentials = errors.New("invalid credentials")
	// ErrSessionNotFound is returned when a session token is unknown or expired.
	ErrSessionNotFound = errors.New("session not found")
)
