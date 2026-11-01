package main

import (
	"encoding/json"
	"errors"
	"net/http"
	"os"

	"github.com/gsytnik/gsytnik/backend/auth"
)

type API struct {
	Auth           *auth.Service
	Sessions       auth.SessionStore
	CookieSettings cookieSettings
}

func (a *API) routes() http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("OK"))
	})
	mux.HandleFunc("POST /register", a.register)
	mux.HandleFunc("POST /login", a.login)
	mux.HandleFunc("GET /me", a.me)
	mux.HandleFunc("GET /username/available", a.usernameAvailable)
	mux.HandleFunc("POST /logout", a.logout)
	mux.HandleFunc("GET /resume", a.downloadResume)

	return mux
}

func (a *API) register(w http.ResponseWriter, r *http.Request) {
	var registerRequest RegisterRequest
	err := json.NewDecoder(r.Body).Decode(&registerRequest)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_, _ = w.Write([]byte("Invalid request body"))
		return
	}

	recoveryCode, err := a.Auth.Register(registerRequest.Username, registerRequest.Password)
	if err != nil {
		switch {
		case errors.Is(err, auth.ErrInvalidUsername), errors.Is(err, auth.ErrInvalidPassword):
			w.WriteHeader(http.StatusBadRequest)
		case errors.Is(err, auth.ErrDuplicateUsername):
			w.WriteHeader(http.StatusConflict)
		default:
			w.WriteHeader(http.StatusInternalServerError)
		}
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(map[string]string{
		"recoveryCode": recoveryCode,
	})
}

func (a *API) login(w http.ResponseWriter, r *http.Request) {
	var loginRequest LoginRequest
	err := json.NewDecoder(r.Body).Decode(&loginRequest)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_, _ = w.Write([]byte("Invalid request body"))
		return
	}

	username, err := a.Auth.Login(loginRequest.Username, loginRequest.Password)
	if err != nil {
		switch {
		case errors.Is(err, auth.ErrInvalidCredentials):
			w.WriteHeader(http.StatusUnauthorized)
		default:
			w.WriteHeader(http.StatusInternalServerError)
		}
		return
	}

	if err := clearSessionCookie(w, r, a.Sessions, a.CookieSettings); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	token, err := a.Sessions.Create(username, auth.DefaultSessionTTL)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = w.Write([]byte("Failed to create session"))
		return
	}

	setSessionCookie(w, token, int(auth.DefaultSessionTTL.Seconds()), a.CookieSettings)
	w.WriteHeader(http.StatusOK)
}

func (a *API) me(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie(a.CookieSettings.name)
	if err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte("Unauthorized"))
		return
	}

	token := cookie.Value
	username, err := a.Sessions.Restore(token)
	if err != nil {
		switch {
		case errors.Is(err, auth.ErrSessionNotFound):
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = w.Write([]byte("Unauthorized"))
		default:
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write([]byte("Internal server error"))
		}
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]string{
		"username": username,
	})
}

func (a *API) usernameAvailable(w http.ResponseWriter, r *http.Request) {
	username := r.URL.Query().Get("username")
	if username == "" {
		w.WriteHeader(http.StatusBadRequest)
		_, _ = w.Write([]byte("Username is required"))
		return
	}

	available, err := a.Auth.IsUsernameAvailable(username)
	if err != nil {
		if errors.Is(err, auth.ErrInvalidUsername) {
			w.WriteHeader(http.StatusBadRequest)
			_, _ = w.Write([]byte("Invalid username"))
			return
		}
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = w.Write([]byte("Internal server error"))
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]bool{
		"available": available,
	})
}

func (a *API) logout(w http.ResponseWriter, r *http.Request) {
	if err := clearSessionCookie(w, r, a.Sessions, a.CookieSettings); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		return
	}
	setSessionCookie(w, "", -1, a.CookieSettings)

	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte("Logged out"))
}

func (a *API) downloadResume(w http.ResponseWriter, r *http.Request) {
	phone := os.Getenv("RESUME_PHONE")
	if phone == "" {
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = w.Write([]byte("Internal server error"))
		return
	}

	w.WriteHeader(http.StatusNotImplemented)
	_, _ = w.Write([]byte("Resume PDF not implemented"))
}