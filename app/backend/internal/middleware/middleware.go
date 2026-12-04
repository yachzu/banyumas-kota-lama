package middleware

import (
	"encoding/json"
	"log/slog"
	"net"
	"net/http"
	"os"
	"runtime/debug"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/xos/banyumas-kota-tua/internal/repositories"
)

type bucket struct {
	count int
	reset time.Time
}

// bucketSweepThreshold triggers an expired-entry sweep; bucketMaxEntries is a
// hard cap so rotating visitor ids cannot grow the map without bound.
const bucketSweepThreshold = 1024
const bucketMaxEntries = 4096

// ipLimitMultiplier lets many legitimate visitors share one NAT/museum IP
// while still bounding visitor-id rotation from a single address.
const ipLimitMultiplier = 10

type limitKey struct {
	key   string
	limit int
}

var (
	mu        sync.Mutex
	buckets   = map[string]*bucket{}
	lastSweep time.Time
)

// Wrap applies recovery, security headers, CORS and rate limiting.
// CORS wraps the limiter so blocked responses still carry CORS headers and
// preflight requests never consume a bucket.
func Wrap(next http.Handler) http.Handler {
	return logging(recoverer(security(cors(rateLimit(next)))))
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (s *statusRecorder) WriteHeader(code int) {
	s.status = code
	s.ResponseWriter.WriteHeader(code)
}

func logging(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(rec, r)
		slog.Info("request",
			"method", r.Method,
			"path", r.URL.Path,
			"status", rec.status,
			"duration_ms", time.Since(start).Milliseconds(),
			"ip", clientIP(r),
		)
	})
}

func recoverer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if recovered := recover(); recovered != nil {
				slog.Error("panic", "error", recovered, "stack", string(debug.Stack()))
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusInternalServerError)
				_ = json.NewEncoder(w).Encode(map[string]string{"message": "internal server error"})
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func security(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		next.ServeHTTP(w, r)
	})
}

func clientIP(r *http.Request) string {
	if ip := forwardedIP(r); ip != "" {
		return ip
	}
	return directIP(r)
}

func directIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

// forwardedIP is honored only behind a trusted proxy; without TRUST_PROXY the
// header is attacker-controlled. Proxy append behavior means the rightmost hop
// is the address the proxy itself saw; TRUST_PROXY_CIDRS additionally skips
// trusted proxy hops when scanning from the right.
func forwardedIP(r *http.Request) string {
	switch strings.ToLower(os.Getenv("TRUST_PROXY")) {
	case "1", "true", "yes":
	default:
		return ""
	}
	trusted := trustedProxies()
	if strings.TrimSpace(os.Getenv("TRUST_PROXY_CIDRS")) != "" && len(trusted) == 0 {
		// Fail closed: a configured-but-invalid list must not trust headers.
		return ""
	}
	if len(trusted) > 0 && !ipInCIDRs(directIP(r), trusted) {
		return ""
	}
	if raw := r.Header.Get("X-Forwarded-For"); raw != "" {
		parts := strings.Split(raw, ",")
		for i := len(parts) - 1; i >= 0; i-- {
			ip := strings.TrimSpace(parts[i])
			if net.ParseIP(ip) == nil {
				return ""
			}
			if len(trusted) == 0 || !ipInCIDRs(ip, trusted) {
				return ip
			}
		}
	}
	if raw := strings.TrimSpace(r.Header.Get("X-Real-IP")); net.ParseIP(raw) != nil {
		return raw
	}
	return ""
}

func trustedProxies() []*net.IPNet {
	var out []*net.IPNet
	for _, raw := range strings.Split(os.Getenv("TRUST_PROXY_CIDRS"), ",") {
		raw = strings.TrimSpace(raw)
		if raw == "" {
			continue
		}
		if _, network, err := net.ParseCIDR(raw); err == nil {
			out = append(out, network)
		}
	}
	return out
}

func ipInCIDRs(raw string, networks []*net.IPNet) bool {
	ip := net.ParseIP(raw)
	if ip == nil {
		return false
	}
	for _, network := range networks {
		if network.Contains(ip) {
			return true
		}
	}
	return false
}

// rateLimits keeps anonymous traffic in its own bucket so a lower anonymous
// limit cannot throttle identified visitors sharing the same address.
func rateLimits(r *http.Request) []limitKey {
	limit := limitPerMinute()
	ip := clientIP(r)
	visitor := r.Header.Get("X-Visitor-Id")
	if !repositories.ValidateVisitorID(visitor) {
		return []limitKey{{key: "anon-ip:" + ip, limit: limit}}
	}
	return []limitKey{
		{key: "ip:" + ip, limit: limit * ipLimitMultiplier},
		{key: "visitor:" + visitor, limit: limit},
	}
}

func limitPerMinute() int {
	if raw := os.Getenv("RATE_LIMIT_PER_MIN"); raw != "" {
		if value, err := strconv.Atoi(raw); err == nil && value > 0 {
			return value
		}
	}
	return 60
}

func sweepExpired(now time.Time) {
	for key, entry := range buckets {
		if now.After(entry.reset) {
			delete(buckets, key)
		}
	}
}

// bucketForLocked returns the bucket for key, resetting it after a minute and
// keeping the map bounded. ponytail: arbitrary eviction at the hard cap; swap
// for LRU if hot-bucket drops show up in metrics.
func bucketForLocked(key string, now time.Time) *bucket {
	if b, ok := buckets[key]; ok {
		if !now.After(b.reset) {
			return b
		}
		b = &bucket{reset: now.Add(time.Minute)}
		buckets[key] = b
		return b
	}
	if len(buckets) >= bucketSweepThreshold && now.Sub(lastSweep) >= time.Minute {
		sweepExpired(now)
		lastSweep = now
	}
	if len(buckets) >= bucketMaxEntries {
		for victim := range buckets {
			delete(buckets, victim)
			break
		}
	}
	b := &bucket{reset: now.Add(time.Minute)}
	buckets[key] = b
	return b
}

func rateLimit(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/health" {
			next.ServeHTTP(w, r)
			return
		}
		now := time.Now()
		mu.Lock()
		blocked := false
		for _, item := range rateLimits(r) {
			b := bucketForLocked(item.key, now)
			b.count++
			if b.count > item.limit {
				blocked = true
			}
		}
		mu.Unlock()
		if blocked {
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Retry-After", "60")
			w.WriteHeader(http.StatusTooManyRequests)
			_ = json.NewEncoder(w).Encode(map[string]string{"message": "terlalu banyak permintaan"})
			return
		}
		next.ServeHTTP(w, r)
	})
}

func cors(next http.Handler) http.Handler {
	allowed := map[string]bool{}
	for _, origin := range strings.Split(os.Getenv("ALLOWED_ORIGINS"), ",") {
		if origin = strings.TrimSpace(origin); origin != "" {
			allowed[origin] = true
		}
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" && allowed[origin] {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
			w.Header().Set("Access-Control-Allow-Methods", "GET, PUT, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-Visitor-Id")
			w.Header().Set("Access-Control-Max-Age", "86400")
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}
