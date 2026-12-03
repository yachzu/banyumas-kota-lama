// Package matrix returns walking distance and duration from a visitor's
// position to every POI using a single ORS matrix request.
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
)

const cacheTTL = time.Hour

// orsMatrixURL is a variable so tests can point it at an httptest server.
var orsMatrixURL = "https://api.heigit.org/openrouteservice/v2/matrix/foot-walking"

// Entry is one POI's walking metrics from the visitor position.
type Entry struct {
	Identifier string  `json:"identifier"`
	DistanceM  float64 `json:"distance_m"`
	DurationS  float64 `json:"duration_s"`
}

// Result is the compact one-row matrix returned to the frontend.
type Result struct {
	POIs   []Entry `json:"pois"`
	Source string  `json:"source"`
}

type cached struct {
	result  Result
	expires time.Time
}

var (
	mu    sync.Mutex
	cache = map[string]cached{}
)

// Build resolves all POIs and asks ORS for one origin-to-N matrix. On any ORS
// failure it falls back to straight-line distances so the UI always has data.
func Build(ctx context.Context, db *sql.DB, origin *route.Origin) (Result, error) {
	pois, err := repositories.ListPOI(ctx, db, 0, "")
	if err != nil {
		return Result{}, err
	}
	if len(pois) == 0 {
		return Result{POIs: []Entry{}, Source: "ors"}, nil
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

	result, err := fromORS(ctx, origin, pois)
	if err != nil {
		// Do not cache the fallback: the next request should retry ORS.
		return fallback(origin, pois), nil
	}

	mu.Lock()
	cache[key] = cached{result: result, expires: time.Now().Add(cacheTTL)}
	mu.Unlock()
	return result, nil
}

// cacheKey snaps the origin to ~100 m (3 decimals), matching the frontend.
func cacheKey(origin *route.Origin, ids []string) string {
	return fmt.Sprintf("%.3f,%.3f|%s", origin.Latitude, origin.Longitude, strings.Join(ids, ","))
}

func fromORS(ctx context.Context, origin *route.Origin, pois []models.POI) (Result, error) {
	apiKey := os.Getenv("ORS_API_KEY")
	if apiKey == "" {
		return Result{}, fmt.Errorf("ORS_API_KEY belum diset")
	}

	locations := make([][]float64, 0, len(pois)+1)
	locations = append(locations, []float64{origin.Longitude, origin.Latitude})
	destinations := make([]int, 0, len(pois))
	for i, poi := range pois {
		locations = append(locations, []float64{poi.Longitude, poi.Latitude})
		destinations = append(destinations, i+1)
	}

	body, err := json.Marshal(map[string]any{
		"locations":    locations,
		"sources":      []int{0},
		"destinations": destinations,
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
	if len(parsed.Distances) == 0 || len(parsed.Distances[0]) < len(pois) ||
		len(parsed.Durations) == 0 || len(parsed.Durations[0]) < len(pois) {
		return Result{}, fmt.Errorf("matriks ORS tidak lengkap")
	}

	out := make([]Entry, len(pois))
	for i, poi := range pois {
		distance := parsed.Distances[0][i]
		duration := parsed.Durations[0][i]
		if distance == nil || duration == nil ||
			math.IsNaN(*distance) || math.IsNaN(*duration) ||
			*distance < 0 || *duration < 0 {
			return Result{}, fmt.Errorf("matriks ORS tidak lengkap")
		}
		out[i] = Entry{Identifier: poi.Identifier, DistanceM: *distance, DurationS: *duration}
	}
	return Result{POIs: out, Source: "ors"}, nil
}

func fallback(origin *route.Origin, pois []models.POI) Result {
	out := make([]Entry, len(pois))
	for i, poi := range pois {
		distance := route.Haversine(origin.Latitude, origin.Longitude, poi.Latitude, poi.Longitude)
		out[i] = Entry{
			Identifier: poi.Identifier,
			DistanceM:  distance,
			DurationS:  distance / route.WalkingSpeed,
		}
	}
	return Result{POIs: out, Source: "straight"}
}
