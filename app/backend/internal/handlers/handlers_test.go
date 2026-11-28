package handlers

import (
	"database/sql"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestGetRuteValidasi(t *testing.T) {
	db := new(sql.DB) // hanya untuk lolos guard; validasi terjadi sebelum query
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
