package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"

	"github.com/gsytnik/gsytnik/backend/auth"
	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/account"
	"github.com/gsytnik/gsytnik/backend/ent/section"
	"github.com/gsytnik/gsytnik/backend/ent/studycard"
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
		switch {
		case errors.Is(err, rulearn.ErrUnknownStudyCard):
			http.Error(w, "Not found", http.StatusNotFound)
		case errors.Is(err, rulearn.ErrCardNotInProgress):
			http.Error(w, "Bad request", http.StatusBadRequest)
		default:
			http.Error(w, "Internal server error", http.StatusInternalServerError)
		}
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
		switch {
		case errors.Is(err, rulearn.ErrNotLeafSection):
			http.Error(w, "Bad request", http.StatusBadRequest)
		case ent.IsNotFound(err):
			http.Error(w, "Not found", http.StatusNotFound)
		default:
			http.Error(w, "Internal server error", http.StatusInternalServerError)
		}
		return
	}

	cards, err := a.loadSessionCards(r.Context(), cardIDs)
	if err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(cards)
}

// loadSessionCards loads study-card display fields for session IDs, preserving order.
func (a *RulearnAPI) loadSessionCards(ctx context.Context, cardIDs []uint32) ([]SessionCard, error) {
	if len(cardIDs) == 0 {
		return []SessionCard{}, nil
	}

	ids := make([]int, len(cardIDs))
	for i, id := range cardIDs {
		ids[i] = int(id)
	}
	rows, err := a.client.StudyCard.Query().
		Where(studycard.IDIn(ids...)).
		All(ctx)
	if err != nil {
		return nil, err
	}
	byID := make(map[int]*ent.StudyCard, len(rows))
	for _, row := range rows {
		byID[row.ID] = row
	}

	out := make([]SessionCard, 0, len(cardIDs))
	for _, id := range cardIDs {
		row, ok := byID[int(id)]
		if !ok {
			return nil, fmt.Errorf("loadSessionCards: missing study card %d", id)
		}
		out = append(out, SessionCard{
			ID:                id,
			Direction:         row.Direction,
			Front:             row.Front,
			Back:              row.Back,
			Sentence:          row.Sentence,
			SentenceEn:        row.SentenceEn,
			Gloss:             row.Gloss,
			AssistEn:          row.AssistEn,
			Example:           row.Example,
			ExampleRevealOnly: row.ExampleRevealOnly,
			TTSText:           row.TTSText,
			ExampleTTS:        row.ExampleTTS,
			ExampleLemmas:     row.ExampleLemmas,
		})
	}
	return out, nil
}

func (a *RulearnAPI) getSections(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireAccount(w, r); !ok {
		return
	}

	rows, err := a.client.Section.Query().
		WithParent().
		Order(section.BySectionOrder()).
		All(r.Context())
	if err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	tree := buildSectionTree(rows)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(tree)
}

func buildSectionTree(rows []*ent.Section) []SectionTree {
	byID := make(map[int]*ent.Section, len(rows))
	childrenOf := make(map[int][]int, len(rows))
	rootIDs := make([]int, 0)

	for _, row := range rows {
		byID[row.ID] = row
		if row.Edges.Parent == nil {
			rootIDs = append(rootIDs, row.ID)
			continue
		}
		pid := row.Edges.Parent.ID
		childrenOf[pid] = append(childrenOf[pid], row.ID)
	}

	var build func(id int) SectionTree
	build = func(id int) SectionTree {
		row := byID[id]
		node := SectionTree{
			ID:       uint32(row.ID),
			Slug:     row.Slug,
			Name:     row.Title,
			Kind:     string(row.Kind),
			Children: make([]SectionTree, 0, len(childrenOf[id])),
		}
		for _, childID := range childrenOf[id] {
			node.Children = append(node.Children, build(childID))
		}
		return node
	}

	out := make([]SectionTree, 0, len(rootIDs))
	for _, id := range rootIDs {
		out = append(out, build(id))
	}
	return out
}

func validateSettings(req Settings) error {
	if req.WordCardsDaily < 0 || req.CompositionCardsDaily < 0 || req.InflectionCardsDaily < 0 {
		return errors.New("daily card counts must be non-negative")
	}
	return usersettings.VoiceValidator(usersettings.Voice(req.Voice))
}
