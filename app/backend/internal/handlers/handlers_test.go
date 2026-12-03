package handlers

import (
	"database/sql"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/xos/banyumas-kota-tua/internal/db"
)

func TestParseRouteIDs(t *testing.T) {
	got, err := parseRouteIDs(" kota-lama-banyumas , museum-wayang-sendang-mas ")
	if err != nil {
		t.Fatalf("parseRouteIDs: %v", err)
	}
	want := []string{"kota-lama-banyumas", "museum-wayang-sendang-mas"}
	if len(got) != len(want) || got[0] != want[0] || got[1] != want[1] {
		t.Fatalf("got %v, want %v", got, want)
	}

	for _, raw := range []string{"a,", "a,a", "a, ,b"} {
		if _, err := parseRouteIDs(raw); err == nil {
			t.Errorf("parseRouteIDs(%q) should fail", raw)
		}
	}
}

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

func TestGetWalkMatrixValidasi(t *testing.T) {
	cases := []struct {
		name  string
		query string
		code  int
	}{
		{"tanpa origin", "", http.StatusBadRequest},
		{"origin bukan angka", "origin=abc,109.2", http.StatusBadRequest},
		{"origin di luar rentang", "origin=-91,109.2", http.StatusBadRequest},
		{"origin valid db nil", "origin=-7.521,109.294", http.StatusServiceUnavailable},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			GetWalkMatrix(nil)(rec, httptest.NewRequest(http.MethodGet, "/api/v1/rute/matrix?"+c.query, nil))
			if rec.Code != c.code {
				t.Fatalf("query %q: status = %d, want %d", c.query, rec.Code, c.code)
			}
		})
	}
}

func TestGetRuteOriginValidasi(t *testing.T) {
	var db *sql.DB // nil so a valid request stops at the 503 guard
	cases := []struct {
		name  string
		query string
		code  int
	}{
		{"origin valid satu poi", "poi=a&origin=-7.521,109.294", http.StatusServiceUnavailable},
		{"origin valid dua poi", "poi=a,b&origin=-7.521,109.294", http.StatusServiceUnavailable},
		{"origin tanpa dua koordinat", "poi=a&origin=-7.521", http.StatusBadRequest},
		{"origin bukan angka", "poi=a&origin=abc,109.294", http.StatusBadRequest},
		{"origin di luar rentang", "poi=a&origin=-91,109.294", http.StatusBadRequest},
		{"origin kosong jatuh ke aturan lama", "poi=a&origin=", http.StatusBadRequest},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			GetRute(db)(rec, httptest.NewRequest(http.MethodGet, "/api/v1/rute?"+c.query, nil))
			if rec.Code != c.code {
				t.Fatalf("query %q: status = %d, want %d", c.query, rec.Code, c.code)
			}
		})
	}
}

func TestGetRuteMissingPOI404(t *testing.T) {
	conn, _, err := db.Open()
	if err != nil {
		t.Skipf("database lokal tidak tersedia: %v", err)
	}
	defer conn.Close()

	rec := httptest.NewRecorder()
	GetRute(conn)(rec, httptest.NewRequest(http.MethodGet,
		"/api/v1/rute?poi=kota-lama-banyumas,tidak-ada-poi", nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want 404 (body %s)", rec.Code, rec.Body.String())
	}
}
