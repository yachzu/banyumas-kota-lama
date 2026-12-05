package matrix

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/xos/banyumas-kota-tua/internal/models"
	"github.com/xos/banyumas-kota-tua/internal/route"
)

func resetMatrixCache() {
	mu.Lock()
	cache = map[string]cached{}
	mu.Unlock()
}

func TestStoreMatrixTTL(t *testing.T) {
	resetMatrixCache()
	storeMatrix("ttl", Result{Source: "ors"})
	mu.Lock()
	hit, ok := cache["ttl"]
	mu.Unlock()
	if !ok {
		t.Fatal("hasil ORS harus di-cache")
	}
	if time.Until(hit.expires) < 23*time.Hour {
		t.Fatalf("TTL = %v", time.Until(hit.expires))
	}
}

func TestMatrixCacheStaysBounded(t *testing.T) {
	resetMatrixCache()
	mu.Lock()
	for i := 0; i < matrixCacheMaxEntries; i++ {
		cache[fmt.Sprintf("k%d", i)] = cached{expires: time.Now().Add(time.Hour)}
	}
	mu.Unlock()

	storeMatrix("new", Result{Source: "ors"})

	mu.Lock()
	size := len(cache)
	_, ok := cache["new"]
	mu.Unlock()
	if size > matrixCacheMaxEntries {
		t.Fatalf("cache = %d, max %d", size, matrixCacheMaxEntries)
	}
	if !ok {
		t.Fatal("entri baru harus tersimpan setelah eviction")
	}
}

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

func TestCacheKeyHalfBoundaryMatchesBrowser(t *testing.T) {
	// Math.round(-7521.5) = -7521, while fmt("%.3f", -7.5215) says -7.522.
	got := cacheKey(&route.Origin{Latitude: -7.5215, Longitude: 109.2945}, []string{"a"})
	if want := "-7.521,109.295|a"; got != want {
		t.Fatalf("key = %q, want %q", got, want)
	}
}

func TestFromORSParsesFirstRow(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "test-key" {
			t.Errorf("authorization = %q", r.Header.Get("Authorization"))
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"distances":[[0,120.5],[120.5,0]],"durations":[[0,96],[96,0]]}`))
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

func TestFromORSParsesPairwiseMatrix(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Locations    [][]float64 `json:"locations"`
			Sources      []int       `json:"sources"`
			Destinations []int       `json:"destinations"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Errorf("decode request: %v", err)
		}
		if len(body.Locations) != 3 || len(body.Sources) != 3 || len(body.Destinations) != 3 {
			t.Errorf("request harus meminta matrix penuh: locations=%d sources=%d destinations=%d",
				len(body.Locations), len(body.Sources), len(body.Destinations))
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{
			"distances":[[0,120.5,300.25],[120.5,0,180.75],[300.25,180.75,0]],
			"durations":[[0,96,240],[96,0,144],[240,144,0]]
		}`))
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
		{Identifier: "b", Latitude: -7.52, Longitude: 109.22},
	})
	if err != nil {
		t.Fatalf("err = %v", err)
	}
	if len(got.POIs) != 2 || got.POIs[0].DistanceM != 120.5 || got.POIs[1].DistanceM != 300.25 {
		t.Fatalf("pois = %+v", got.POIs)
	}
	if len(got.Matrix.Identifiers) != 2 || got.Matrix.Identifiers[0] != "a" || got.Matrix.Identifiers[1] != "b" {
		t.Fatalf("identifiers = %v", got.Matrix.Identifiers)
	}
	if got.Matrix.DistancesM[0][1] != 180.75 || got.Matrix.DurationsS[1][0] != 144 {
		t.Fatalf("matrix = %+v", got.Matrix)
	}
}

func TestFromORSRejectsNullCell(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"distances":[[0,120.5],[120.5,null]],"durations":[[0,96],[96,0]]}`))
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
	pois := []models.POI{
		{Identifier: "a", Latitude: 0, Longitude: 0.01},
		{Identifier: "b", Latitude: 0, Longitude: 0.02},
	}
	got := fallback(&route.Origin{Latitude: 0, Longitude: 0}, pois)
	if got.Source != "straight" || len(got.POIs) != 2 {
		t.Fatalf("result = %+v", got)
	}
	if got.POIs[0].DistanceM < 1000 || got.POIs[0].DistanceM > 1200 {
		t.Fatalf("distance = %v", got.POIs[0].DistanceM)
	}
	if got.POIs[0].DurationS != got.POIs[0].DistanceM/route.WalkingSpeed {
		t.Fatalf("duration = %v", got.POIs[0].DurationS)
	}
	if len(got.Matrix.Identifiers) != 2 || got.Matrix.Identifiers[0] != "a" || got.Matrix.Identifiers[1] != "b" {
		t.Fatalf("identifiers = %v", got.Matrix.Identifiers)
	}
	if got.Matrix.DistancesM[0][1] < 1000 || got.Matrix.DistancesM[0][1] > 1200 {
		t.Fatalf("pairwise distance = %v", got.Matrix.DistancesM[0][1])
	}
	if got.Matrix.DurationsS[0][1] != got.Matrix.DistancesM[0][1]/route.WalkingSpeed {
		t.Fatalf("pairwise duration = %v", got.Matrix.DurationsS[0][1])
	}
}
