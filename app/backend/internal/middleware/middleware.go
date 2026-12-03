package middleware

import (
	"encoding/json"
	"net"
	"net/http"
	"os"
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

// bucketSweepThreshold bounds the map when clients rotate visitor ids; expired
// entries are removed once the map grows past this size.
const bucketSweepThreshold = 1024

var (
	mu      sync.Mutex
	buckets = map[string]*bucket{}
)

// Wrap applies recovery, security headers, CORS and rate limiting.
// CORS wraps the limiter so blocked responses still carry CORS headers and
// preflight requests never consume a bucket.
func Wrap(next http.Handler) http.Handler {
	return recoverer(security(cors(rateLimit(next))))
}

func recoverer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if recover() != nil {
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

// clientKey prefers the anonymous device identity so tunnel users do not share
// one bucket; IP stays the fallback for requests without a valid visitor id.
func clientKey(r *http.Request) string {
	if visitor := r.Header.Get("X-Visitor-Id"); repositories.ValidateVisitorID(visitor) {
		return "visitor:" + visitor
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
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

func rateLimit(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key := clientKey(r)
		now := time.Now()
		mu.Lock()
		b, ok := buckets[key]
		if !ok {
			if len(buckets) >= bucketSweepThreshold {
				sweepExpired(now)
			}
			b = &bucket{reset: now.Add(time.Minute)}
			buckets[key] = b
		} else if now.After(b.reset) {
			b = &bucket{reset: now.Add(time.Minute)}
			buckets[key] = b
		}
		b.count++
		blocked := b.count > limitPerMinute()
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
