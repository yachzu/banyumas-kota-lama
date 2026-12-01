package handlers

import (
	"database/sql"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestGetRuteValidasi(t *testing.T) {
	db := new(sql.DB) // only to satisfy the guard; validation happens before the query
	cases := []struct {
		query string
		code  int
	}{
		{"", http.StatusBadRequest},
		{"poi=a", http.StatusBadRequest},
		{"poi=a,b,a", http.StatusBadRequest},
	}
	for _, c := range cases {
		rec := httptest.NewRecorder()
		GetRute(db)(rec, httptest.NewRequest(http.MethodGet, "/api/v1/rute?"+c.query, nil))
		if rec.Code != c.code {
			t.Errorf("query %q: status = %d, want %d", c.query, rec.Code, c.code)
		}
	}
}

func TestSetLikeValidasi(t *testing.T) {
	cases := []struct {
		name       string
		identifier string
		visitor    string
		wantCode   int
	}{
		{"tanpa visitor", "x", "", http.StatusBadRequest},
		{"visitor pendek", "x", "ab", http.StatusBadRequest},
		{"identifier kosong", "", "test-0001", http.StatusBadRequest},
		{"db nil", "x", "test-0001", http.StatusServiceUnavailable},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPut, "/api/v1/poi/x/like", nil)
			req.SetPathValue("identifier", c.identifier)
			if c.visitor != "" {
				req.Header.Set("X-Visitor-Id", c.visitor)
			}
			rec := httptest.NewRecorder()
			SetLike(nil)(rec, req)
			if rec.Code != c.wantCode {
				t.Fatalf("status = %d, want %d", rec.Code, c.wantCode)
			}
		})
	}
}

func TestWriteErrorEnvelope(t *testing.T) {
	rec := httptest.NewRecorder()
	writeError(rec, http.StatusNotFound, "POI tidak ditemukan")
	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d", rec.Code)
	}
	if rec.Body.String() != "{\"message\":\"POI tidak ditemukan\"}\n" {
		t.Fatalf("body = %q", rec.Body.String())
	}
}
