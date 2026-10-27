package auth

import (
	"errors"
	"strings"
	"unicode"
)

var (
	// ErrInvalidUsername is returned when a username fails validation.
	ErrInvalidUsername = errors.New("invalid username")
	// ErrInvalidPassword is returned when a password fails the registration policy.
	ErrInvalidPassword = errors.New("invalid password")
)

const (
	minUsernameLen = 7
	maxUsernameLen = 32
	minPasswordLen = 10
)

// normalizeUsername lowercases username. Only ASCII letters and digits are
// allowed (no spaces or other characters). Length must be 7–32.
func normalizeUsername(username string) (string, error) {
	if username == "" {
		return "", ErrInvalidUsername
	}
	if len(username) < minUsernameLen || len(username) > maxUsernameLen {
		return "", ErrInvalidUsername
	}
	for _, r := range username {
		isLetter := (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z')
		isDigit := r >= '0' && r <= '9'
		if !isLetter && !isDigit {
			return "", ErrInvalidUsername
		}
	}
	return strings.ToLower(username), nil
}

// validatePassword enforces the registration password policy.
func validatePassword(password string) error {
	if strings.ContainsRune(password, 0) {
		return ErrInvalidPassword
	}
	if password == "" {
		return ErrInvalidPassword
	}
	runes := []rune(password)
	if unicode.IsSpace(runes[0]) || unicode.IsSpace(runes[len(runes)-1]) {
		return ErrInvalidPassword
	}
	if len(runes) < minPasswordLen {
		return ErrInvalidPassword
	}

	var hasUpper, hasLower, hasDigit, hasSymbol bool
	for _, r := range runes {
		switch {
		case unicode.IsUpper(r):
			hasUpper = true
		case unicode.IsLower(r):
			hasLower = true
		case unicode.IsDigit(r):
			hasDigit = true
		case !unicode.IsLetter(r) && !unicode.IsDigit(r):
			hasSymbol = true
		}
	}
	if !hasUpper || !hasLower || !hasDigit || !hasSymbol {
		return ErrInvalidPassword
	}
	return nil
}
