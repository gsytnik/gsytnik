package main

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/gsytnik/gsytnik/backend/auth"
	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/account"
	"github.com/gsytnik/gsytnik/backend/ent/usersettings"
	"github.com/gsytnik/gsytnik/backend/rulearn"
	fsrs "github.com/open-spaced-repetition/go-fsrs/v4"
)

type RulearnAPI struct {
	Sessions       auth.SessionStore
	CookieSettings cookieSettings
	Progress       *rulearn.ProgressStore
	client         *ent.Client
}

func (a *RulearnAPI) requireAccount(w http.ResponseWriter, r *http.Request) (accountID int, ok bool) {
	cookie, err := r.Cookie(a.CookieSettings.name)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return 0, false
	}

	accountID, _, err = a.Sessions.Restore(cookie.Value)
	if err != nil {
		switch {
		case errors.Is(err, auth.ErrSessionNotFound):
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
		default:
			http.Error(w, "Internal server error", http.StatusInternalServerError)
		}
		return 0, false
	}
	return accountID, true
}

func (a *RulearnAPI) gradeCard(w http.ResponseWriter, r *http.Request) {
	accountID, ok := a.requireAccount(w, r)
	if !ok {
		return
	}

	var gradeRequest GradeRequest
	if err := json.NewDecoder(r.Body).Decode(&gradeRequest); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}
	if gradeRequest.CardID == 0 || gradeRequest.Rating < int(fsrs.Again) || gradeRequest.Rating > int(fsrs.Easy) {
		http.Error(w, "Bad request", http.StatusBadRequest)
		return
	}

	if err := a.Progress.UpdateProgress(accountID, gradeRequest.CardID, fsrs.Rating(gradeRequest.Rating)); err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (a *RulearnAPI) getSettings(w http.ResponseWriter, r *http.Request) {
	accountID, ok := a.requireAccount(w, r)
	if !ok {
		return
	}

	row, err := rulearn.GetOrCreateSettings(r.Context(), a.client, accountID)
	if err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(Settings{
		WordCardsDaily:        row.WordCardsDaily,
		CompositionCardsDaily: row.CompositionCardsDaily,
		InflectionCardsDaily:  row.InflectionCardsDaily,
		Voice:                 string(row.Voice),
	})
}

func (a *RulearnAPI) putSettings(w http.ResponseWriter, r *http.Request) {
	accountID, ok := a.requireAccount(w, r)
	if !ok {
		return
	}

	var req Settings
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}
	if err := validateSettings(req); err != nil {
		http.Error(w, "Bad request", http.StatusBadRequest)
		return
	}

	ctx := r.Context()
	row, err := a.client.UserSettings.Query().
		Where(usersettings.HasAccountWith(account.IDEQ(accountID))).
		Only(ctx)
	if err != nil {
		switch {
		case ent.IsNotFound(err):
			http.Error(w, "Not found", http.StatusNotFound)
		default:
			http.Error(w, "Internal server error", http.StatusInternalServerError)
		}
		return
	}

	row, err = a.client.UserSettings.UpdateOne(row).
		SetWordCardsDaily(req.WordCardsDaily).
		SetCompositionCardsDaily(req.CompositionCardsDaily).
		SetInflectionCardsDaily(req.InflectionCardsDaily).
		SetVoice(usersettings.Voice(req.Voice)).
		Save(ctx)
	if err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(Settings{
		WordCardsDaily:        row.WordCardsDaily,
		CompositionCardsDaily: row.CompositionCardsDaily,
		InflectionCardsDaily:  row.InflectionCardsDaily,
		Voice:                 string(row.Voice),
	})
}

func (a *RulearnAPI) startSession(w http.ResponseWriter, r *http.Request) {
	accountID, ok := a.requireAccount(w, r)
	if !ok {
		return
	}

	var req StartSessionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	cardIDs, err := a.Progress.StartSession(accountID, req.SectionID)
	if err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(cardIDs)
}

func validateSettings(req Settings) error {
	if req.WordCardsDaily < 0 || req.CompositionCardsDaily < 0 || req.InflectionCardsDaily < 0 {
		return errors.New("daily card counts must be non-negative")
	}
	return usersettings.VoiceValidator(usersettings.Voice(req.Voice))
}
