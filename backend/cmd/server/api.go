package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"

	"github.com/gsytnik/gsytnik/backend/auth"
	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/resume"
	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

type API struct {
	Auth           *auth.Service
	Sessions       auth.SessionStore
	CookieSettings cookieSettings
	ResumePDF      *ResumePDFStore
	Ella           *EllaAPI
}

func (a *API) routes() http.Handler {
	root := http.NewServeMux()
	root.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("OK"))
	})
	root.HandleFunc("GET /me", a.me)

	auth := authRoutes(a)
	ella := ellaRoutes(a)

	root.Handle("/", rateLimitMiddleware(auth, authIPLimiter))
	root.Handle("/ella/", rateLimitMiddleware(ella, ellaIPLimiter))

	return root
}

func authRoutes(a *API) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /register", a.register)
	mux.HandleFunc("POST /login", a.login)
	mux.HandleFunc("GET /username/available", a.usernameAvailable)
	mux.HandleFunc("POST /logout", a.logout)
	mux.HandleFunc("GET /resume", a.downloadResume)
	return mux
}

func ellaRoutes(a *API) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /ella/grade", a.Ella.gradeCard)
	mux.HandleFunc("GET /ella/settings", a.Ella.getSettings)
	mux.HandleFunc("PUT /ella/settings", a.Ella.putSettings)
	mux.HandleFunc("POST /ella/start-session", a.Ella.startSession)
	mux.HandleFunc("GET /ella/sections", a.Ella.getSections)
	mux.HandleFunc("GET /ella/progress-summary", a.Ella.getProgressSummary)
	mux.HandleFunc("POST /ella/resolve-audio", a.Ella.resolveAudio)
	mux.HandleFunc("PUT /ella/card-flag", a.Ella.putCardFlag)
	mux.HandleFunc("PUT /ella/course-intro-completed", a.Ella.setCourseIntroCompleted)
	return mux
}

func (a *API) register(w http.ResponseWriter, r *http.Request) {
	var registerRequest RegisterRequest
	err := json.NewDecoder(r.Body).Decode(&registerRequest)
	if err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	recoveryCode, err := a.Auth.Register(registerRequest.Username, registerRequest.Password)
	if err != nil {
		switch {
		case errors.Is(err, auth.ErrInvalidUsername), errors.Is(err, auth.ErrInvalidPassword):
			http.Error(w, "Bad request", http.StatusBadRequest)
		case errors.Is(err, auth.ErrDuplicateUsername):
			http.Error(w, "Conflict", http.StatusConflict)
		default:
			http.Error(w, "Internal server error", http.StatusInternalServerError)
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
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	accountID, err := a.Auth.Login(loginRequest.Username, loginRequest.Password)
	if err != nil {
		switch {
		case errors.Is(err, auth.ErrInvalidCredentials):
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
		default:
			http.Error(w, "Internal server error", http.StatusInternalServerError)
		}
		return
	}

	if err := clearSessionCookie(w, r, a.Sessions, a.CookieSettings); err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	token, err := a.Sessions.Create(accountID, auth.DefaultSessionTTL)
	if err != nil {
		http.Error(w, "Failed to create session", http.StatusInternalServerError)
		return
	}

	setSessionCookie(w, token, int(auth.DefaultSessionTTL.Seconds()), a.CookieSettings)
	w.WriteHeader(http.StatusOK)
}

func (a *API) me(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie(a.CookieSettings.name)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	token := cookie.Value
	_, username, err := a.Sessions.Restore(token)
	if err != nil {
		switch {
		case errors.Is(err, auth.ErrSessionNotFound):
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
		default:
			http.Error(w, "Internal server error", http.StatusInternalServerError)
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
		http.Error(w, "Username is required", http.StatusBadRequest)
		return
	}

	available, err := a.Auth.IsUsernameAvailable(username)
	if err != nil {
		if errors.Is(err, auth.ErrInvalidUsername) {
			http.Error(w, "Invalid username", http.StatusBadRequest)
			return
		}
		http.Error(w, "Internal server error", http.StatusInternalServerError)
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
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}
	setSessionCookie(w, "", -1, a.CookieSettings)

	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte("Logged out"))
}

func (a *API) downloadResume(w http.ResponseWriter, r *http.Request) {
	phone := os.Getenv("RESUME_PHONE")
	pageURL := os.Getenv("RESUME_PAGE_URL")
	if phone == "" || pageURL == "" {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	key := resumeCacheKey(pageURL, phone)

	resumePDFmutex.Lock()
	if resumePDFcache != nil && resumePDFkey == key {
		writeResumePDF(w)
		return
	}
	resumePDFmutex.Unlock()

	ctx := r.Context()
	dbPDF, err := a.ResumePDF.client.Resume.Query().Where(resume.CacheKeyEQ(key)).Only(ctx)
	if err != nil && !ent.IsNotFound(err) {
		log.Printf("resume pdf: %v", err)
	}

	if nil != dbPDF {
		assert.That(len(dbPDF.PdfData) > 0, "downloadResume: dbPDF.PdfData is empty")
		resumePDFmutex.Lock()
		resumePDFcache = dbPDF.PdfData
		resumePDFkey = dbPDF.CacheKey
		writeResumePDF(w)
		return
	}

	resumePDFmutex.Lock()
	if resumePDFcache == nil || resumePDFkey != key {
		resumePDFmutex.Unlock()
		// Don't cancel Chromium if the browser aborts the fetch mid-render.
		pdf, err := renderResumePDF(context.WithoutCancel(r.Context()), pageURL, phone)
		if err != nil {
			log.Printf("resume pdf: %v", err)
			http.Error(w, "Internal server error", http.StatusInternalServerError)
			return
		}

		assert.That(len(pdf) > 0, "renderResumePDF: returned empty PDF")
		resumePDFmutex.Lock()
		resumePDFcache = pdf
		resumePDFkey = key
		err = a.ResumePDF.client.Resume.Create().
			SetCacheKey(key).
			SetPdfData(pdf).
			OnConflictColumns(resume.FieldCacheKey).
			UpdateNewValues().
			Exec(context.WithoutCancel(r.Context()))
		if err != nil {
			log.Printf("resume pdf: %v", err)
		}
	}

	writeResumePDF(w)
}

func writeResumePDF(w http.ResponseWriter) {
	assert.That(resumePDFcache != nil, "writeResumePDF: resumePDFcache is nil")
	out := make([]byte, len(resumePDFcache))
	copy(out, resumePDFcache)
	resumePDFmutex.Unlock()

	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Disposition", `attachment; filename="Gennady_Sytnik_Resume.pdf"`)
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(out)
}
