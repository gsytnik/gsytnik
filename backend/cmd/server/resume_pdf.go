package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"sync"
	"time"

	"github.com/chromedp/chromedp"
	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/resume"
	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

type ResumePDFStore struct {
	client *ent.Client
}

func NewResumePDFStore(client *ent.Client) *ResumePDFStore {
	return &ResumePDFStore{client: client}
}

const resumePDFVersion = "2026-11-04"

var (
	resumePDFmutex sync.Mutex
	resumePDFcache []byte
	resumePDFkey   string
)

func resumeCacheKey(pageURL, phone string) string {
	sum := sha256.Sum256([]byte(pageURL + "\x00" + phone + "\x00" + resumePDFVersion))
	hash := hex.EncodeToString(sum[:])
	return hash
}

func renderResumePDF(ctx context.Context, pageURL, phone string) ([]byte, error) {
	assert.That(pageURL != "", "renderResumePDF: pageURL is required")
	assert.That(phone != "", "renderResumePDF: phone is required")

	allocCtx, stopAlloc := chromedp.NewExecAllocator(ctx,
		append(chromedp.DefaultExecAllocatorOptions[:],
			chromedp.ExecPath("/usr/bin/chromium-browser"),
			chromedp.Flag("headless", true),
			chromedp.Flag("disable-gpu", true),
			chromedp.Flag("no-sandbox", true),
		)...,
	)
	defer stopAlloc()

	// First chromedp call on this context starts the browser; keep it without a short timeout.
	browserCtx, stopBrowser := chromedp.NewContext(allocCtx)
	defer stopBrowser()

	if err := chromedp.Do(browserCtx, chromedp.Navigate(pageURL)); err != nil {
		return nil, err
	}

	runCtx, cancel := context.WithTimeout(browserCtx, 60*time.Second)
	defer cancel()

	// Wait for the resume article, not [data-resume-phone]: that span is display:none
	// on screen, so WaitVisible would hang forever.
	if err := chromedp.Do(runCtx,
		chromedp.WaitVisible(chromedp.CSS(`.resume`)),
		chromedp.Evaluate[chromedp.Void](fmt.Sprintf(
			`document.querySelector('[data-resume-phone]').textContent = %q`,
			phone,
		)),
	); err != nil {
		return nil, err
	}

	return chromedp.Run(runCtx, chromedp.PrintToPDF(
		chromedp.PDFPrintBackground(),
		chromedp.PDFPreferCSSPageSize(),
	))
}
