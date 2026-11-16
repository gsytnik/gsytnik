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
