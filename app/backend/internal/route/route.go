package route

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/xos/banyumas-kota-tua/internal/models"
	"github.com/xos/banyumas-kota-tua/internal/repositories"
	"github.com/xos/banyumas-kota-tua/internal/singleflight"
)

const orsURL = "https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson"
const defaultOSRM = "https://router.project-osrm.org"
const WalkingSpeed = 1.25 // meters per second (~4.5 km/h)

const routeCacheMaxEntries = 1024

type cached struct {
	route   models.Rute
	expires time.Time
}

var (
	mu    sync.Mutex
	cache = map[string]cached{}
	load  singleflight.Group[models.Rute]
)

// Origin is an optional starting point (the visitor's position) placed
// before the POI coordinates.
type Origin struct {
	Latitude  float64
	Longitude float64
}

// Build resolves POI coordinates and returns a walking route with fallbacks.
func Build(ctx context.Context, db *sql.DB, identifiers []string, origin *Origin) (models.Rute, error) {
	key := cacheKey(identifiers, origin)
	mu.Lock()
	if hit, ok := cache[key]; ok && time.Now().Before(hit.expires) {
		mu.Unlock()
		return hit.route, nil
	}
	mu.Unlock()

	// Collapse concurrent cache misses for the same key into one ORS call.
	return load.Do(ctx, key, func() (models.Rute, error) {
		mu.Lock()
		if hit, ok := cache[key]; ok && time.Now().Before(hit.expires) {
			mu.Unlock()
			return hit.route, nil
		}
		mu.Unlock()

		positions, err := repositories.Positions(ctx, db, identifiers)
		if err != nil {
			return models.Rute{}, err
		}
		minPoints := 2
		if origin != nil {
			minPoints = 1
		}
		if len(positions) < minPoints {
			return models.Rute{}, fmt.Errorf("minimal dua titik diperlukan")
		}

		coords := make([][]float64, 0, len(positions)+1)
		if origin != nil {
			coords = append(coords, []float64{origin.Longitude, origin.Latitude})
		}
		for _, p := range positions {
			coords = append(coords, []float64{p.Longitude, p.Latitude})
		}

		route, err := fromORS(ctx, coords)
		if err != nil {
			route, err = fromOSRM(ctx, coords)
		}
		if err != nil {
			route = straight(coords)
		}
		route.StopDistancesM = stopDistances(route, positions, origin)
		return storeRoute(key, route), nil
	})
}

// storeRoute caches only ORS results. OSRM and straight fallbacks are retried
// on the next request so one upstream outage does not last 24 hours.
func storeRoute(key string, route models.Rute) models.Rute {
	if route.Source != "ors" {
		return route
	}
	mu.Lock()
	pruneRouteCacheLocked(time.Now())
	cache[key] = cached{route: route, expires: time.Now().Add(24 * time.Hour)}
	mu.Unlock()
	return route
}

// pruneRouteCacheLocked keeps the map bounded. ponytail: arbitrary eviction on
// overflow; swap for LRU if hot-entry drops show up in metrics.
func pruneRouteCacheLocked(now time.Time) {
	if len(cache) < routeCacheMaxEntries {
		return
	}
	for key, entry := range cache {
		if now.After(entry.expires) {
			delete(cache, key)
		}
	}
	for len(cache) >= routeCacheMaxEntries {
		for key := range cache {
			delete(cache, key)
			break
		}
	}
}

// snap matches the browser's Math.round (half towards +∞); fmt's %.3f uses
// half-to-even, which would disagree at exact .0005 boundaries.
func snap(value float64) float64 {
	return math.Floor(value*1000+0.5) / 1000
}

// cacheKey snaps the origin to ~100 m (3 decimals) so GPS jitter keeps hitting
// the same cache entry. The frontend uses the same precision.
func cacheKey(identifiers []string, origin *Origin) string {
	key := strings.Join(identifiers, ",")
	if origin != nil {
		key = fmt.Sprintf("%.3f,%.3f|%s", snap(origin.Latitude), snap(origin.Longitude), key)
	}
	return key
}

func fromORS(ctx context.Context, coords [][]float64) (models.Rute, error) {
	apiKey := os.Getenv("ORS_API_KEY")
	if apiKey == "" {
		return models.Rute{}, fmt.Errorf("ORS_API_KEY belum diset")
	}

	body, _ := json.Marshal(map[string]any{"coordinates": coords})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, orsURL, bytes.NewReader(body))
	if err != nil {
		return models.Rute{}, err
	}
	req.Header.Set("Authorization", apiKey)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 8 * time.Second}
	res, err := client.Do(req)
	if err != nil {
		return models.Rute{}, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return models.Rute{}, fmt.Errorf("ORS status %d", res.StatusCode)
	}

	var parsed struct {
		Features []struct {
			Geometry struct {
				Coordinates [][]float64 `json:"coordinates"`
			} `json:"geometry"`
			Properties struct {
				Summary struct {
					Distance float64 `json:"distance"`
					Duration float64 `json:"duration"`
				} `json:"summary"`
			} `json:"properties"`
		} `json:"features"`
	}
	if err := json.NewDecoder(res.Body).Decode(&parsed); err != nil {
		return models.Rute{}, err
	}
	if len(parsed.Features) == 0 {
		return models.Rute{}, fmt.Errorf("ORS tidak mengembalikan rute")
	}

	f := parsed.Features[0]
	return models.Rute{
		Geometry:  models.LineString{Type: "LineString", Coordinates: f.Geometry.Coordinates},
		DistanceM: f.Properties.Summary.Distance,
		DurationS: f.Properties.Summary.Duration,
		Source:    "ors",
	}, nil
}

func fromOSRM(ctx context.Context, coords [][]float64) (models.Rute, error) {
	base := os.Getenv("OSRM_BASE_URL")
	if base == "" {
		base = defaultOSRM
	}
	parts := make([]string, 0, len(coords))
	for _, c := range coords {
		parts = append(parts, fmt.Sprintf("%f,%f", c[0], c[1]))
	}
	endpoint := base + "/route/v1/foot/" + strings.Join(parts, ";") + "?overview=full&geometries=geojson"

	client := &http.Client{Timeout: 5 * time.Second}
	res, err := client.Get(endpoint) // #nosec G107 -- base URL comes from env, used only as fallback
	if err != nil {
		return models.Rute{}, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return models.Rute{}, fmt.Errorf("OSRM status %d", res.StatusCode)
	}

	var parsed struct {
		Code   string `json:"code"`
		Routes []struct {
			Distance float64 `json:"distance"`
			Geometry struct {
				Coordinates [][]float64 `json:"coordinates"`
			} `json:"geometry"`
		} `json:"routes"`
	}
	if err := json.NewDecoder(res.Body).Decode(&parsed); err != nil {
		return models.Rute{}, err
	}
	if parsed.Code != "Ok" || len(parsed.Routes) == 0 {
		return models.Rute{}, fmt.Errorf("OSRM tidak mengembalikan rute")
	}

	r := parsed.Routes[0]
	// OSRM demo only serves the driving profile: keep geometry, recompute walking time.
	return models.Rute{
		Geometry:  models.LineString{Type: "LineString", Coordinates: r.Geometry.Coordinates},
		DistanceM: r.Distance,
		DurationS: r.Distance / WalkingSpeed,
		Source:    "osrm",
		Fallback:  true,
	}, nil
}

// stopDistances returns the cumulative distance from the route start to each
// stop. For routed geometry it snaps each stop to the closest vertex at or
// after the previous stop; for the straight fallback it sums the ordered legs.
func stopDistances(r models.Rute, positions []models.Position, origin *Origin) []float64 {
	if len(positions) == 0 {
		return nil
	}
	if r.Source == "straight" {
		points := make([]float64Pair, 0, len(positions)+1)
		if origin != nil {
			points = append(points, float64Pair{Lat: origin.Latitude, Lng: origin.Longitude})
		}
		for _, p := range positions {
			points = append(points, float64Pair{Lat: p.Latitude, Lng: p.Longitude})
		}
		out := make([]float64, len(positions))
		var total float64
		for i := 1; i < len(points); i++ {
			total += haversine(points[i-1].Lat, points[i-1].Lng, points[i].Lat, points[i].Lng)
			if origin != nil {
				out[i-1] = total
			} else if i < len(out) {
				out[i] = total
			}
		}
		return out
	}

	coords := r.Geometry.Coordinates
	if len(coords) < 2 {
		return nil
	}
	cumulative := make([]float64, len(coords))
	for i := 1; i < len(coords); i++ {
		cumulative[i] = cumulative[i-1] +
			haversine(coords[i-1][1], coords[i-1][0], coords[i][1], coords[i][0])
	}
	out := make([]float64, len(positions))
	search := 0
	for i, p := range positions {
		best := search
		bestDistance := haversine(p.Latitude, p.Longitude, coords[search][1], coords[search][0])
		for j := search; j < len(coords); j++ {
			distance := haversine(p.Latitude, p.Longitude, coords[j][1], coords[j][0])
			if distance < bestDistance {
				best = j
				bestDistance = distance
			}
		}
		out[i] = cumulative[best]
		search = best
	}
	return out
}

func straight(coords [][]float64) models.Rute {
	points := toLatLng(coords)
	var distance float64
	for i := 1; i < len(points); i++ {
		distance += haversine(points[i-1].Lat, points[i-1].Lng, points[i].Lat, points[i].Lng)
	}
	first := points[0]
	last := points[len(points)-1]
	return models.Rute{
		Geometry:  models.LineString{Type: "LineString", Coordinates: [][]float64{{first.Lng, first.Lat}, {last.Lng, last.Lat}}},
		DistanceM: distance,
		DurationS: distance / WalkingSpeed,
		Source:    "straight",
		Fallback:  true,
	}
}

type float64Pair struct{ Lat, Lng float64 }

func toLatLng(coords [][]float64) []float64Pair {
	out := make([]float64Pair, 0, len(coords))
	for _, c := range coords {
		if len(c) >= 2 {
			out = append(out, float64Pair{Lat: c[1], Lng: c[0]})
		}
	}
	return out
}

// Haversine returns the great-circle distance in meters between two points.
func Haversine(lat1, lng1, lat2, lng2 float64) float64 {
	return haversine(lat1, lng1, lat2, lng2)
}

func haversine(lat1, lng1, lat2, lng2 float64) float64 {
	const R = 6371000
	toRad := func(d float64) float64 { return d * math.Pi / 180 }
	dLat := toRad(lat2 - lat1)
	dLng := toRad(lng2 - lng1)
	a := math.Sin(dLat/2)*math.Sin(dLat/2) + math.Cos(toRad(lat1))*math.Cos(toRad(lat2))*math.Sin(dLng/2)*math.Sin(dLng/2)
	return R * 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}
