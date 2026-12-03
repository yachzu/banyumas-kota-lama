package matrix

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/xos/banyumas-kota-tua/internal/models"
	"github.com/xos/banyumas-kota-tua/internal/route"
)

func TestCacheKeySnapsOriginTo100m(t *testing.T) {
	ids := []string{"a", "b"}
	a := cacheKey(&route.Origin{Latitude: -7.5210348, Longitude: 109.2945012}, ids)
	b := cacheKey(&route.Origin{Latitude: -7.5210391, Longitude: 109.2945031}, ids)
	if a != b {
		t.Fatalf("origin dalam grid yang sama harus berbagi kunci: %q != %q", a, b)
	}
	c := cacheKey(&route.Origin{Latitude: -7.5224, Longitude: 109.2944}, ids)
	if a == c {
		t.Fatalf("origin di grid berbeda tidak boleh berbagi kunci: %q", a)
	}
}

func TestFromORSParsesFirstRow(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "test-key" {
			t.Errorf("authorization = %q", r.Header.Get("Authorization"))
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"distances":[[120.5]],"durations":[[96]]}`))
	}))
	defer server.Close()

	oldURL, oldKey := orsMatrixURL, os.Getenv("ORS_API_KEY")
	orsMatrixURL = server.URL
	_ = os.Setenv("ORS_API_KEY", "test-key")
	defer func() {
		orsMatrixURL = oldURL
		_ = os.Setenv("ORS_API_KEY", oldKey)
	}()

	got, err := fromORS(context.Background(), &route.Origin{Latitude: -7.5, Longitude: 109.2}, []models.POI{
		{Identifier: "a", Latitude: -7.51, Longitude: 109.21},
	})
	if err != nil {
		t.Fatalf("err = %v", err)
	}
	if got.Source != "ors" || len(got.POIs) != 1 {
		t.Fatalf("result = %+v", got)
	}
	if got.POIs[0].DistanceM != 120.5 || got.POIs[0].DurationS != 96 {
		t.Fatalf("entry = %+v", got.POIs[0])
	}
}

func TestFromORSRejectsNullCell(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"distances":[[null]],"durations":[[96]]}`))
	}))
	defer server.Close()

	oldURL, oldKey := orsMatrixURL, os.Getenv("ORS_API_KEY")
	orsMatrixURL = server.URL
	_ = os.Setenv("ORS_API_KEY", "test-key")
	defer func() {
		orsMatrixURL = oldURL
		_ = os.Setenv("ORS_API_KEY", oldKey)
	}()

	_, err := fromORS(context.Background(), &route.Origin{Latitude: -7.5, Longitude: 109.2}, []models.POI{
		{Identifier: "a", Latitude: -7.51, Longitude: 109.21},
	})
	if err == nil {
		t.Fatal("expected an error for a null matrix cell")
	}
}

func TestFallbackUsesStraightLineAndWalkingSpeed(t *testing.T) {
	got := fallback(&route.Origin{Latitude: 0, Longitude: 0}, []models.POI{
		{Identifier: "a", Latitude: 0, Longitude: 0.01},
	})
	if got.Source != "straight" || len(got.POIs) != 1 {
		t.Fatalf("result = %+v", got)
	}
	if got.POIs[0].DistanceM < 1000 || got.POIs[0].DistanceM > 1200 {
		t.Fatalf("distance = %v", got.POIs[0].DistanceM)
	}
	if got.POIs[0].DurationS != got.POIs[0].DistanceM/route.WalkingSpeed {
		t.Fatalf("duration = %v", got.POIs[0].DurationS)
	}
}
