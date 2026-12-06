# Desain — Detail Situs: penyamaan dengan frame FigCraft

Tanggal: 2026-12-05
Status: Disetujui & terimplementasi (merge ke `development`, 6 Desember 2026)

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

## Struktur

Tinggi 402×874 hanya acuan frame. Di layar nyata halaman **memanjang**: hero dan kartu
audio tetap, kartu data mengikuti panjang isi, dan yang men-scroll adalah area di antara
header dan `BottomNav` (nav tetap di bawah). Tidak ada scroll bersarang.

| Bagian | Ukuran | Catatan |
|---|---|---|
| Carousel | 402×300, radius bawah 32 | maks 5 gambar, autoplay 5 detik, swipe manual |
| Baris tombol | 68, padding 15 | back 38 · dots · love 38 |
| Overlay teks | 137, scrim gelap 75% → 0 | padding 20, gap 10 |
| Audio card | tinggi 100, radius 32 | `w-full` di wrapper `px-15` (372 di mobile, mengikuti parent) |
| Tab group | 45 | 3 item, aktif `#E8DCB0`, nonaktif `text-muted` |
| Panel isi | otomatis | narasi mengalir penuh, justify |
| CTA | di dalam kartu | hanya tab Narasi |

Kartu data memakai `flex-1` + pembungkus `min-h-full`, jadi tingginya mengisi sisa ruang
sampai `BottomNav` walau isi tab pendek — tidak ada pita `surface-raised` di bawah kartu.

## Perubahan per elemen

1. **Border** — kartu audio `border border-line`; kartu data `border-x border-t`
   (tanpa border bawah, mengikuti frame).
2. **Carousel** — maksimal 5 gambar dari `galeri_urls` (fallback `placehold.co` bila
   kosong), dot = jumlah gambar, autoplay 5 detik dengan `scrollTo` halus, swipe manual
   tetap jalan dan me-reset timer. Slider di-loop dengan clone slide pertama/terakhir
   (clone `aria-hidden`, tanpa alt) sehingga geser melewati ujung kembali ke sisi lain.
   Scrollbar track disembunyikan (`scrollbar-none`), latar `surface-raised` +
   `overscroll-x-contain` sehingga tidak ada strip warna di ujung slide. Dot sejajar
   atas tombol back/love (`pt-15`), bukan di tengah baris. Gambar gagal muat dilewati.
3. **Love** — tombol tanpa background, heart aktif `#E91E63`.
4. **Metadata header** — 4 item 16px (ikon 16, teks 12 Medium): jarak, waktu, `like_count`,
   `Rec.` (hanya bila lolos `recommendedFromOrdered` — sama dengan Home & drawer Peta).
   Tanpa `origin`, jarak tampil `- km` dan waktu `- mnt` (`map.minutes` dengan `n = '-'`),
   mengikuti placeholder `PoiCard`.
5. **Audio control** — tombol 40×40 `bg-accent` border `line`, ikon lucide `Play`/`Pause` 20
   **filled** (proporsi 50%), `−5s` di kiri dan `+5s` di kanan, keduanya `text-muted`.
6. **Pill bahasa** — pola sama dengan About: `<details>` + panel `rounded-card border
   shadow-lg` (bendera, label, `Check`), chevron berputar saat open, tutup saat klik luar
   / Escape. Ukuran 92×30 dan warna pill dipertahankan.
7. **Tab Galeri** — grid 3 kolom, gap 10, padding 20, tile aspect-square radius 14. Bila
   `galeri_urls` kosong, 9 tile `placehold.co` dipakai sementara (ditandai `ponytail:`).
8. **Tab Lainnya** — tabel: kolom label selebar label terpanjang (otomatis), `:` 5px setelah
   label dengan jarak antar baris 5px, nilai rata kanan tanpa truncate (membungkus bila
   panjang) di atas latar `#F5F7F6`. Baris selalu dirender; placeholder dipakai bila nilai
   belum ada.
9. **Tab bar** — aktif `text-ink` + `#E8DCB0`, nonaktif `text-muted`; 2 separator 1×30px
   `#D8DFDC` di antara item + border bawah; kartu `overflow-hidden` agar sudut aktif
   mengikuti radius atas kartu.
10. **CTA** — di dalam kartu, **hanya di tab Narasi** (bukan section terpisah dan bukan di
    tab Galeri/Lainnya): tombol 230×42 `bg-accent text-ink` berlabel `map.startJourney` + link
    "Buka di Google Maps" yang hanya tampil saat rute dibuka di peta aplikasi.
11. **Nama situs** — clamp 2 baris, line-height 24px agar descender tidak terpotong; narasi
    `text-justify`, line-height 20px. `html`/`body` memakai `overflow-x: hidden` supaya swipe
    carousel tidak menggeser halaman. Overlay teks punya dua kondisi di
    `components/PoiOverlay.tsx`, dipakai bersama kartu populer Home: saat ada foto memakai
    scrim gelap (`rgba(0,0,0,.75)` → `.45` 45% → 0) + teks putih; saat foto gagal/kosong
    memakai panel terang (`bg-surface`, teks `ink`) karena blok gelap tanpa foto terlihat
    seperti bug. Gambar hero mengikuti kondisi yang sama: fill gelap `#121816` + ikon
    terang saat ada foto, `bg-surface` + ikon muted saat placeholder. Frame hero hanya
    berborder bawah (`line`) karena full-bleed ke tepi layar.
12. **Loop carousel** — lompatan dari clone ke slide asli baru dilakukan 120 ms setelah
    scroll berhenti; `scroll-snap-type` dilepas sesaat (50 ms) agar snap tidak menarik balik
    posisi. Gestur tetap mulus, dot tidak berubah saat teleport.
13. **Skeleton** — `DetailSkeleton` (hero 300, audio 100, tab bar 45, 5 baris narasi, CTA)
    menggantikan teks "Memuat…" saat `usePOIDetail` pending; memakai `BottomNav` asli agar
    layout tidak melompat.
14. **Error** — kegagalan jaringan/server/generik menampilkan `ErrorCard` + "Coba lagi"
    (`refetch`); status 404 tetap pesan `common.notFound` tanpa retry. Narasi yang gagal
    menampilkan `detail.narrationUnavailable` + retry, bukan elipsis.
15. **Audio tidak tersedia** — `audio_url` kosong atau event `error` media membuat tombol
    `AudioButton` nonaktif dengan garis silang, kartu tetap di tempat, slider dan `±5s`
    nonaktif; label `detail.audioUnavailable`.

## Isi tab Lainnya

**Turunan API**

| Urutan | Label (`detail.meta.*`) | Sumber |
|---|---|---|
| 1 | `name` — Nama situs | `siteName(poi)` (`poi.<identifier>` i18n, fallback `poi.nama`) |
| 2 | `category` — Kategori | `kategoriName(poi.kategori)` (`kategori.<slug>` i18n, fallback DB) |
| 3 | `coordinate` — Koordinat | `latitude, longitude` 6 desimal |
| 4 | `distance` — Jarak tempuh | matrix / haversine, `- km` tanpa origin |
| 5 | `duration` — Waktu tempuh | idem, `map.minutes`, `-` tanpa origin |
| 6 | `likes` — Jumlah suka | `poi.like_count` |

**Dari `poi.metadata` (JSONB, konten UNSOED, tanpa perubahan skema)** — whitelist, urutan
tetap, key di luar daftar tidak dirender:

`tahun_dibangun`, `fungsi_awal`, `gaya_arsitektur`, `arsitek`, `alamat`, `pengelola`,
`status_cagar_budaya`, `jam_operasional`, `tiket`.

Key internal seed (`sumber`, `validasi_koordinat`) **tidak** dirender.

## Test

`PoiDetailPage.test.tsx` (RTL, mock hooks):

- dots mengikuti jumlah `galeri_urls` (maks 5) dan berjumlah 5 saat galeri kosong;
- slide berpindah sendiri setelah 5 detik (fake timers);
- tab Galeri merender 9 placeholder `placehold.co` saat galeri kosong;
- header menampilkan jarak/waktu dari matrix dan `like_count`, plus `Rec.` hanya untuk
  situs yang lolos `recommendedFromOrdered`, dan `- km` / `- mnt` saat tanpa lokasi;
- tab Lainnya merender baris whitelist (termasuk placeholder) dan **tidak** merender key
  internal;
- pill bahasa membuka panel dan mengganti bahasa aktif;
- CTA: tombol "Mulai perjalanan" + link Google Maps (hilang saat preferensi eksternal);
- audio tanpa URL atau gagal dimuat menonaktifkan tombol putar (garis silang) tanpa
  menghilangkan kartu; narasi yang gagal menampilkan pesan + "Coba lagi";
- loading menampilkan `DetailSkeleton`; kegagalan jaringan menampilkan `ErrorCard`,
  404 tetap "Situs tidak ditemukan.";
- nama situs/kategori mengikuti bahasa (kamus i18n) dan kembali ke nama database bila
  key tidak ada.

## Dampak

Frontend saja (`PoiDetailPage`, `AudioButton`, `ErrorCard`, `MapDrawer`, i18n). Tidak ada
endpoint, tabel, atau dependency baru.

Nama kategori dan nama situs diterjemahkan lewat kamus i18n (`kategori.<slug>` dan
`poi.<identifier>` di 4 bahasa, helper `utils/kategori.ts` / `utils/siteName.ts`). Entri
baru dari UNSOED tetap tampil memakai nama aslinya sampai diterjemahkan; kamus ini
menggantikan kebutuhan tabel terjemahan selama daftar kategori/situs tetap. Detail:
`docs/specs/2026-12-06-i18n-dictionary-design.md`.

Status kunjungan hanya ditandai `useGeofence` saat pengguna berada di dalam polygon situs;
membuka Detail Situs (dari QR, Home, atau Peta) **tidak** lagi menandai `visited`.
