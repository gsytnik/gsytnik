package main

import (
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

const (
	serverExpectedTTL           = 15 * time.Minute
	ipAuthLimitPerMinute        = 20
	ipRulearnLimitPerMinute     = 500
	concurrentUsers             = 100
	serverAuthLimitPerMinute    = ipAuthLimitPerMinute * concurrentUsers
	serverRulearnLimitPerMinute = ipRulearnLimitPerMinute * concurrentUsers

	rateLimitIP     = 0
	rateLimitServer = -1
	rateLimitOk     = 1
)

var authIPLimiter = newIPLimiter(ipAuthLimitPerMinute, serverAuthLimitPerMinute, time.Minute)
var rulearnIPLimiter = newIPLimiter(ipRulearnLimitPerMinute, serverRulearnLimitPerMinute, time.Minute)

type ipLimiter struct {
	mu          sync.Mutex
	limit       int
	globalLimit int
	window      time.Duration
	hits        map[string][]time.Time
}

func newIPLimiter(limit int, globalLimit int, window time.Duration) *ipLimiter {
	assert.That(limit > 0, "rateLimiter: limit must be positive")
	assert.That(globalLimit >= limit, "rateLimiter: globalLimit must be greater than or equal to limit")
	assert.That(window > 0, "rateLimiter: window must be positive")

	return &ipLimiter{
		limit:       limit,
		globalLimit: globalLimit,
		window:      window,
		hits:        make(map[string][]time.Time),
	}
}

func rateLimitMiddleware(next http.Handler, iplimiter *ipLimiter) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch iplimiter.allow(clientIP(r)) {
		case rateLimitIP:
			http.Error(w, "Too many requests", http.StatusTooManyRequests)
			return
		case rateLimitServer:
			http.Error(w, "Heavy server traffic", http.StatusTooManyRequests)
			return
		case rateLimitOk:
			next.ServeHTTP(w, r)
			return
		default:
			http.Error(w, "Internal server error", http.StatusInternalServerError)
			return
		}
	})
}

func clientIP(r *http.Request) string {
	if ip := strings.TrimSpace(r.Header.Get("Fly-Client-IP")); ip != "" {
		return ip
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host

}

// 0 is client limit, -1 is server limit, 1 is allowed
func (l *ipLimiter) allow(requestIp string) int {
	l.mu.Lock()
	defer l.mu.Unlock()

	now := time.Now()
	cutoff := now.Add(-l.window)

	recent := trimHits(l.hits[requestIp], cutoff)
	if len(recent) >= l.limit {
		l.hits[requestIp] = recent
		return rateLimitIP
	}

	serverTotal := 0
	for ip, hits := range l.hits {
		trimmed := trimHits(hits, cutoff)
		if len(trimmed) == 0 {
			delete(l.hits, ip)
			continue
		}
		serverTotal += len(trimmed)
		l.hits[ip] = trimmed
	}

	if serverTotal >= l.globalLimit {
		return rateLimitServer
	}

	l.hits[requestIp] = append(recent, now)
	return rateLimitOk
}

func trimHits(hits []time.Time, cutoff time.Time) []time.Time {
	recent := hits[:0]
	for _, t := range hits {
		if t.After(cutoff) {
			recent = append(recent, t)
		}
	}
	return recent
}
