# Batas wilayah geofence

Satu file GeoJSON dipakai aplikasi:

| File | Fungsi |
|---|---|
| `site-boundaries.geojson` | satu-satunya geofence → `visited` + toast "Anda memasuki …" (final sementara) |

Indikator "dekat" tidak memakai polygon tersendiri. Beranda sudah punya daftar
terdekat dan Peta punya marker + pencarian; kalau tetap ingin notifikasi dekat,
hitung jarak dari koordinat di `content/coordinates.json` (misal <100 m).

## Perbedaan visited dan masuk

GPS tidak bisa membuktikan seseorang benar-benar **masuk ke dalam gedung**.
Karena itu:

- `visited` = berada di dalam batas situs → berarti "sudah sampai di situs",
  bukan "masuk ke gedung".
- `checked_in` / "memasuki" = scan QR fisik di situs (atau konfirmasi eksplisit
  di aplikasi). Status ini disimpan terpisah.

## Sistematika

| `kind` | Batas situs |
|---|---|
| `building` | polygon batas situs → `visited` |
| `area` | polygon area → `visited` |

Status final sementara: geometry tiap feature adalah batas yang dipakai geofence.
Properti `footprint` dan `visit_buffer_m` masih tersimpan sebagai catatan riwayat,
tetapi **tidak dipakai runtime** — perubahan batas cukup mengedit geometry.

## Aturan prioritas (area bertingkat)

Ada dua area: **Kota Lama Banyumas** (`area_level: 1`, kawasan induk) dan
**Kawasan Mruyung dan Pecinan** (`area_level: 2`, sub-area). Aturannya:

1. Di dalam zona bangunan → yang tercatat `visited` adalah **POI bangunan**
   (paling spesifik).
2. Di dalam sub-area (`area_level: 2`) tapi di luar zona bangunan → **Kawasan
   Mruyung**.
3. Di dalam area induk (`area_level: 1`) tapi di luar keduanya → **Kota Lama
   Banyumas**.
4. Toast "Anda memasuki …" muncul sekali per POI per sesi (debounce).

Syarat runtime: `coords.accuracy <= 12 m` dan diam ~2 detik sebelum menandai
`visited`. Kalau akurasi jelek, minta scan QR.

## Status data

- Jejak bangunan asli OSM: Museum Wayang (`way 850964959`), Bale Adipati Mrapat
  (`way 850964958`), Masjid Agung Nur Sulaiman (`way 358459954`).
- POI lain memakai placeholder kotak kecil di koordinat Google Maps yang sudah
  dikoreksi di `content/coordinates.json`.
- Kota Lama Banyumas: polygon bingkai jalan (utara Jl. Gadean, selatan Jl.
  Karangsawah, barat Jl. Kuli, timur Jl. Gatot Subroto).
- Kawasan Mruyung: koridor `+` Jl. Pungkuran + Jl. Mruyung.

## Mengubah di QGIS (jika diperlukan nanti)

1. Buka QGIS (`nix-shell -p qgis --run 'qgis'`).
2. Tambah layer `site-boundaries.geojson` dan basemap OSM
   (XYZ: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`).
3. Toggle Editing → Edit → Vertex Tool, geser vertex, lalu **Save Layer Edits**.
4. Salin file ke `app/frontend/public/assets/boundaries/site-boundaries.geojson`.

## Format

Tiap feature wajib memiliki `properties.identifier` yang sama dengan slug POI di
`content/<identifier>/`, serta `kind` (`building` / `area`). Koordinat berupa
`[longitude, latitude]`.
