package models

// Kategori is a POI grouping.
type Kategori struct {
	ID   int    `json:"id"`
	Nama string `json:"nama"`
}

// POI is a heritage site shown on the map.
type POI struct {
	ID         string   `json:"id"`
	Identifier string   `json:"identifier"`
	Nama       string   `json:"nama"`
	Kategori   Kategori `json:"kategori"`
	Latitude   float64  `json:"latitude"`
	Longitude  float64  `json:"longitude"`
	GaleriURLs []string `json:"galeri_urls"`
	Metadata   any      `json:"metadata"`
	LikeCount  int      `json:"like_count"`
	LikedByMe  bool     `json:"liked_by_me"`
}

// LikeResult is the state returned after a like or unlike.
type LikeResult struct {
	Liked     bool `json:"liked"`
	LikeCount int  `json:"like_count"`
}

// Narasi is one language version of a POI narration.
type Narasi struct {
	POIIdentifier string `json:"poi_identifier"`
	Bahasa        string `json:"bahasa"`
	TeksNarasi    string `json:"teks_narasi"`
	AudioURL      string `json:"audio_url"`
}

// Position is a coordinate pair used for routing.
type Position struct {
	Identifier string
	Latitude   float64
	Longitude  float64
}

// LineString follows the GeoJSON shape.
type LineString struct {
	Type        string      `json:"type"`
	Coordinates [][]float64 `json:"coordinates"`
}

// Rute is the geometry and summary returned by /api/v1/rute.
type Rute struct {
	Geometry       LineString `json:"geometry"`
	DistanceM      float64    `json:"distance_m"`
	DurationS      float64    `json:"duration_s"`
	StopDistancesM []float64  `json:"stop_distances_m,omitempty"`
	Source         string     `json:"source"`
	Fallback       bool       `json:"fallback"`
}
