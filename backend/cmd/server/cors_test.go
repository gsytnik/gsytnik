package main

import "testing"

func TestCORSAllowlistWildcard(t *testing.T) {
	allowed := corsAllowlist{
		exact:      map[string]bool{"http://localhost:5173": true},
		httpsHosts: []string{"gsytnik.pages.dev"},
	}

	cases := map[string]bool{
		"http://localhost:5173":                   true,
		"https://gsytnik.pages.dev":               true,
		"https://abc123.gsytnik.pages.dev":        true,
		"https://feat-branch.gsytnik.pages.dev":   true,
		"https://evil.com":                        false,
		"https://gsytnik.pages.dev.evil.com":      false,
		"http://gsytnik.pages.dev":                false,
		"https://gsytnik.pages.dev/path":          false,
		"https://notgsytnik.pages.dev":            false,
		"":                                        false,
	}

	for origin, want := range cases {
		if got := allowed.allows(origin); got != want {
			t.Fatalf("allows(%q)=%v, want %v", origin, got, want)
		}
	}
}

func TestParseHTTPSWildcardOrigin(t *testing.T) {
	host, ok := parseHTTPSWildcardOrigin("https://*.gsytnik.pages.dev")
	if !ok || host != "gsytnik.pages.dev" {
		t.Fatalf("got %q %v", host, ok)
	}
	if _, ok := parseHTTPSWildcardOrigin("https://gsytnik.pages.dev"); ok {
		t.Fatal("exact host should not parse as wildcard")
	}
}
