package main

import (
	"net/http"
	"net/url"
	"os"
	"strings"

	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

type corsAllowlist struct {
	exact map[string]bool
	// For https://*.example.com entries: scheme must be https and host is example.com or *.example.com.
	httpsHosts []string
}

func corsMiddleware(allowed corsAllowlist, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if allowed.allows(origin) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			w.Header().Set("Vary", "Origin")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (a corsAllowlist) allows(origin string) bool {
	if origin == "" {
		return false
	}
	if a.exact[origin] {
		return true
	}

	u, err := url.Parse(origin)
	if err != nil || u.Scheme != "https" || u.Host == "" || u.User != nil {
		return false
	}
	if u.Path != "" && u.Path != "/" {
		return false
	}
	if u.RawQuery != "" || u.Fragment != "" {
		return false
	}

	host := strings.ToLower(u.Hostname())
	for _, allowedHost := range a.httpsHosts {
		if host == allowedHost || strings.HasSuffix(host, "."+allowedHost) {
			return true
		}
	}
	return false
}

func loadAllowedOrigins() corsAllowlist {
	a := corsAllowlist{exact: make(map[string]bool)}
	for _, o := range strings.Split(os.Getenv("CORS_ORIGINS"), ",") {
		o = strings.TrimSpace(o)
		if o == "" {
			continue
		}
		if host, ok := parseHTTPSWildcardOrigin(o); ok {
			a.httpsHosts = append(a.httpsHosts, host)
			continue
		}
		a.exact[o] = true
	}
	return a
}

// parseHTTPSWildcardOrigin accepts https://*.example.com and returns example.com.
func parseHTTPSWildcardOrigin(pattern string) (string, bool) {
	u, err := url.Parse(pattern)
	if err != nil || u.Scheme != "https" || u.User != nil {
		return "", false
	}
	if u.Path != "" && u.Path != "/" {
		return "", false
	}
	if u.RawQuery != "" || u.Fragment != "" {
		return "", false
	}
	host := strings.ToLower(u.Hostname())
	if !strings.HasPrefix(host, "*.") {
		return "", false
	}
	base := strings.TrimPrefix(host, "*.")
	if base == "" || strings.Contains(base, "*") {
		return "", false
	}
	assert.That(base != "", "parseHTTPSWildcardOrigin: base is empty")
	assert.That(!strings.Contains(base, "*"), "parseHTTPSWildcardOrigin: base contains wildcard")
	return base, true
}
