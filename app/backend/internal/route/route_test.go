package route

import "testing"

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
