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
	ID                uint32         `json:"id"`
	Direction         string         `json:"direction"`
	Front             string         `json:"front"`
	Back              string         `json:"back"`
	Sentence          string         `json:"sentence,omitempty"`
	SentenceEn        string         `json:"sentenceEn,omitempty"`
	Gloss             string         `json:"gloss,omitempty"`
	AssistEn          string         `json:"assistEn,omitempty"`
	Example           string         `json:"example,omitempty"`
	ExampleRevealOnly bool           `json:"exampleRevealOnly,omitempty"`
	MainTTS           string         `json:"mainTts,omitempty"`
	ExampleTTS        []string       `json:"exampleTts,omitempty"`
	ExtraTTS          []string       `json:"extraTts,omitempty"`
	Payload           map[string]any `json:"payload,omitempty"`
}

type SectionTree struct {
	ID       uint32        `json:"id"`
	Slug     string        `json:"slug"`
	Name     string        `json:"name"`
	Kind     string        `json:"kind"`
	Children []SectionTree `json:"children"`
	Intro    string        `json:"intro"`
}

type SectionProgress struct {
	Total      int `json:"total"`
	Progressed int `json:"progressed"`
	Due        int `json:"due"`
}

type AudioRequest struct {
	Texts []string `json:"texts"`
}

type AudioResponse struct {
	Voice  string                   `json:"voice"`
	Assets map[string]AudioLocation `json:"assets"`
}

type AudioLocation struct {
	ObjectKey string `json:"objectKey"`
	URL       string `json:"url"`
}

type CardFlagRequest struct {
	CardID   int    `json:"cardId"`
	Category string `json:"category"`
	Note     string `json:"note"`
}

type CourseIntroCompletedRequest struct {
	Completed bool `json:"completed"`
}
