package main

type GradeRequest struct {
	CardID uint32 `json:"cardId"`
	Rating int    `json:"rating"`
}

type Settings struct {
	WordCardsDaily        int    `json:"wordCardsDaily"`
	CompositionCardsDaily int    `json:"compositionCardsDaily"`
	InflectionCardsDaily  int    `json:"inflectionCardsDaily"`
	Voice                 string `json:"voice"`
}

type StartSessionRequest struct {
	SectionID int `json:"sectionId"`
}

type SessionCard struct {
	ID                uint32 `json:"id"`
	Direction         string `json:"direction"`
	Front             string `json:"front"`
	Back              string `json:"back"`
	Sentence          string `json:"sentence,omitempty"`
	SentenceEn        string `json:"sentenceEn,omitempty"`
	Gloss             string `json:"gloss,omitempty"`
	AssistEn          string `json:"assistEn,omitempty"`
	Example           string `json:"example,omitempty"`
	ExampleRevealOnly bool   `json:"exampleRevealOnly,omitempty"`
	TTSText           string `json:"ttsText,omitempty"`
	ExampleTTS        []string `json:"exampleTTS,omitempty"`
	ExampleLemmas     []string `json:"exampleLemmas,omitempty"`
}

type SectionTree struct {
	ID       uint32        `json:"id"`
	Slug     string        `json:"slug"`
	Name     string        `json:"name"`
	Kind     string        `json:"kind"`
	Children []SectionTree `json:"children"`
}
