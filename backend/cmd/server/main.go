package main

import (
	"context"
	"log"
	"net/http"
	"os"

	"github.com/joho/godotenv"
	_ "github.com/lib/pq"

	"github.com/gsytnik/gsytnik/backend/auth"
	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/section"
	"github.com/gsytnik/gsytnik/backend/rulearn"
)

func main() {
	_ = godotenv.Load()

	cookieSettings := loadCookieSettings()
	allowedOrigins := loadAllowedOrigins()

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
	resumePDF := NewResumePDFStore(client)
	rulearnProgress := rulearn.NewProgressStore(client)
	svc := auth.NewService(accounts)

	audio, err := rulearn.NewR2AudioFromEnv(context.Background())
	if err != nil {
		log.Fatalf("new R2 audio: %v", err)
	}

	sections, err := client.Section.Query().
		WithParent().
		Order(section.BySectionOrder()).
		All(context.Background())
	if err != nil {
		log.Fatalf("get sections: %v", err)
	}
	rulearnSectionTree := buildSectionTree(sections)

	rulearnAPI := &RulearnAPI{
		Sessions:       sessions,
		CookieSettings: cookieSettings,
		Progress:       rulearnProgress,
		client:         client,
		Audio:          audio,
		SectionTree:    rulearnSectionTree,
	}

	api := &API{
		Auth:           svc,
		Sessions:       sessions,
		CookieSettings: cookieSettings,
		ResumePDF:      resumePDF,
		Rulearn:        rulearnAPI,
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	addr := ":" + port
	log.Printf("listening on %s", addr)
	if err := http.ListenAndServe(addr, corsMiddleware(allowedOrigins, api.routes())); err != nil {
		log.Fatalf("listen: %v", err)
	}

}
