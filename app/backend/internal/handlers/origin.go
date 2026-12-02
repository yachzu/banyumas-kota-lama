package handlers

import (
	"errors"
	"math"
	"strconv"
	"strings"

	"github.com/xos/banyumas-kota-tua/internal/route"
)

// parseOrigin reads the optional `origin=lat,lng` query value. It returns
// (nil, nil) when the parameter is absent.
func parseOrigin(raw string) (*route.Origin, error) {
	if strings.TrimSpace(raw) == "" {
		return nil, nil
	}
	parts := strings.Split(raw, ",")
	if len(parts) != 2 {
		return nil, errors.New("origin harus lat,lng")
	}
	lat, err := strconv.ParseFloat(strings.TrimSpace(parts[0]), 64)
	if err != nil {
		return nil, err
	}
	lng, err := strconv.ParseFloat(strings.TrimSpace(parts[1]), 64)
	if err != nil {
		return nil, err
	}
	if math.IsNaN(lat) || math.IsNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 {
		return nil, errors.New("origin di luar rentang")
	}
	return &route.Origin{Latitude: lat, Longitude: lng}, nil
}
