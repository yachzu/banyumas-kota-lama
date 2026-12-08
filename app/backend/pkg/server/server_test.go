package server

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestUnknownPathIsJSON404(t *testing.T) {
	rec := httptest.NewRecorder()
	New(nil).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/tidak-ada", nil))

	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want 404", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.Contains(ct, "application/json") {
		t.Fatalf("content-type = %q", ct)
	}
	var body map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil || body["message"] != "Not Found" {
		t.Fatalf("body = %q, err = %v", rec.Body.String(), err)
	}
}

func TestWrongMethodIsJSON405(t *testing.T) {
	rec := httptest.NewRecorder()
	New(nil).ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/api/v1/poi", nil))

	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want 405", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.Contains(ct, "application/json") {
		t.Fatalf("content-type = %q", ct)
	}
	var body map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil || body["message"] != "metode tidak diizinkan" {
		t.Fatalf("body = %q, err = %v", rec.Body.String(), err)
	}
	if allow := rec.Header().Get("Allow"); allow != "GET" {
		t.Fatalf("Allow = %q", allow)
	}
}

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

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503", rec.Code)
	}
	if got := rec.Body.String(); got != "{\"status\":\"starting\"}\n" {
		t.Fatalf("body = %q", got)
	}
}

func TestHealthPingOK(t *testing.T) {
	conn := newStubDB(t, false)
	defer conn.Close()

	rec := httptest.NewRecorder()
	New(conn).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if got := rec.Body.String(); got != "{\"status\":\"ok\"}\n" {
		t.Fatalf("body = %q", got)
	}
}

func TestHealthPingError(t *testing.T) {
	conn := newStubDB(t, true)
	defer conn.Close()

	rec := httptest.NewRecorder()
	New(conn).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503", rec.Code)
	}
	if got := rec.Body.String(); got != "{\"status\":\"error\"}\n" {
		t.Fatalf("body = %q", got)
	}
}

// Minimal database/sql driver so the ping path is tested without Postgres.
type stubDriver struct{}

func (stubDriver) Open(dsn string) (driver.Conn, error) { return stubConn{fail: dsn == "fail"}, nil }

type stubConn struct{ fail bool }

func (c stubConn) Prepare(string) (driver.Stmt, error) { return nil, errors.New("not implemented") }
func (c stubConn) Close() error                        { return nil }
func (c stubConn) Begin() (driver.Tx, error)           { return nil, errors.New("not implemented") }
func (c stubConn) Ping(context.Context) error {
	if c.fail {
		return errors.New("database down")
	}
	return nil
}

func init() { sql.Register("server-test-stub", stubDriver{}) }

func newStubDB(t *testing.T, fail bool) *sql.DB {
	t.Helper()
	dsn := "ok"
	if fail {
		dsn = "fail"
	}
	conn, err := sql.Open("server-test-stub", dsn)
	if err != nil {
		t.Fatal(err)
	}
	return conn
}
