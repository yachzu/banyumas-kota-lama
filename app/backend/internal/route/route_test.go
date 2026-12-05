package route

import (
	"fmt"
	"math"
	"testing"
	"time"

	"github.com/xos/banyumas-kota-tua/internal/models"
)

func resetRouteCache() {
	mu.Lock()
	cache = map[string]cached{}
	mu.Unlock()
}

func TestRouteCacheStaysBounded(t *testing.T) {
	resetRouteCache()
	mu.Lock()
	for i := 0; i < routeCacheMaxEntries; i++ {
		cache[fmt.Sprintf("k%d", i)] = cached{expires: time.Now().Add(time.Hour)}
	}
	mu.Unlock()

	storeRoute("new", models.Rute{Source: "ors"})

	mu.Lock()
	size := len(cache)
	_, ok := cache["new"]
	mu.Unlock()
	if size > routeCacheMaxEntries {
		t.Fatalf("cache = %d, max %d", size, routeCacheMaxEntries)
	}
	if !ok {
		t.Fatal("entri baru harus tersimpan setelah eviction")
	}
}

func TestStoreRouteCachesOnlyORS(t *testing.T) {
	resetRouteCache()
	storeRoute("fallback", models.Rute{Source: "straight", Fallback: true})
	mu.Lock()
	_, cachedFallback := cache["fallback"]
	mu.Unlock()
	if cachedFallback {
		t.Fatal("fallback straight tidak boleh di-cache")
	}

	storeRoute("ors", models.Rute{Source: "ors"})
	mu.Lock()
	hit, ok := cache["ors"]
	mu.Unlock()
	if !ok || hit.route.Source != "ors" {
		t.Fatalf("hasil ORS harus di-cache: %+v", hit)
	}
	if time.Until(hit.expires) < 23*time.Hour {
		t.Fatalf("TTL = %v", time.Until(hit.expires))
	}
}

func TestCacheKeySnapsOriginTo100m(t *testing.T) {
	a := cacheKey([]string{"a", "b"}, &Origin{Latitude: -7.5210348, Longitude: 109.2945012})
	b := cacheKey([]string{"a", "b"}, &Origin{Latitude: -7.5210391, Longitude: 109.2945031})
	if a != b {
		t.Fatalf("origin dalam grid yang sama harus berbagi kunci: %q != %q", a, b)
	}
	c := cacheKey([]string{"a", "b"}, &Origin{Latitude: -7.5224, Longitude: 109.2944})
	if a == c {
		t.Fatalf("origin di grid berbeda tidak boleh berbagi kunci: %q", a)
	}
}

func TestCacheKeyHalfBoundaryMatchesBrowser(t *testing.T) {
	// Math.round(-7521.5) = -7521, while fmt("%.3f", -7.5215) says -7.522.
	got := cacheKey([]string{"a"}, &Origin{Latitude: -7.5215, Longitude: 109.2945})
	if want := "-7.521,109.295|a"; got != want {
		t.Fatalf("key = %q, want %q", got, want)
	}
}

func TestStraightFallback(t *testing.T) {
	coords := [][]float64{{109.0, -7.0}, {109.0, -7.001}}
	got := straight(coords)
	if got.Source != "straight" || !got.Fallback {
		t.Fatalf("source = %q, fallback = %v", got.Source, got.Fallback)
	}
	if got.DistanceM <= 0 || got.DurationS <= 0 {
		t.Fatalf("distance = %v, duration = %v", got.DistanceM, got.DurationS)
	}
	if got.Geometry.Coordinates[0][0] != 109.0 {
		t.Fatalf("geometry tidak [lng,lat]: %v", got.Geometry.Coordinates[0])
	}
}

func TestStraightFallbackSumsEveryLeg(t *testing.T) {
	coords := [][]float64{{109.0, -7.0}, {109.0, -7.01}, {109.01, -7.01}}
	got := straight(coords)
	first := haversine(-7.0, 109.0, -7.01, 109.0)
	second := haversine(-7.01, 109.0, -7.01, 109.01)
	want := first + second
	if math.Abs(got.DistanceM-want) > 1 {
		t.Fatalf("distance = %v, want %v", got.DistanceM, want)
	}
	if got.Geometry.Coordinates[1][0] != 109.01 {
		t.Fatalf("geometry harus tetap garis 2 titik: %v", got.Geometry.Coordinates)
	}
}

func TestHaversine(t *testing.T) {
	if got := haversine(0, 0, 0, 1); got < 111000 || got > 111500 {
		t.Fatalf("1 derajat longitude = %v m", got)
	}
}

func TestStopDistancesFromGeometry(t *testing.T) {
	route := models.Rute{
		Source: "ors",
		Geometry: models.LineString{Coordinates: [][]float64{
			{109.0, -7.0},
			{109.0, -7.001},
			{109.0, -7.002},
		}},
	}
	positions := []models.Position{
		{Identifier: "a", Latitude: -7.001, Longitude: 109.0},
		{Identifier: "b", Latitude: -7.002, Longitude: 109.0},
	}
	got := stopDistances(route, positions, nil)
	if len(got) != 2 {
		t.Fatalf("stop distances = %v", got)
	}
	if got[0] <= 0 || got[1] <= got[0] {
		t.Fatalf("stop distances must increase: %v", got)
	}
}

func TestStopDistancesStraightIncludesOriginLeg(t *testing.T) {
	route := models.Rute{Source: "straight"}
	positions := []models.Position{
		{Identifier: "a", Latitude: -7.001, Longitude: 109.0},
		{Identifier: "b", Latitude: -7.002, Longitude: 109.0},
	}
	origin := &Origin{Latitude: -7.0, Longitude: 109.0}
	got := stopDistances(route, positions, origin)
	if len(got) != 2 {
		t.Fatalf("stop distances = %v", got)
	}
	if got[0] <= 0 || got[1] <= got[0] {
		t.Fatalf("stop distances must increase from origin: %v", got)
	}
}

func TestStopDistancesStraightWithoutOriginStartsAtZero(t *testing.T) {
	route := models.Rute{Source: "straight"}
	positions := []models.Position{
		{Identifier: "a", Latitude: -7.0, Longitude: 109.0},
		{Identifier: "b", Latitude: -7.001, Longitude: 109.0},
	}
	got := stopDistances(route, positions, nil)
	if len(got) != 2 || got[0] != 0 || got[1] <= 0 {
		t.Fatalf("stop distances = %v", got)
	}
}
