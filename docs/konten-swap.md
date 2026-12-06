# Prosedur Swap Konten UNSOED (Seed → Final)

> Berlaku saat konten final (narasi tervalidasi, audio narator asli, foto asli)
> diserahkan UNSOED menggantikan seed awal (PRD CONTENT-001..003). Tanpa
> perubahan kode — hanya file aset + migration.

## 1. Kontrak path aset (JANGAN diubah)

| Aset | Path | Sumber DB |
|---|---|---|
| Audio guide | `/assets/audio/<identifier>/<kode>-<identifier>.mp3` atau `.m4a` | `narasi.audio_url` |
| Galeri | `/assets/poi/<identifier>/<varian>/<nomor>-<identifier>.webp` | `poi.galeri_urls` (basename) |

Varian gambar (semua WebP, dibuat oleh `npm run images`):

| Varian | Folder | Ukuran | Dipakai di |
|---|---|---|---|
| grid | `thumbnails/` | 480×480 | tab Galeri Detail Situs |
| kartu kecil | `cover/` | 400×400 | kartu Situs Terdekat (Home) & list Spot |
| kartu lebar + hero | `carousel-image/` | 1200×900 | rail Rekomendasi, Spot Populer, drawer Peta, hero Detail |
| zoom | (root folder situs) | sisi panjang 1600 | overlay zoom |

Nomor 1 = cover, 2..N = isi carousel lalu sisanya. `poi.galeri_urls` menyimpan
basename (`1-kota-lama-banyumas`), bukan URL — `utils/poiImage.ts` menyusun path
keempat varian dari identifier + basename.

File ditempatkan di `app/frontend/public/assets/` — deploy bersama frontend (K-STACK-006).
Saat ini `public/assets/audio/` berisi 48 file TTS sementara (12 per bahasa:
mp3 untuk `id`/`en` sebagian + m4a untuk `cn`/`jp` sebagian). Satu file asli UNSOED
yang ditolak tetap disimpan sebagai `...original.mp3` dan tidak dipakai runtime:
`museum-wayang-sendang-mas/cn-museum-wayang-sendang-mas.original.mp3`.

`public/assets/poi/` sudah berisi 206 file WebP (±28 MB) untuk 12 POI, hasil
`app/frontend/scripts/generate-images.mjs` dari crop mentah di luar repo. Foto
final UNSOED tinggal menggantikan crop sumber lalu pipeline dijalankan ulang.

## 2. Swap audio final

1. Terima file audio UNSOED (MP3/WAV — konversi ke MP3 bila perlu).
2. Timpa file di `public/assets/audio/<identifier>/<kode>-<identifier>.mp3` (atau `.m4a`,
   mengikuti ekstensi yang terdaftar di `narasi.audio_url`) — **atau** gunakan
   penamaan baru (mis. `final/`) — bila path berubah, lanjut ke langkah migrasi.
3. Bila isi teks narasi berubah (bukan hanya audio): buat migration `000X_final_narration.sql`
   dengan `UPDATE narasi SET teks_narasi = ... WHERE poi_id = (SELECT id FROM poi WHERE identifier = '...') AND bahasa = '...'`.

## 3. Swap galeri final

Crop mentah tetap di luar repo (folder `<identifier>/` dengan `thumbnails/`,
`cover/`, `carousel-image/`, dan foto asli di root; file `<nomor>-<identifier>.webp`
sudah jadi konvensi). Untuk mengganti foto:

1. Taruh crop baru di folder sumber, pakai nama `<nomor>-<identifier>.<ekstensi>`
   di keempat lokasi (nomor sama = foto yang sama; 1 selalu cover).
2. Jalankan dari `app/frontend`:
   ```sh
   npm run images -- --src <folder-sumber> [--force]
   ```
   Skrip menghasilkan empat varian WebP, melewati file yang sudah lebih baru,
   dan berhenti kalau ada nama yang tidak punya pasangan.
3. Bila jumlah foto berubah, buat migration `000X_final_gallery.sql`:
   ```sql
   -- +goose Up
   UPDATE poi SET galeri_urls = ARRAY['1-<identifier>', '2-<identifier>', ...];
   -- +goose Down
   UPDATE poi SET galeri_urls = '{}';
   ```
4. Jalankan dari `app/backend`: `go run ./cmd/migrate up`
   (lokal: profil `ACTIVE_DB` di `.env`; produksi: via deploy step — migrasi TIDAK dijalankan saat startup).

Jangan menaruh PNG/JPEG mentah di `public/assets/poi/`: precache PWA memuat pola
`png`, dan `src/test/imageBudget.test.ts` akan gagal bila ada file di luar budget.

## 4. Kategori dan nama situs

Nama kategori (`kategori.nama`) dan nama situs (`poi.nama`) tersimpan dalam Bahasa
Indonesia; terjemahannya ada di frontend:

- kategori → `i18n/<kode>.json` → `kategori.<slug>` (slug dari nama Indonesia),
- situs → `i18n/<kode>.json` → `poi.<identifier>`.

Keduanya dipakai lewat `utils/kategori.ts` dan `utils/siteName.ts`, dengan fallback ke
nilai dari database bila key belum ada. Menambah atau mengganti isi berarti:

1. Ubah/tambah baris di tabel `kategori` atau `poi` (migration).
2. Tambah key yang sesuai di keempat file i18n lalu deploy frontend. Tanpa key, UI
   memakai nama Indonesia apa adanya.

## 5. QA checklist pasca-swap

- [ ] Semua `narasi.audio_url` menunjuk file yang ada (curl 200 dari domain frontend)
- [ ] Semua path gambar varian (`thumbnails/`, `cover/`, `carousel-image/`, root) ada (curl 200)
- [ ] `npm run images` dijalankan ulang dan `npm test` (test budget gambar) hijau
- [ ] Durasi/narasi audio cocok dengan teks per bahasa (validasi UNSOED, CONTENT-003)
- [ ] Detail POI per bahasa (id/en/cn/jp) memutar audio yang benar
- [ ] Ukuran total aset masuk akal untuk static deploy (audio OGG/MP3 96–128 kbps cukup)
