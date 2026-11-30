package server

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestLikeRouteTerdaftar(t *testing.T) {
	req := httptest.NewRequest(http.MethodPut, "/api/v1/poi/x/like", nil)
	req.Header.Set("X-Visitor-Id", "test-0001")
	rec := httptest.NewRecorder()
	New(nil).ServeHTTP(rec, req)
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503 (route harus terdaftar, bukan 404)", rec.Code)
	}
}

func TestHealth(t *testing.T) {
	rec := httptest.NewRecorder()
	New(nil).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if got := rec.Body.String(); got != "{\"status\":\"ok\"}\n" {
		t.Fatalf("body = %q", got)
	}
}
