package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"unicode/utf8"

	"github.com/gsytnik/gsytnik/backend/auth"
	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/account"
	"github.com/gsytnik/gsytnik/backend/ent/audioasset"
	"github.com/gsytnik/gsytnik/backend/ent/cardflag"
	"github.com/gsytnik/gsytnik/backend/ent/studycard"
	"github.com/gsytnik/gsytnik/backend/ent/usersettings"
	"github.com/gsytnik/gsytnik/backend/internal/assert"
	"github.com/gsytnik/gsytnik/backend/ella"
	fsrs "github.com/open-spaced-repetition/go-fsrs/v4"
)

type EllaAPI struct {
	Sessions       auth.SessionStore
	CookieSettings cookieSettings
	Progress       *ella.ProgressStore
	client         *ent.Client
	Audio          *ella.R2Audio
	SectionTree    []SectionTree
	// LeafCardIDs maps leaf section ID → study-card IDs in that section (built at startup).
	LeafCardIDs map[uint32][]uint32
}

// sectionTree is build in main on init, since it should be the same for all users.
func (a *EllaAPI) getSections(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireAccount(w, r); !ok {
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(a.SectionTree)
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
			Intro:    row.Intro,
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

	assert.That(len(out) > 0, "buildSectionTree: no root sections")
	return out
}

func (a *EllaAPI) requireAccount(w http.ResponseWriter, r *http.Request) (accountID int, ok bool) {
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

func (a *EllaAPI) gradeCard(w http.ResponseWriter, r *http.Request) {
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
		case errors.Is(err, ella.ErrUnknownStudyCard):
			http.Error(w, "Not found", http.StatusNotFound)
		case errors.Is(err, ella.ErrCardNotInProgress):
			http.Error(w, "Bad request", http.StatusBadRequest)
		default:
			http.Error(w, "Internal server error", http.StatusInternalServerError)
		}
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (a *EllaAPI) getSettings(w http.ResponseWriter, r *http.Request) {
	accountID, ok := a.requireAccount(w, r)
	if !ok {
		return
	}

	row, err := ella.GetOrCreateSettings(r.Context(), a.client, accountID)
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

func (a *EllaAPI) putSettings(w http.ResponseWriter, r *http.Request) {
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

func (a *EllaAPI) getProgressSummary(w http.ResponseWriter, r *http.Request) {
	accountID, ok := a.requireAccount(w, r)
	if !ok {
		return
	}

	assert.That(len(a.SectionTree) > 0, "getProgressSummary: empty section tree")
	assert.That(a.LeafCardIDs != nil, "getProgressSummary: leaf card index not built")

	introduced, err := a.Progress.IntroducedCardSet(accountID)
	if err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	due, err := a.Progress.DueCardSet(accountID)
	if err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	summary := make(map[string]SectionProgress)
	for _, section := range a.SectionTree {
		fillProgressSummary(summary, section, a.LeafCardIDs, introduced, due)
	}

	introCompleted, err := a.Progress.CourseIntroCompleted(accountID)
	if err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(struct{
		Summary map[string]SectionProgress `json:"summary"`
		IntroCompleted bool `json:"introCompleted"`
	}{
		Summary: summary,
		IntroCompleted: introCompleted,
	})
}

func (a *EllaAPI) setCourseIntroCompleted(w http.ResponseWriter, r *http.Request) {
	accountID, ok := a.requireAccount(w, r)
	if !ok {
		return
	}

	var req CourseIntroCompletedRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	err := a.Progress.SetCourseIntroCompleted(accountID, req.Completed)
	if err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *EllaAPI) startSession(w http.ResponseWriter, r *http.Request) {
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
		case errors.Is(err, ella.ErrNotLeafSection):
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
func (a *EllaAPI) loadSessionCards(ctx context.Context, cardIDs []uint32) ([]SessionCard, error) {
	if len(cardIDs) == 0 {
		return []SessionCard{}, nil
	}

	ids := make([]int, len(cardIDs))
	for i, id := range cardIDs {
		ids[i] = int(id)
	}
	rows, err := a.client.StudyCard.Query().
		Where(studycard.IDIn(ids...)).
		WithItem().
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
		item := row.Edges.Item
		if item == nil {
			return nil, fmt.Errorf("loadSessionCards: study card %d missing catalogue item", id)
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
			MainTTS:           row.MainTts,
			ExampleTTS:        row.ExampleTts,
			ExtraTTS:          row.ExtraTts,
			Payload:           item.Payload,
		})
	}
	return out, nil
}

func buildLeafCardIDs(ctx context.Context, client *ent.Client, tree []SectionTree) (map[uint32][]uint32, error) {
	items, err := client.CatalogueItem.Query().
		WithSection().
		WithCards().
		All(ctx)
	if err != nil {
		return nil, err
	}

	bySection := make(map[uint32][]uint32)
	for _, item := range items {
		sec := item.Edges.Section
		assert.That(sec != nil, "buildLeafCardIDs: catalogue item missing section edge")
		sid := uint32(sec.ID)
		for _, card := range item.Edges.Cards {
			bySection[sid] = append(bySection[sid], uint32(card.ID))
		}
	}

	out := make(map[uint32][]uint32)
	var walk func([]SectionTree)
	walk = func(nodes []SectionTree) {
		for _, node := range nodes {
			if len(node.Children) == 0 {
				ids := bySection[node.ID]
				if ids == nil {
					ids = []uint32{}
				}
				out[node.ID] = ids
				continue
			}
			walk(node.Children)
		}
	}
	walk(tree)
	assert.That(len(out) > 0, "buildLeafCardIDs: no leaf sections")
	return out, nil
}

func fillProgressSummary(
	summary map[string]SectionProgress,
	section SectionTree,
	leafCards map[uint32][]uint32,
	introduced map[uint32]struct{},
	due map[uint32]struct{},
) SectionProgress {
	if len(section.Children) == 0 {
		ids, ok := leafCards[section.ID]
		assert.That(ok, "fillProgressSummary: missing leaf card index for section "+fmt.Sprint(section.ID))
		progressed := 0
		dueCount := 0
		for _, id := range ids {
			if _, hit := introduced[id]; hit {
				progressed++
			}
			if _, hit := due[id]; hit {
				dueCount++
				_, introducedHit := introduced[id]
				assert.That(introducedHit, "fillProgressSummary: due card not in introduced set")
			}
		}
		sectionProgress := SectionProgress{Total: len(ids), Progressed: progressed, Due: dueCount}
		summary[section.Slug] = sectionProgress
		return sectionProgress
	}

	total, progressed, dueCount := 0, 0, 0
	for _, child := range section.Children {
		childProg := fillProgressSummary(summary, child, leafCards, introduced, due)
		total += childProg.Total
		progressed += childProg.Progressed
		dueCount += childProg.Due
	}
	sectionProgress := SectionProgress{Total: total, Progressed: progressed, Due: dueCount}
	summary[section.Slug] = sectionProgress
	return sectionProgress
}

func validateSettings(req Settings) error {
	if req.WordCardsDaily < 0 || req.CompositionCardsDaily < 0 || req.InflectionCardsDaily < 0 {
		return errors.New("daily card counts must be non-negative")
	}
	return usersettings.VoiceValidator(usersettings.Voice(req.Voice))
}

func (a *EllaAPI) resolveAudio(w http.ResponseWriter, r *http.Request) {
	accountID, ok := a.requireAccount(w, r)
	if !ok {
		return
	}

	var req AudioRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}
	if len(req.Texts) == 0 || len(req.Texts) > 100 {
		http.Error(w, "Bad request", http.StatusBadRequest)
		return
	}

	settings, err := ella.GetOrCreateSettings(r.Context(), a.client, accountID)
	if err != nil {
		switch {
		case ent.IsNotFound(err):
			http.Error(w, "Not found", http.StatusNotFound)
		default:
			http.Error(w, "Internal server error", http.StatusInternalServerError)
		}
		return
	}
	voice := ella.TTSVoiceID(string(settings.Voice))

	assets, err := a.resolveAudioAssets(r.Context(), voice, req.Texts)
	if err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(AudioResponse{
		Voice:  voice,
		Assets: assets,
	})
}

// resolveAudioAssets batch-looks up AudioAssets and presigns hits.
// Map keys are request texts; misses are omitted.
func (a *EllaAPI) resolveAudioAssets(ctx context.Context, voice string, texts []string) (map[string]AudioLocation, error) {
	seen := make(map[string]struct{})
	hashes := make([]string, 0, len(texts))
	for _, text := range texts {
		if text == "" {
			continue
		}
		h := ella.TextHash(text)
		if _, ok := seen[h]; ok {
			continue
		}
		seen[h] = struct{}{}
		hashes = append(hashes, h)
	}

	assets := make(map[string]AudioLocation, len(texts))
	if len(hashes) == 0 {
		return assets, nil
	}

	rows, err := a.client.AudioAsset.Query().
		Where(
			audioasset.VoiceEQ(voice),
			audioasset.TextHashIn(hashes...),
		).
		All(ctx)
	if err != nil {
		return nil, err
	}

	byHash := make(map[string]*ent.AudioAsset, len(rows))
	for _, row := range rows {
		byHash[row.TextHash] = row
	}

	presigned := make(map[string]string) // objectKey → url
	for _, text := range texts {
		if text == "" {
			continue
		}
		row, ok := byHash[ella.TextHash(text)]
		if !ok {
			continue
		}
		assert.That(row.ObjectKey != "", "resolveAudioAssets: empty object key")

		url, ok := presigned[row.ObjectKey]
		if !ok {
			url, err = a.Audio.PresignGet(ctx, row.ObjectKey, ella.DefaultPresignTTL)
			if err != nil {
				return nil, err
			}
			presigned[row.ObjectKey] = url
		}

		assets[text] = AudioLocation{
			ObjectKey: row.ObjectKey,
			URL:       url,
		}
	}
	return assets, nil
}

func (a *EllaAPI) putCardFlag(w http.ResponseWriter, r *http.Request) {
	accountID, ok := a.requireAccount(w, r)
	if !ok {
		return
	}

	var req CardFlagRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	if req.CardID == 0 {
		http.Error(w, "Bad request", http.StatusBadRequest)
		return
	}

	if err := cardflag.CategoryValidator(cardflag.Category(req.Category)); err != nil {
		http.Error(w, "Bad request", http.StatusBadRequest)
		return
	}

	if utf8.RuneCountInString(req.Note) > 150 {
		http.Error(w, "Bad request", http.StatusBadRequest)
		return
	}

	exists, err := a.client.StudyCard.Query().
		Where(studycard.IDEQ(req.CardID)).
		Exist(r.Context())
	if err != nil {
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}
	if !exists {
		http.Error(w, "Not found", http.StatusNotFound)
		return
	}

	row, err := a.client.CardFlag.Query().
		Where(
			cardflag.CardIDEQ(req.CardID),
			cardflag.AccountIDEQ(accountID),
		).
		Only(r.Context())

	switch {
	case ent.IsNotFound(err):
		_, err = a.client.CardFlag.Create().
			SetCardID(req.CardID).
			SetAccountID(accountID).
			SetCategory(cardflag.Category(req.Category)).
			SetNote(req.Note).
			Save(r.Context())
		if err != nil {
			http.Error(w, "Internal server error", http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	case err != nil:
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	default:
		_, err = a.client.CardFlag.UpdateOne(row).
			SetCategory(cardflag.Category(req.Category)).
			SetNote(req.Note).
			Save(r.Context())

		if err != nil {
			http.Error(w, "Internal server error", http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}
