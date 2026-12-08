package middleware

import (
	"bytes"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func captureLogs(t *testing.T) *bytes.Buffer {
	t.Helper()
	var buf bytes.Buffer
	old := slog.Default()
	slog.SetDefault(slog.New(slog.NewTextHandler(&buf, nil)))
	t.Cleanup(func() { slog.SetDefault(old) })
	return &buf
}

func TestLoggingRecordsStatus(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "60")
	logs := captureLogs(t)
	handler := Wrap(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusTeapot)
	}))
	if code := call(handler, "203.0.113.20:9000", ""); code != http.StatusTeapot {
		t.Fatalf("status = %d", code)
	}
	got := logs.String()
	if !strings.Contains(got, "status=418") || !strings.Contains(got, "path=/") {
		t.Fatalf("log = %q", got)
	}
}

func TestRecovererLogsPanicWithStack(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "60")
	logs := captureLogs(t)
	handler := Wrap(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("boom")
	}))
	rec := do(handler, http.MethodGet, "203.0.113.21:9000", "", "")
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", rec.Code)
	}
	got := logs.String()
	if !strings.Contains(got, "panic") || !strings.Contains(got, "boom") || !strings.Contains(got, "stack=") {
		t.Fatalf("log = %q", got)
	}
}

func resetBuckets() {
	mu.Lock()
	buckets = map[string]*bucket{}
	lastSweep = time.Time{}
	mu.Unlock()
}

func doWithHeader(handler http.Handler, ip, header, value string) int {
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = ip
	req.Header.Set(header, value)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec.Code
}

func TestRateLimitExemptsHealth(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "1")
	handler := okHandler()
	for i := 0; i < 3; i++ {
		req := httptest.NewRequest(http.MethodGet, "/health", nil)
		req.RemoteAddr = "203.0.113.30:9000"
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("health %d = %d", i, rec.Code)
		}
	}
}

func TestRateLimitTrustsForwardedIP(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "1")
	t.Setenv("TRUST_PROXY", "true")
	handler := okHandler()

	if code := doWithHeader(handler, "10.0.0.1:9000", "X-Forwarded-For", "203.0.113.40"); code != http.StatusOK {
		t.Fatalf("client A = %d", code)
	}
	if code := doWithHeader(handler, "10.0.0.1:9000", "X-Forwarded-For", "203.0.113.41"); code != http.StatusOK {
		t.Fatalf("client B = %d", code)
	}
	if code := doWithHeader(handler, "10.0.0.1:9000", "X-Forwarded-For", "203.0.113.40"); code != http.StatusTooManyRequests {
		t.Fatalf("client A kedua = %d, want 429", code)
	}
}

func TestRateLimitIgnoresForgedXFFPrefix(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "1")
	t.Setenv("TRUST_PROXY", "true")
	t.Setenv("TRUST_PROXY_CIDRS", "")
	handler := okHandler()

	if code := doWithHeader(handler, "10.0.0.3:9000", "X-Forwarded-For", "1.1.1.1, 203.0.113.60"); code != http.StatusOK {
		t.Fatalf("request 1 = %d", code)
	}
	if code := doWithHeader(handler, "10.0.0.3:9000", "X-Forwarded-For", "2.2.2.2, 203.0.113.60"); code != http.StatusTooManyRequests {
		t.Fatalf("request 2 = %d, want 429 karena hop terakhir sama", code)
	}
}

func TestRateLimitRequiresTrustedProxyCIDR(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "1")
	t.Setenv("TRUST_PROXY", "true")
	t.Setenv("TRUST_PROXY_CIDRS", "10.0.0.0/8")
	handler := okHandler()

	// Peer di luar CIDR: header tidak dipercaya, kedua request memakai IP peer.
	if code := doWithHeader(handler, "192.0.2.9:9000", "X-Forwarded-For", "203.0.113.70"); code != http.StatusOK {
		t.Fatalf("request 1 = %d", code)
	}
	if code := doWithHeader(handler, "192.0.2.9:9000", "X-Forwarded-For", "203.0.113.71"); code != http.StatusTooManyRequests {
		t.Fatalf("request 2 = %d, want 429", code)
	}
}

func TestRateLimitFailsClosedOnInvalidProxyCIDR(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "1")
	t.Setenv("TRUST_PROXY", "true")
	t.Setenv("TRUST_PROXY_CIDRS", "bukan-cidr")
	handler := okHandler()

	if code := doWithHeader(handler, "10.0.0.4:9000", "X-Forwarded-For", "203.0.113.80"); code != http.StatusOK {
		t.Fatalf("request 1 = %d", code)
	}
	if code := doWithHeader(handler, "10.0.0.4:9000", "X-Forwarded-For", "203.0.113.81"); code != http.StatusTooManyRequests {
		t.Fatalf("request 2 = %d, want 429", code)
	}
}

func TestRateLimitIgnoresForwardedIPWithoutTrust(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "1")
	t.Setenv("TRUST_PROXY", "")
	handler := okHandler()

	if code := doWithHeader(handler, "10.0.0.2:9000", "X-Forwarded-For", "203.0.113.50"); code != http.StatusOK {
		t.Fatalf("request 1 = %d", code)
	}
	if code := doWithHeader(handler, "10.0.0.2:9000", "X-Forwarded-For", "203.0.113.51"); code != http.StatusTooManyRequests {
		t.Fatalf("request 2 = %d, want 429", code)
	}
}

func do(handler http.Handler, method, ip, visitor, origin string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, "/", nil)
	req.RemoteAddr = ip
	if visitor != "" {
		req.Header.Set("X-Visitor-Id", visitor)
	}
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func call(handler http.Handler, ip, visitor string) int {
	return do(handler, http.MethodGet, ip, visitor, "").Code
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

func TestRateLimitFallsBackToIPForInvalidVisitor(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "1")
	handler := okHandler()

	if code := call(handler, "203.0.113.10:9000", "invalid id!"); code != http.StatusOK {
		t.Fatalf("request 1 = %d", code)
	}
	if code := call(handler, "203.0.113.10:9000", "another invalid"); code != http.StatusTooManyRequests {
		t.Fatalf("request 2 = %d, want 429", code)
	}
}

func TestBlockedRequestKeepsCORSHeaders(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "1")
	t.Setenv("ALLOWED_ORIGINS", "https://app.example")
	handler := okHandler()

	if code := call(handler, "203.0.113.11:9000", "visitor-ggggggg7"); code != http.StatusOK {
		t.Fatalf("request 1 = %d", code)
	}
	rec := do(handler, http.MethodGet, "203.0.113.11:9000", "visitor-ggggggg7", "https://app.example")
	if rec.Code != http.StatusTooManyRequests {
		t.Fatalf("request 2 = %d, want 429", rec.Code)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "https://app.example" {
		t.Fatalf("ACAO pada 429 = %q", got)
	}
}

func TestPreflightDoesNotConsumeRateLimit(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "1")
	t.Setenv("ALLOWED_ORIGINS", "https://app.example")
	handler := okHandler()

	rec := do(handler, http.MethodOptions, "203.0.113.12:9000", "", "https://app.example")
	if rec.Code != http.StatusNoContent {
		t.Fatalf("preflight = %d, want 204", rec.Code)
	}
	if got := rec.Header().Get("Access-Control-Max-Age"); got != "86400" {
		t.Fatalf("max-age = %q", got)
	}
	// Tanpa visitor id: preflight dan GET berbagi bucket IP. Limit 1 membuktikan
	// preflight tidak ikut dihitung.
	if code := call(handler, "203.0.113.12:9000", ""); code != http.StatusOK {
		t.Fatalf("GET setelah preflight = %d, want 200", code)
	}
}

func TestRateLimitCapsVisitorRotationPerIP(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "1")
	handler := okHandler()

	for i := 0; i < 10; i++ {
		if code := call(handler, "203.0.113.14:9000", fmt.Sprintf("visitor-rot%06d", i)); code != http.StatusOK {
			t.Fatalf("visitor %d = %d, want 200", i, code)
		}
	}
	if code := call(handler, "203.0.113.14:9000", "visitor-rot000099"); code != http.StatusTooManyRequests {
		t.Fatalf("visitor ke-11 = %d, want 429", code)
	}
}

func TestRateLimitBoundsBucketMap(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "10")

	mu.Lock()
	for i := 0; i < bucketMaxEntries; i++ {
		buckets[fmt.Sprintf("live-%d", i)] = &bucket{reset: time.Now().Add(time.Minute)}
	}
	mu.Unlock()

	if code := call(okHandler(), "203.0.113.15:9000", ""); code != http.StatusOK {
		t.Fatalf("request = %d", code)
	}

	mu.Lock()
	size := len(buckets)
	mu.Unlock()
	if size > bucketMaxEntries {
		t.Fatalf("buckets = %d, max %d", size, bucketMaxEntries)
	}
}

func TestRateLimitSweepsExpiredBuckets(t *testing.T) {
	resetBuckets()
	t.Setenv("RATE_LIMIT_PER_MIN", "10")

	mu.Lock()
	for i := 0; i < bucketSweepThreshold; i++ {
		buckets[fmt.Sprintf("expired-%d", i)] = &bucket{reset: time.Now().Add(-time.Minute)}
	}
	mu.Unlock()

	if code := call(okHandler(), "203.0.113.13:9000", "visitor-iiiiiii9"); code != http.StatusOK {
		t.Fatalf("request = %d", code)
	}

	mu.Lock()
	size := len(buckets)
	mu.Unlock()
	// Satu request dengan visitor valid membuat bucket IP + visitor.
	if size != 2 {
		t.Fatalf("buckets = %d, want 2 setelah sweep", size)
	}
}
