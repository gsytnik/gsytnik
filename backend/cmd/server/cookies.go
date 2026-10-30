package main

import (
	"log"
	"net/http"
	"os"
	"strings"

	"github.com/gsytnik/gsytnik/backend/auth"
	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

const (
	cookieName     = "session"
	cookiePath     = "/"
	cookieHttpOnly = true
)

type cookieSettings struct {
	name     string
	path     string
	httpOnly bool
	secure   bool
	sameSite http.SameSite
}

func setSessionCookie(w http.ResponseWriter, token string, maxAge int, cookieSettings cookieSettings) {
	assert.That(cookieSettings.name != "", "SetSessionCookie: name is empty")
	http.SetCookie(w, &http.Cookie{
		Name:     cookieSettings.name,
		Value:    token,
		Path:     cookieSettings.path,
		HttpOnly: cookieSettings.httpOnly,
		Secure:   cookieSettings.secure,
		SameSite: cookieSettings.sameSite,
		MaxAge:   maxAge,
	})
}

func clearSessionCookie(w http.ResponseWriter, r *http.Request, sessions auth.SessionStore, cookieSettings cookieSettings) error {
	cookie, err := r.Cookie(cookieSettings.name)
	if err != nil {
		return nil
	}
	if err := sessions.Delete(cookie.Value); err != nil {
		return err
	}
	return nil
}

func loadCookieSettings() cookieSettings {
	secure := strings.EqualFold(os.Getenv("COOKIE_SECURE"), "true")
	sameSite := http.SameSiteLaxMode
	switch strings.ToLower(strings.TrimSpace(os.Getenv("COOKIE_SAMESITE"))) {
	case "", "lax":
		sameSite = http.SameSiteLaxMode
	case "strict":
		sameSite = http.SameSiteStrictMode
	case "none":
		sameSite = http.SameSiteNoneMode
	default:
		log.Fatalf("invalid COOKIE_SAMESITE: %s", os.Getenv("COOKIE_SAMESITE"))
	}

	if sameSite == http.SameSiteNoneMode && !secure {
		log.Fatal("COOKIE_SAMESITE=none requires COOKIE_SECURE=true")
	}

	return cookieSettings{
		name:     cookieName,
		path:     cookiePath,
		httpOnly: cookieHttpOnly,
		secure:   secure,
		sameSite: sameSite,
	}
}
