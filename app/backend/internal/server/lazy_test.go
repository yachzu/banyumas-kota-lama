package server

import (
	"database/sql"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	_ "github.com/jackc/pgx/v5/stdlib"
)

func TestNewLazyRetriesAfterFailure(t *testing.T) {
	calls := 0
	open := func() (*sql.DB, error) {
		calls++
		if calls == 1 {
			return nil, errors.New("database down")
		}
		return sql.Open("pgx", "postgres://127.0.0.1:1/none?sslmode=disable")
	}
	handler := NewLazy(open)

	first := httptest.NewRecorder()
	handler.ServeHTTP(first, httptest.NewRequest(http.MethodGet, "/api/v1/poi", nil))
	if first.Code != http.StatusServiceUnavailable {
		t.Fatalf("first request status = %d, want 503", first.Code)
	}

	second := httptest.NewRecorder()
	handler.ServeHTTP(second, httptest.NewRequest(http.MethodGet, "/api/v1/poi", nil))
	if second.Code != http.StatusInternalServerError {
		t.Fatalf("second request status = %d, want 500 from the real query path", second.Code)
	}
	if calls != 2 {
		t.Fatalf("open calls = %d, want 2", calls)
	}

	third := httptest.NewRecorder()
	handler.ServeHTTP(third, httptest.NewRequest(http.MethodGet, "/api/v1/poi", nil))
	if calls != 2 {
		t.Fatalf("open called again after success: %d", calls)
	}
}
