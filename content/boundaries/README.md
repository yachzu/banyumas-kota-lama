# Batas wilayah geofence

Satu file GeoJSON dipakai aplikasi:

| File | Fungsi |
|---|---|
| `site-boundaries.geojson` | satu-satunya geofence → `visited` + toast "Anda memasuki …" |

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
| `building` | jejak bangunan di-buffer 10 m → `visited` |
| `area` | polygon area → `visited` |

Jejak bangunan asli tetap tersimpan di `properties.footprint` pada tiap feature
`building` sebagai referensi visual; yang dipakai geofence adalah geometry utama
(yang sudah di-buffer).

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
- Semua POI `building` memakai `visit_buffer_m: 10`.
- Kota Lama Banyumas: polygon bingkai jalan (utara Jl. Gadean, selatan Jl.
  Karangsawah, barat Jl. Kuli, timur Jl. Gatot Subroto).
- Kawasan Mruyung: koridor `+` Jl. Pungkuran + Jl. Mruyung.

## Mengisi dengan QGIS

1. Buka QGIS (`nix-shell -p qgis --run 'qgis'`).
2. Tambah layer `site-boundaries.geojson` dan basemap OSM
   (XYZ: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`).
3. Untuk mengubah jejak bangunan: edit vertex pada properti `footprint`, lalu
   buffer 10 m di CRS **EPSG:32749 (UTM 49S)** dan ekspor balik ke EPSG:4326.
4. Jangan buffer saat CRS masih EPSG:4326 — satuannya derajat, bukan meter.

## Format

Tiap feature wajib memiliki `properties.identifier` yang sama dengan slug POI di
`content/<identifier>/`, serta `kind` (`building` / `area`). Koordinat berupa
`[longitude, latitude]`.
