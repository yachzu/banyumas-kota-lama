# Prosedur Swap Konten UNSOED (Seed → Final)

> Berlaku saat konten final (narasi tervalidasi, audio narator asli, foto asli)
> diserahkan UNSOED menggantikan seed awal (PRD CONTENT-001..003). Tanpa
> perubahan kode — hanya file aset + migration.

## 1. Kontrak path aset (JANGAN diubah)

| Aset | Path | Sumber DB |
|---|---|---|
| Audio guide | `/assets/audio/<identifier>/<kode>-<identifier>.mp3` atau `.m4a` | `narasi.audio_url` |
| Galeri | `/assets/poi/<identifier>/N.jpg` | `poi.galeri_urls` |

File ditempatkan di `app/frontend/public/assets/` — deploy bersama frontend (K-STACK-006).
Saat ini `public/assets/audio/` berisi 48 file TTS sementara (12 per bahasa:
mp3 untuk `id`/`en` sebagian + m4a untuk `cn`/`jp` sebagian). Satu file asli UNSOED
yang ditolak tetap disimpan sebagai `...original.mp3` dan tidak dipakai runtime:
`museum-wayang-sendang-mas/cn-museum-wayang-sendang-mas.original.mp3`.
Folder `public/assets/poi/` belum ada — foto galeri final UNSOED masih ditunggu
dan `galeri_urls` di seed kosong.

## 2. Swap audio final

1. Terima file audio UNSOED (MP3/WAV — konversi ke MP3 bila perlu).
2. Timpa file di `public/assets/audio/<identifier>/<kode>-<identifier>.mp3` (atau `.m4a`,
   mengikuti ekstensi yang terdaftar di `narasi.audio_url`) — **atau** gunakan
   penamaan baru (mis. `final/`) — bila path berubah, lanjut ke langkah migrasi.
3. Bila isi teks narasi berubah (bukan hanya audio): buat migration `000X_final_narration.sql`
   dengan `UPDATE narasi SET teks_narasi = ... WHERE poi_id = (SELECT id FROM poi WHERE identifier = '...') AND bahasa = '...'`.

## 3. Swap galeri final

1. Taruh foto asli di `public/assets/poi/<identifier>/1.jpg`, `2.jpg`, `3.jpg`, ... (urut).
2. Buat migration `000X_final_gallery.sql`:
   ```sql
   -- +goose Up
   UPDATE poi SET galeri_urls = ARRAY[...paths final per identifier...];
   -- +goose Down
   UPDATE poi SET galeri_urls = ARRAY['/assets/poi/' || identifier || '/1.jpg', '/assets/poi/' || identifier || '/2.jpg'];
   ```
3. Jalankan dari `app/backend`: `go run ./cmd/migrate up`
   (lokal: profil `ACTIVE_DB` di `.env`; produksi: via deploy step — migrasi TIDAK dijalankan saat startup).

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
- [ ] Semua path di `poi.galeri_urls` valid (curl 200)
- [ ] Durasi/narasi audio cocok dengan teks per bahasa (validasi UNSOED, CONTENT-003)
- [ ] Detail POI per bahasa (id/en/cn/jp) memutar audio yang benar
- [ ] Ukuran total aset masuk akal untuk static deploy (audio OGG/MP3 96–128 kbps cukup)
