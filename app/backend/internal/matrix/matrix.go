// Package matrix returns walking distance and duration from a visitor's
// position to every POI, plus the pairwise POI-to-POI matrix, using a single
// ORS matrix request.
package matrix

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
	"github.com/xos/banyumas-kota-tua/internal/route"
	"github.com/xos/banyumas-kota-tua/internal/singleflight"
)

const cacheTTL = 24 * time.Hour

const matrixCacheMaxEntries = 1024

// orsMatrixURL is a variable so tests can point it at an httptest server.
var orsMatrixURL = "https://api.heigit.org/openrouteservice/v2/matrix/foot-walking"

// Entry is one POI's walking metrics from the visitor position.
type Entry struct {
	Identifier string  `json:"identifier"`
	DistanceM  float64 `json:"distance_m"`
	DurationS  float64 `json:"duration_s"`
}

// Matrix is the pairwise walking matrix between POIs. Row is the source,
// column the destination; the origin is not included because its row is
// already represented by Result.POIs.
type Matrix struct {
	Identifiers []string    `json:"identifiers"`
	DistancesM  [][]float64 `json:"distance_m"`
	DurationsS  [][]float64 `json:"duration_s"`
}

// Result is the compact origin row plus the pairwise POI matrix.
type Result struct {
	POIs   []Entry `json:"pois"`
	Matrix Matrix  `json:"matrix"`
	Source string  `json:"source"`
}

type cached struct {
	result  Result
	expires time.Time
}

var (
	mu    sync.Mutex
	cache = map[string]cached{}
	load  singleflight.Group[Result]
)

// Build resolves all POIs and asks ORS for the full origin-to-POI plus
// POI-to-POI matrix. On any ORS failure it falls back to straight-line
// distances so the UI always has data.
func Build(ctx context.Context, db *sql.DB, origin *route.Origin) (Result, error) {
	pois, err := repositories.ListPOI(ctx, db, 0, "")
	if err != nil {
		return Result{}, err
	}
	if len(pois) == 0 {
		return Result{
			POIs:   []Entry{},
			Matrix: Matrix{Identifiers: []string{}, DistancesM: [][]float64{}, DurationsS: [][]float64{}},
			Source: "ors",
		}, nil
	}

	ids := make([]string, len(pois))
	for i, poi := range pois {
		ids[i] = poi.Identifier
	}
	key := cacheKey(origin, ids)

	mu.Lock()
	if hit, ok := cache[key]; ok && time.Now().Before(hit.expires) {
		mu.Unlock()
		return hit.result, nil
	}
	mu.Unlock()

	// Collapse concurrent cache misses for the same grid into one ORS call.
	return load.Do(ctx, key, func() (Result, error) {
		mu.Lock()
		if hit, ok := cache[key]; ok && time.Now().Before(hit.expires) {
			mu.Unlock()
			return hit.result, nil
		}
		mu.Unlock()

		result, err := fromORS(ctx, origin, pois)
		if err != nil {
			// Do not cache the fallback: the next request should retry ORS.
			return fallback(origin, pois), nil
		}
		return storeMatrix(key, result), nil
	})
}

// storeMatrix caches a successful ORS matrix and keeps the map bounded.
func storeMatrix(key string, result Result) Result {
	mu.Lock()
	pruneMatrixCacheLocked(time.Now())
	cache[key] = cached{result: result, expires: time.Now().Add(cacheTTL)}
	mu.Unlock()
	return result
}

// pruneMatrixCacheLocked keeps the map bounded. ponytail: arbitrary eviction on
// overflow; swap for LRU if hot-entry drops show up in metrics.
func pruneMatrixCacheLocked(now time.Time) {
	if len(cache) < matrixCacheMaxEntries {
		return
	}
	for key, entry := range cache {
		if now.After(entry.expires) {
			delete(cache, key)
		}
	}
	for len(cache) >= matrixCacheMaxEntries {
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

// cacheKey snaps the origin to ~100 m (3 decimals), matching the frontend.
func cacheKey(origin *route.Origin, ids []string) string {
	return fmt.Sprintf("%.3f,%.3f|%s", snap(origin.Latitude), snap(origin.Longitude), strings.Join(ids, ","))
}

func fromORS(ctx context.Context, origin *route.Origin, pois []models.POI) (Result, error) {
	apiKey := os.Getenv("ORS_API_KEY")
	if apiKey == "" {
		return Result{}, fmt.Errorf("ORS_API_KEY belum diset")
	}

	locations := make([][]float64, 0, len(pois)+1)
	locations = append(locations, []float64{origin.Longitude, origin.Latitude})
	indexes := make([]int, len(pois)+1)
	for i, poi := range pois {
		locations = append(locations, []float64{poi.Longitude, poi.Latitude})
		indexes[i+1] = i + 1
	}

	body, err := json.Marshal(map[string]any{
		"locations":    locations,
		"sources":      indexes,
		"destinations": indexes,
		"metrics":      []string{"distance", "duration"},
		"units":        "m",
	})
	if err != nil {
		return Result{}, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, orsMatrixURL, bytes.NewReader(body))
	if err != nil {
		return Result{}, err
	}
	req.Header.Set("Authorization", apiKey)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 8 * time.Second}
	res, err := client.Do(req)
	if err != nil {
		return Result{}, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return Result{}, fmt.Errorf("ORS matrix status %d", res.StatusCode)
	}

	var parsed struct {
		Distances [][]*float64 `json:"distances"`
		Durations [][]*float64 `json:"durations"`
	}
	if err := json.NewDecoder(res.Body).Decode(&parsed); err != nil {
		return Result{}, err
	}

	size := len(pois)
	ids := make([]string, size)
	out := make([]Entry, size)
	distances := make([][]float64, size)
	durations := make([][]float64, size)
	for i, poi := range pois {
		ids[i] = poi.Identifier
		distance, err := matrixValue(parsed.Distances, 0, i+1)
		if err != nil {
			return Result{}, err
		}
		duration, err := matrixValue(parsed.Durations, 0, i+1)
		if err != nil {
			return Result{}, err
		}
		out[i] = Entry{Identifier: poi.Identifier, DistanceM: distance, DurationS: duration}

		distances[i] = make([]float64, size)
		durations[i] = make([]float64, size)
		for j := range pois {
			distances[i][j], err = matrixValue(parsed.Distances, i+1, j+1)
			if err != nil {
				return Result{}, err
			}
			durations[i][j], err = matrixValue(parsed.Durations, i+1, j+1)
			if err != nil {
				return Result{}, err
			}
		}
	}
	return Result{
		POIs: out,
		Matrix: Matrix{
			Identifiers: ids,
			DistancesM:  distances,
			DurationsS:  durations,
		},
		Source: "ors",
	}, nil
}

func matrixValue(rows [][]*float64, row, col int) (float64, error) {
	if row >= len(rows) || col >= len(rows[row]) {
		return 0, fmt.Errorf("matriks ORS tidak lengkap")
	}
	value := rows[row][col]
	if value == nil || math.IsNaN(*value) || math.IsInf(*value, 0) || *value < 0 {
		return 0, fmt.Errorf("matriks ORS tidak lengkap")
	}
	return *value, nil
}

func fallback(origin *route.Origin, pois []models.POI) Result {
	out := make([]Entry, len(pois))
	ids := make([]string, len(pois))
	distances := make([][]float64, len(pois))
	durations := make([][]float64, len(pois))
	for i, poi := range pois {
		ids[i] = poi.Identifier
		distance := route.Haversine(origin.Latitude, origin.Longitude, poi.Latitude, poi.Longitude)
		out[i] = Entry{
			Identifier: poi.Identifier,
			DistanceM:  distance,
			DurationS:  distance / route.WalkingSpeed,
		}

		distances[i] = make([]float64, len(pois))
		durations[i] = make([]float64, len(pois))
		for j, other := range pois {
			leg := route.Haversine(poi.Latitude, poi.Longitude, other.Latitude, other.Longitude)
			distances[i][j] = leg
			durations[i][j] = leg / route.WalkingSpeed
		}
	}
	return Result{
		POIs: out,
		Matrix: Matrix{
			Identifiers: ids,
			DistancesM:  distances,
			DurationsS:  durations,
		},
		Source: "straight",
	}
}
