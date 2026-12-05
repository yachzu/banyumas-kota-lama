# Desain — Metadata Jarak/Waktu Per Situs (ORS Matrix)

Tanggal: 2026-12-03
Status: Disetujui (CR-002)
Terkait: `docs/specs/2026-12-02-map-states-design.md`

> **Revisi 2026-12-04 (CR-003):** response API-008 diperluas dengan `matrix`
> POI→POI. Header kartu kategori dan route bar kini memakai matrix yang sama;
> Home tidak lagi memanggil `/rute`. TTL matrix menjadi 24 jam. Lihat
> `docs/specs/2026-12-04-matrix-nxn-design.md`.

## Masalah

Card Beranda, kartu Spot, dan drawer peta menampilkan jarak/waktu garis lurus
4,5 km/jam, sedangkan route bar menampilkan geometri ORS (`distance_m` dan
`duration_s` asli). Situs yang sama bisa berubah angka saat berpindah dari card
ke drawer ke route bar, dan header kategori bisa lebih kecil dari baris
pertamanya karena estimasi lama tidak memasukkan kaki `user → POI pertama`.

## Keputusan

1. Metadata per situs diambil dari **satu request ORS Matrix** untuk semua POI,
   bukan satu request per card (N+1) dan bukan satu rute berurutan (yang membuat
   situs kedua ke atas terhitung melewati situs sebelumnya).
2. Header kartu kategori memakai **`GET /api/v1/rute` yang sama dengan peta**
   (identifier + origin identik), sehingga total header = total route bar saat
   rute dimulai. Link "Mulai rute" membawa `&origin=lat,lng`; `MapPage` memakai
   origin itu sebagai snapshot rute.
3. Meta route bar menampilkan **total tetap** (`distance_m`/`duration_s`).
   Daftar situs menampilkan **sisa jarak per situs** dari posisi pengguna
   sekarang mengikuti polyline. `GET /api/v1/rute` mengirim
   `stop_distances_m` (jarak kumulatif dari awal rute ke tiap POI, dihitung dari
   geometri yang sama) agar header kartu kategori, baris kategori, dan route bar
   memakai satu sumber angka.
4. `≈` hanya dipakai saat data berasal dari fallback (matrix `source: "straight"`
   atau rute `fallback: true`). Data ORS tidak memakai `≈`.

## Kontrak API-008

```
GET /api/v1/rute/matrix?origin=lat,lng
```

```json
{
  "data": {
    "pois": [
      { "identifier": "sumur-mas", "distance_m": 812.4, "duration_s": 612.0 }
    ],
    "source": "ors"
  },
  "meta": { "total": 12 }
}
```

- `origin` wajib, tervalidasi (`parseOrigin`), format `lat,lng`.
- Backend memanggil `POST https://api.heigit.org/openrouteservice/v2/matrix/foot-walking`
  dengan `locations = [origin, ...POI]`, `sources`/`destinations` semua indeks,
  `metrics = ["distance","duration"]`, `units = "m"`; baris/kolom origin dipotong
  menjadi `pois`, sisanya menjadi `matrix` POI→POI (CR-003).
- `source` = `ors` | `straight`.
- Cache: origin dibulatkan 3 desimal + daftar identifier, TTL 24 jam, hanya untuk
  hasil ORS. Fallback tidak di-cache agar ORS dicoba lagi. Blok request lama
  (`sources = [0]`, `destinations = [1..N]`, 4 desimal, TTL 1 jam) sudah
  digantikan CR-003.

## Fallback

| Kondisi | Perilaku |
|---|---|
| Tanpa GPS / tanpa `origin` | Endpoint tidak dipanggil; card/drawer menampilkan `- km` / `-` |
| ORS sukses | `source: "ors"`, tanpa `≈` |
| Tanpa `ORS_API_KEY`, timeout 8 s, non-200, parse error, atau ada sel `null` | Seluruh matriks dihitung ulang haversine + 4,5 km/jam, `source: "straight"`, response 200, frontend `≈` |

## Kuota & biaya

Kuota Standard ORS: Directions 2.000/hari, Matrix 500/hari (matrix dihitung per
request, bukan per sel). Satu kunjungan Beranda dengan GPS memakai 1 request
matrix + 4 request directions (satu per kartu kategori) = 5 request; cache
membuat pengunjung berdekatan berbagi hasil. Batas aman sekitar 500 kunjungan
dingin/hari. Jika traffic tumbuh, UNSOED dapat mengajukan paket Collaborative
(gratis untuk institusi) atau menjalankan ORS sendiri.

## Dampak kode

- Backend: `internal/matrix`, handler `GetWalkMatrix`, route
  `GET /api/v1/rute/matrix`, export `route.Haversine`.
- Frontend: `useWalkMatrix`, tipe `WalkMatrix`, `remainingDistancesToStops`,
  `WALKING_MPS`/`walkMinutes`; HomePage/SpotPage/PoiDetailPage/MapPage/MapDrawer/
  RouteBar memakai matriks; `routeEstimate` memasukkan kaki origin.
- Test: parsing ORS + fallback + validasi handler; RouteBar total/sisa/`≈`;
  HomePage ORS vs fallback; MapPage drawer & total bar statis; util routeProgress.

## Yang tidak berubah

Skema database, jumlah tabel, autentikasi, dan sifat read-only backend. Tidak ada
dependency baru.
