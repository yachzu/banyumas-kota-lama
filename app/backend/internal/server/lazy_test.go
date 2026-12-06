package server

import (
	"database/sql"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
)

func TestNewLazyServesOtherRequestsWhileOpening(t *testing.T) {
	started := make(chan struct{})
	release := make(chan struct{})
	var once sync.Once
	open := func() (*sql.DB, error) {
		once.Do(func() { close(started) })
		<-release
		return nil, errors.New("database down")
	}
	handler := NewLazy(open)

	first := httptest.NewRecorder()
	firstDone := make(chan struct{})
	go func() {
		handler.ServeHTTP(first, httptest.NewRequest(http.MethodGet, "/api/v1/poi", nil))
		close(firstDone)
	}()
	<-started

	second := httptest.NewRecorder()
	secondDone := make(chan struct{})
	go func() {
		handler.ServeHTTP(second, httptest.NewRequest(http.MethodGet, "/api/v1/poi", nil))
		close(secondDone)
	}()
	select {
	case <-secondDone:
	case <-time.After(time.Second):
		close(release)
		t.Fatal("request kedua tertahan menunggu open")
	}
	if second.Code != http.StatusServiceUnavailable {
		t.Errorf("request kedua status = %d, want 503", second.Code)
	}

	health := httptest.NewRecorder()
	handler.ServeHTTP(health, httptest.NewRequest(http.MethodGet, "/health", nil))
	if health.Code != http.StatusServiceUnavailable {
		t.Errorf("health saat open status = %d, want 503", health.Code)
	}

	close(release)
	<-firstDone
	if first.Code != http.StatusServiceUnavailable {
		t.Errorf("request pertama status = %d, want 503", first.Code)
	}
}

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
