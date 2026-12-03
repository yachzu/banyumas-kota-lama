package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func resetBuckets() {
	mu.Lock()
	buckets = map[string]*bucket{}
	mu.Unlock()
}

func call(handler http.Handler, ip, visitor string) int {
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = ip
	if visitor != "" {
		req.Header.Set("X-Visitor-Id", visitor)
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec.Code
}

func okHandler() http.Handler {
	return Wrap(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
}

func TestRateLimitSeparatesVisitorsOnSameIP(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "60")
	handler := okHandler()

	for i := 0; i < 60; i++ {
		if code := call(handler, "203.0.113.7:9000", "visitor-aaaaaaa1"); code != http.StatusOK {
			t.Fatalf("request %d = %d", i, code)
		}
	}
	if code := call(handler, "203.0.113.7:9000", "visitor-aaaaaaa1"); code != http.StatusTooManyRequests {
		t.Fatalf("visitor yang sama = %d, want 429", code)
	}
	if code := call(handler, "203.0.113.7:9000", "visitor-bbbbbbb2"); code != http.StatusOK {
		t.Fatalf("visitor lain di IP yang sama = %d, want 200", code)
	}
}

func TestRateLimitReadsEnv(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "2")
	handler := okHandler()

	if code := call(handler, "203.0.113.8:9000", "visitor-ccccccc3"); code != http.StatusOK {
		t.Fatalf("request 1 = %d", code)
	}
	if code := call(handler, "203.0.113.8:9000", "visitor-ccccccc3"); code != http.StatusOK {
		t.Fatalf("request 2 = %d", code)
	}
	if code := call(handler, "203.0.113.8:9000", "visitor-ccccccc3"); code != http.StatusTooManyRequests {
		t.Fatalf("request 3 = %d, want 429", code)
	}
}

func TestRateLimitFallsBackToIP(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "1")
	handler := okHandler()

	if code := call(handler, "203.0.113.9:9000", ""); code != http.StatusOK {
		t.Fatalf("request 1 = %d", code)
	}
	if code := call(handler, "203.0.113.9:9000", ""); code != http.StatusTooManyRequests {
		t.Fatalf("request 2 = %d, want 429", code)
	}
}
