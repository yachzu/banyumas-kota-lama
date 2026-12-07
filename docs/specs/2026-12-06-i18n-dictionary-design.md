# Desain — Kamus i18n untuk Nama Kategori & Nama Situs

Tanggal: 2026-12-06
Status: Disetujui & terimplementasi (merge ke `development`, 6 Desember 2026)

## Intent

Tiga jenis teks tampil di aplikasi: label UI, narasi, dan nama entitas. Narasi sudah
per bahasa di tabel `narasi`, label UI sudah di JSON i18n, tetapi **nama kategori** dan
**nama situs** hanya punya satu kolom Indonesia di database. Akibatnya UI berbahasa
Inggris/Mandarin/Jepang tetap menampilkan "Tempat Ibadah", "Sumur Mas", dan seterusnya,
padahal narasi yang dibacakan sudah memakai nama terjemahan.

Spec ini mencatat keputusan bagaimana nama entitas diterjemahkan tanpa mengubah skema.

## Approaches

1. **Tabel terjemahan di database** (`kategori_terjemahan`, `poi_terjemahan`) — konsisten
   dengan pola `narasi`, tetapi menambah tabel, query, bentuk response API, `openapi.yaml`,
   `TTD.md`, dan `AGENTS.md`. Butuh konten tervalidasi UNSOED dan deploy backend.
2. **Kamus di frontend, key = slug/identifier** — dipilih. Tidak menyentuh backend, bisa
   dirilis sekarang, dan fallback ke nilai database menjaga situs/kategori baru tetap tampil.
3. **Biarkan Indonesia** — ditolak: bahasa en/cn/jp jadi setengah jadi padahal seluruh UI
   lain sudah diterjemahkan.

## Keputusan

Frontend menyimpan terjemahan di `app/frontend/src/i18n/<kode>.json`:

| Entitas | Key | Nilai `id` | Helper |
|---|---|---|---|
| Kategori | `kategori.<slug>` | sama dengan `kategori.nama` | `utils/kategori.ts` |
| Situs | `poi.<identifier>` | sama dengan `poi.nama` | `utils/siteName.ts` |

- `slug` = nama Indonesia dihuruf-kecilkan, non-alfanumerik → `-`
  (`UMKM & Kuliner` → `umkm-kuliner`). `identifier` situs sudah unik, dipakai apa adanya.
- Helper mengembalikan nilai terjemahan; bila `t(key)` mengembalikan key itu sendiri
  (tidak ada entri), helper mengembalikan `nama` dari database. Jadi kategori/situs baru
  tidak pernah menampilkan key mentah atau kosong.
- Nama diri/merek tetap (mis. `Kumala Coffee Eatery & Store`, `Roti Mruyung Guesthouse &
  Cafe`); nama deskriptif diterjemahkan (`Sumur Mas` → `Sumur Mas (Golden Spring)`,
  `Rumah Lengger` → `Lengger House`).
- Judul aplikasi di kartu Tentang ikut diterjemahkan (`about.appTitle`); nama Latin tetap
  dipakai di `<title>`, manifest PWA, dan materi QR agar identitas cetak tidak berubah.

**Sumber terjemahan**: baris judul `content/<identifier>/narasi/{cn,jp,en}-*.md` yang sudah
dibuat untuk audio/narasi. Dua situs yang narasinya tidak punya baris judul
(`kawasan-mruyung-dan-pecinan`, `foto-sewa-baju-adat-banyumas`) memakai usulan developer
dan perlu validasi UNSOED.

## Dampak

- 16 titik tampil memakai `siteName()`/`kategoriName()`: kartu Home, PoiCard, tab Spot,
  Detail (judul, baris metadata, alt gambar), drawer Peta, RouteBar, marker peta
  (`title`/`aria-label`), notifikasi kedatangan, dan toast geofence. Pencarian Peta &
  Spot juga mencocokkan nama terjemahan; pengurutan tetap memakai `nama` database agar
  stabil antar bahasa.
- `useGeofence` mengembalikan `{identifier, nama}` agar toast bisa diterjemahkan.
- `t()` di `I18nProvider` di-memoize per bahasa supaya `useMemo` filter tidak dihitung
  ulang setiap render.
- `src/i18n/i18n.test.ts` menjaga paritas key, nilai kosong, dan placeholder di 4 bahasa.

## Batasan (diterima untuk rilis 0.1.0)

- Mengubah nama situs/kategori = ubah DB **dan** i18n lalu deploy frontend. Tidak ada alur
  self-service; sesuai CONTENT-004 (perubahan konten lewat developer).
- Bila daftar kategori/situs tumbuh atau terjemahan harus dikelola dari database, jalur
  upgrade-nya adalah opsi 1 (tabel terjemahan + field response); spec ini tidak menutupnya.
- Pencarian mencocokkan nama terjemahan pada bahasa aktif. Mencari nama Indonesia saat
  bahasa Inggris tidak menemukan hasil; dapat ditambah dengan indeks multi-bahasa bila perlu.
