# Desain — Matrix N×N untuk Metadata Rute (CR-003)

Tanggal: 2026-12-04
Status: Disetujui (CR-003)
Terkait: `docs/specs/2026-12-03-walk-matrix-design.md`,
`docs/specs/2026-12-03-api-efficiency-design.md`,
`docs/specs/2026-12-04-audit-end-to-end.md`

## Masalah

Beranda memanggil satu `/rute` per kategori (4 request Directions) setiap kali
origin bergeser satu grid ~100 m. Dengan kuota ORS Standard 2.000
Directions/hari, satu perjalanan 1 km saja bisa memakai ~40 request. Matrix
hanya dipakai untuk metadata per situs, sehingga tidak bisa menghitung total
itinerary atau jarak kumulatif antar-POI.

Mengganti header kartu ke matrix origin→POI biasa akan membuat angka kartu dan
route bar berbeda: matrix tidak punya jarak POI→POI, dan jarak langsung bukan
jarak kumulatif sepanjang rute.

## Keputusan

1. **API-008 mengembalikan matrix POI→POI.** `pois` tetap berisi
   `origin → setiap POI`; `matrix` berisi jarak/waktu antar-POI (N×N).
2. **Satu sumber angka.** Home menghitung total dan jarak kumulatif dari
   `pois` + `matrix`; route bar di peta memakai matrix yang sama untuk
   `routeOrigin` snapshot. `/rute` hanya menyediakan geometry polyline.
3. **Home tidak memanggil `/rute`.** Directions hanya dipanggil saat pengguna
   benar-benar membuka rute.
4. **TTL matrix 24 jam.** Data jarak dari titik grid tetap ke POI bersifat
   statis; cache lebih lama aman dan membuat pengunjung di grid yang sama
   berbagi hasil.
5. **Tanpa freeze origin.** Origin tetap diperbarui tiap grid ~100 m seperti
   sekarang. Freeze ditunda sampai terbukti cache 24 jam belum cukup.
6. **Fallback tetap haversine.** Bila ORS gagal, seluruh matrix dihitung ulang
   dengan haversine 4,5 km/jam dan `source: "straight"`; frontend memakai `≈`.

## Kontrak API-008

```
GET /api/v1/rute/matrix?origin=lat,lng
```

```json
{
  "data": {
    "pois": [
      { "identifier": "sumur-mas", "distance_m": 812.4, "duration_s": 612.0 },
      { "identifier": "kota-lama-banyumas", "distance_m": 1180.0, "duration_s": 940.0 }
    ],
    "matrix": {
      "identifiers": ["sumur-mas", "kota-lama-banyumas"],
      "distance_m": [[0, 690.2], [690.2, 0]],
      "duration_s": [[0, 540.0], [540.0, 0]]
    },
    "source": "ors"
  },
  "meta": { "total": 2 }
}
```

- `pois[i]` = jarak/waktu `origin → POI i`.
- `matrix.distance_m[i][j]` = jarak `POI i → POI j`; baris = dari, kolom = ke.
- `matrix.identifiers` urut sama dengan `pois`.
- `source` = `ors` | `straight`.
- Envelope dan path tidak berubah; tetap 8 path / 9 operasi.

### Permintaan ke ORS

`POST /v2/matrix/foot-walking` dengan:

```json
{
  "locations": [[origin_lng, origin_lat], ["poi-a_lng", "poi-a_lat"], "..."],
  "sources": [0, 1, 2, "..."],
  "destinations": [0, 1, 2, "..."],
  "metrics": ["distance", "duration"],
  "units": "m"
}
```

Backend memotong baris/kolom origin: baris 0 menjadi `pois`, sel `1..N × 1..N`
menjadi `matrix`. Untuk 15 POI + origin = 16×16 = 256 pasangan, masih jauh di
bawah batas ORS 2.500 pasangan per request.

## Fallback

| Kondisi | Perilaku |
|---|---|
| Tanpa GPS / tanpa `origin` | Endpoint tidak dipanggil; card dan route bar menampilkan `- km` / `-` |
| ORS sukses | `source: "ors"`, tanpa `≈` |
| Tanpa key, timeout 8 s, non-200, parse error, dimensi tidak lengkap, atau ada sel `null` | Seluruh matrix dihitung ulang haversine + 4,5 km/jam, `source: "straight"`, `≈` |
| Matrix belum tersedia di frontend | Header/baris memakai `routeEstimate` kumulatif sementara dengan `≈` |

## Akurasi

- Matrix ORS memakai profil `foot-walking` yang sama dengan Directions; total
  itinerary = jumlah leg, bukan garis lurus. Perbedaan dengan Directions hanya
  pembulatan/snapping.
- TTL 24 jam tidak mengubah akurasi selama koordinat POI dan jaringan OSM tidak
  berubah. Swap konten yang mengubah koordinat perlu invalidasi cache/deploy.
- Origin tetap dibulatkan 3 desimal (~100 m grid). Ini approximation yang sudah
  ada sebelum CR-003; tidak diubah.
- Tanpa freeze, metadata tetap mengikuti posisi pengguna seperti sekarang.

## Kuota

Per kunjungan Beranda + perjalanan 1 km (10 grid origin), cache dingin:

| Skenario | Matrix | Directions |
|---|---:|---:|
| Sebelum CR-003 | 10 | 40 |
| Setelah CR-003 | 10 | 0–1 (hanya saat rute dibuka) |

TTL 24 jam membuat grid yang sama tidak dihitung ulang oleh pengunjung
berikutnya. Kuota matrix 500/hari tetap menjadi batas; monitoring header ORS dan
rate limit edge/IP tetap diperlukan. Freeze origin, cache bersama (Redis/edge),
atau ORS self-hosted adalah opsi lanjutan bila traffic tumbuh.

## Dampak kode

- Backend: `internal/matrix` menambah `Matrix`, request sources/destinations
  penuh, validasi N×N, fallback pairwise, TTL 24 jam.
- Frontend: `WalkMatrix` menambah `matrix`; helper `itineraryFromMatrix`;
  `routeEstimate` mengembalikan `stopDistancesM`; Home berhenti memanggil
  `/rute`; route bar Map memakai matrix untuk origin snapshot.
- Dokumentasi: OpenAPI, TTD, AGENTS, laporan audit, spec matrix lama.
- Tidak ada perubahan skema database, auth, endpoint, atau dependency.

## Deploy & invalidasi

- **Deploy backend lebih dulu**, lalu frontend. Frontend baru memakai `matrix`;
  dengan backend lama Home turun diam-diam ke estimasi garis lurus.
- Cache matrix berkunci identifier + grid origin, bukan koordinat POI. Setelah
  koreksi koordinat di database, restart/redeploy backend (atau tunggu TTL 24
  jam) agar angka lama tidak bertahan.

## Test

- Backend: parse matrix penuh, null pairwise, fallback pairwise, TTL.
- Frontend: helper itinerary (urut, dibalik, identifier hilang, 1 POI, kosong),
  Home tanpa `/rute`, route bar matrix menang atas Directions, fallback tetap.
