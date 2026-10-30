package main

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"strings"

	"github.com/joho/godotenv"
	_ "github.com/lib/pq"

	"github.com/gsytnik/gsytnik/backend/auth"
	"github.com/gsytnik/gsytnik/backend/ent"
)

func main() {
	_ = godotenv.Load()

	databaseURL := os.Getenv("DATABASE_URL")
	if databaseURL == "" {
		log.Fatal("DATABASE_URL is not set")
	}

	client, err := ent.Open("postgres", databaseURL)
	if err != nil {
		log.Fatalf("open database: %v", err)
	}
	defer client.Close()

	accounts := auth.NewEntAccountStore(client)
	sessions := auth.NewEntSessionStore(client)
	svc := auth.NewService(accounts)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("OK"))
	})
	mux.HandleFunc("POST /register", func(w http.ResponseWriter, r *http.Request) {
		var registerRequest RegisterRequest
		err := json.NewDecoder(r.Body).Decode(&registerRequest)
		if err != nil {
			w.WriteHeader(http.StatusBadRequest)
			_, _ = w.Write([]byte("Invalid request body"))
			return
		}

		recoveryCode, err := svc.Register(registerRequest.Username, registerRequest.Password)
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
	})
	mux.HandleFunc("POST /login", func(w http.ResponseWriter, r *http.Request) {
		var loginRequest LoginRequest
		err := json.NewDecoder(r.Body).Decode(&loginRequest)
		if err != nil {
			w.WriteHeader(http.StatusBadRequest)
			_, _ = w.Write([]byte("Invalid request body"))
			return
		}

		var username = strings.ToLower(loginRequest.Username)

		err = svc.Login(username, loginRequest.Password)
		if err != nil {
			switch {
			case errors.Is(err, auth.ErrInvalidCredentials):
				w.WriteHeader(http.StatusUnauthorized)
			default:
				w.WriteHeader(http.StatusInternalServerError)
			}
			return
		}

		clearSessionCookie(w, r, sessions)

		token, err := sessions.Create(username, auth.DefaultSessionTTL)
		if err != nil {
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write([]byte("Failed to create session"))
			return
		}

		setSessionCookie(w, token, int(auth.DefaultSessionTTL.Seconds()))
		w.WriteHeader(http.StatusOK)
	})
	mux.HandleFunc("GET /me", func(w http.ResponseWriter, r *http.Request) {
		cookie, err := r.Cookie(cookieName)
		if err != nil {
			w.WriteHeader(http.StatusUnauthorized)
			_, _ = w.Write([]byte("Unauthorized"))
			return
		}

		token := cookie.Value
		username, err := sessions.Restore(token)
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
	})
	mux.HandleFunc("POST /logout", func(w http.ResponseWriter, r *http.Request) {
		clearSessionCookie(w, r, sessions)
		setSessionCookie(w, "", -1)

		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("Logged out"))
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	addr := ":" + port
	log.Printf("listening on %s", addr)
	if err := http.ListenAndServe(addr, mux); err != nil {
		log.Fatalf("listen: %v", err)
	}

}

func setSessionCookie(w http.ResponseWriter, token string, maxAge int) {
	http.SetCookie(w, &http.Cookie{
		Name:     cookieName,
		Value:    token,
		Path:     cookiePath,
		HttpOnly: cookieHttpOnly,
		SameSite: cookieSameSite,
		MaxAge:   maxAge,
	})
}

func clearSessionCookie(w http.ResponseWriter, r *http.Request, sessions auth.SessionStore) {
	cookie, err := r.Cookie(cookieName)
	if err == nil {
		if err := sessions.Delete(cookie.Value); err != nil {
			w.WriteHeader(http.StatusInternalServerError)
			return
		}
	}
}