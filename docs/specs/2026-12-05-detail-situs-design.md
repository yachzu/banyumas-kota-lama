# Desain — Detail Situs: penyamaan dengan frame FigCraft

Tanggal: 2026-12-05
Status: Disetujui

## Intent

`PoiDetailPage` sudah berfungsi (narasi, galeri, audio, like, rute) tetapi belum pernah
disamakan dengan frame FigCraft `Detail Situs`, `Detail Situs Menu Galeri Active`, dan
`Detail Situs Menu Lainnya` (402×874) — lihat `docs/plans/0001-foundation.md` task 3.5.
Spec ini menutup selisih visual dan mengisi tab **Lainnya** dengan metadata situs.

Referensi frame: file `banyumas-kota-lama.figcraft`, page `Screens`.

## Approaches

- **1. Ubah `PoiDetailPage.tsx` di tempat, tanpa komponen/dependency baru — dipilih.**
  Satu file, semua data sudah tersedia (`usePOIDetail`, `useNarasi`, `useWalkMatrix`, `usePOI`).
- 2. Pecah jadi `HeroCarousel`, `AudioCard`, `SiteData` — ditolak, tidak ada pemakai kedua.
- 3. Tambah field rekomendasi di API — ditolak, Rec sudah turunan client-side dan harus
  sama dengan Home + drawer Peta.

## Struktur (402×874)

`Content` vertikal, gap 20: `Carousel 300` → `Audio 100` → `Data Situs 359`.
`CTA` absolut 250×88 di bottom-center. `BottomNav` 75 terpisah.

| Bagian | Ukuran | Catatan |
|---|---|---|
| Carousel | 402×300, radius bawah 32 | foto `galeri_urls[0..n]`, placeholder `#3F51B5` |
| Baris tombol | 68, padding 15 | back 38 · dots · love 38 |
| Overlay teks | 137, `#EFEDE9` 25% | padding 20, gap 10 |
| Audio card | 372×100, radius 32 | putih, stroke `#D8DFDC` |
| Tab group | 45 | 3 item 133,33; aktif `#E8DCB0` |
| Panel isi | 314 (sisa) | scroll di dalam |
| CTA | 250×88 | tombol 230×42 + link |

## Perubahan per elemen

1. **Carousel**
   - Semua `galeri_urls` dirender dalam track `overflow-x-auto snap-x snap-mandatory`,
     satu slide = satu gambar `w-full shrink-0 snap-center`.
   - Dot = jumlah gambar (bukan 5 statis), aktif mengikuti `scrollLeft`; tersembunyi bila
     galeri kosong. Gambar yang gagal dimuat dilewati (placeholder `#3F51B5`).
2. **Love** — tombol tanpa background (desain), heart aktif `#E91E63`, nonaktif outline.
3. **Metadata header** — 4 item 16px, gap 5, ikon 16, teks 12 Medium:
   jarak (`≈` bila fallback), waktu, `like_count`, dan `Rec.` bila situs termasuk daftar
   rekomendasi. `Rec.` memakai `recommendedFromOrdered` + `visited` yang sama dengan
   Home dan `MapPage`, jadi labelnya tidak bisa berbeda. Jarak/waktu tetap disembunyikan
   bila tidak ada `origin` (perilaku sekarang).
4. **Pill bahasa** — kotak 92×30 radius 100 (bendera + kode + chevron), dengan `<select>`
   transparan menutupi seluruh pill. Native select = keyboard + aksesibilitas gratis,
   tanpa state baru.
5. **Tab Galeri** — grid 3 kolom, gap 10, padding 20, tile aspect-square radius 14.
6. **Tab Lainnya** — baris 47px (padding 15/20) di atas latar `#F5F7F6` gap 2, label kiri
   + `:` + nilai rata-kanan `#5C6B66`. Baris hanya dirender bila nilainya ada.
7. **CTA** — tombol `bg-accent text-ink` berlabel `map.startJourney` + link
   "Buka di Google Maps" (`ExternalLink`) yang hanya tampil saat rute dibuka di peta
   aplikasi (tidak dobel saat preferensi = Google Maps).
8. **Nama situs** — clamp 2 baris.

## Isi tab Lainnya

**Turunan API (selalu ada bila datanya ada)**

| Urutan | Label (`detail.meta.*`) | Sumber |
|---|---|---|
| 1 | `name` — Nama situs | `poi.nama` |
| 2 | `category` — Kategori | `poi.kategori.nama` |
| 3 | `coordinate` — Koordinat | `latitude, longitude` 6 desimal |
| 4 | `distance` — Jarak tempuh | `useWalkMatrix` / haversine |
| 5 | `duration` — Waktu tempuh | idem, `map.minutes` |
| 6 | `likes` — Jumlah suka | `poi.like_count` |

**Dari `poi.metadata` (JSONB, konten UNSOED, tanpa perubahan skema)** — whitelist, urutan
tetap, key di luar daftar tidak dirender:

`tahun_dibangun`, `fungsi_awal`, `gaya_arsitektur`, `arsitek`, `alamat`, `pengelola`,
`status_cagar_budaya`, `jam_operasional`, `tiket`.

Key internal seed (`sumber`, `validasi_koordinat`) **tidak** dirender.

## Test

`PoiDetailPage.test.tsx` (RTL, mock hooks):

- dots mengikuti jumlah `galeri_urls` dan hilang saat galeri kosong;
- header menampilkan jarak/waktu dari matrix dan `like_count`, plus `Rec.` hanya untuk
  situs yang lolos `recommendedFromOrdered`;
- tab Lainnya merender baris whitelist dan **tidak** merender key internal;
- pill bahasa berupa `select` dan mengganti bahasa aktif;
- CTA: tombol "Mulai perjalanan" + link Google Maps (hilang saat preferensi eksternal).

## Dampak

Frontend saja. Tidak ada endpoint, tabel, dependency, atau perubahan `AGENTS.md`.
