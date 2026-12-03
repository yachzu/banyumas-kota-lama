package route

import (
	"testing"

	"github.com/xos/banyumas-kota-tua/internal/models"
)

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
