# Desain — Efisiensi Pemanggilan API & Kuota ORS

Tanggal: 2026-12-03
Status: Disetujui
Terkait: `docs/specs/2026-12-03-walk-matrix-design.md`
Sifat: Perbaikan mekanisme; **tidak menambah path/operasi API**

## Masalah

Development dengan 6 sesi (Zen & Chromium, localhost & tunnel) menghasilkan
429 pada `/api/v1/poi` dan `/api/v1/kategori`, serta pemakaian ORS 168
request/hari (133 directions + 10 matrix) saat kuota belum sepadan dengan
traffic. Tiga penyebab yang saling menggandakan:

1. **Volume** — setiap mount Beranda memanggil `/poi`, `/kategori`,
   `/rute/matrix`, 4× `/rute` (satu per kartu kategori), dan 5–6× `/narasi`.
   `refetchOnWindowFocus` dan retry default TanStack melipatgandakannya.
2. **Kunci cache** — koordinat GPS dipakai apa adanya di query key frontend,
   sedangkan cache backend memakai 6 desimal (rute) dan 4 desimal (matrix).
   Getaran GPS dan reload pada posisi yang sama selalu menghasilkan kunci baru,
   jadi cache 24 jam/1 jam tidak pernah kena.
3. **Identitas** — rate limiter mengunci per `RemoteAddr`. Di balik tunnel,
   semua perangkat berbagi satu IP, sehingga bucket 60/menit dipakai bersama.
   `X-Visitor-Id` baru dikirim pada `/poi` dan `/like`, belum pada
   `/rute`, `/rute/matrix`, dan `/narasi`.

## Keputusan

1. **Snap origin 3 desimal (~100 m).** `origin` dibulatkan sebelum menjadi
   query key dan sebelum dikirim ke backend. Marker peta dan perhitungan sisa
   jarak tetap memakai koordinat asli. Cache backend memakai presisi yang sama
   (`%.3f`), sehingga request berulang dalam grid ~100 m memakai hasil cache.
2. **Default QueryClient global** — `staleTime` 5 menit,
   `refetchOnWindowFocus: false`, retry dilewati untuk 4xx (termasuk 429),
   maksimal 2 retry untuk error jaringan/5xx.
3. **`X-Visitor-Id` dikirim pada semua request** (bukan hanya `/poi` dan
   `/like`), sehingga rate limiter bisa mengunci per perangkat.
4. **Rate limiter** — kunci bucket: `X-Visitor-Id` yang valid, fallback ke IP;
   batas dibaca dari `RATE_LIMIT_PER_MIN` (default 60) agar uji tunnel tidak
   memaksa mengubah kode.
5. **4 request rute kategori ditunda** sampai section kategori masuk viewport
   (`IntersectionObserver`). Query key tetap sama dengan `MapPage`, sehingga
   angka kartu dan route bar tetap berasal dari satu response `/rute` — tidak
   ada `≈` baru dan tidak ada mismatch.
6. **Narasi tidak di-batch** pada iterasi ini. Enam request `/narasi` adalah
   pembacaan DB kecil, bukan pemakai kuota ORS; setelah 429 hilang, biayanya
   dapat diabaikan.

## Yang sengaja tidak dikerjakan

- Path baru `/narasi?poi=a,b,c` atau endpoint gabungan: menambah path ke-9
  (butuh CR-003) untuk penghematan yang tidak menyentuh ORS.
- Matrix N×N untuk menghapus 4 directions di Beranda: agar konsisten, `MapPage`
  harus ikut memakai angka matrix dan `/rute` tinggal menyediakan geometry.
  Itu desain ulang kontrak rute, bukan optimasi kecil. Dicatat sebagai
  **rencana berikutnya** bila kuota harian benar-benar mepet.
- Cache bersama (Redis) dan favicon.

## Dampak kode

- Frontend: `main.tsx` (default query), `api/queryClient.ts`, `api/client.ts`
  (header global), `api/hooks.ts` + `utils/distance.ts` (snap origin),
  `HomePage.tsx` (gate viewport).
- Backend: `internal/route/route.go` & `internal/matrix/matrix.go` (presisi
  cache), `internal/middleware/middleware.go` (kunci visitor + env),
  `.env.example`.
- Test: retry policy, header global, snap origin, gate viewport, presisi cache,
  kunci rate limiter.

## Verifikasi

`go test ./...`, `npm test`, `npm run lint`, `npm run build`. Manual: reload
Beranda pada posisi yang sama **tidak menambah pemakaian ORS** (cache backend),
meskipun `/api` tetap diminta ulang karena QueryClient tidak persisten; 6 sesi
tunnel tidak lagi 429.

## Perbaikan pasca-review

- `cors` membungkus rate limiter, sehingga response 429 tetap membawa
  `Access-Control-Allow-Origin` dan preflight `OPTIONS` tidak memakan bucket.
  `Access-Control-Max-Age: 86400` mengurangi preflight berulang.
- Bucket kedaluwarsa disapu saat map melewati 1024 entri, membatasi memori bila
  klien merotasi `X-Visitor-Id`.
- `ruteQuery()` menjadi satu-satunya sumber query key `/rute` (Home dan Map),
  sehingga parity tidak bergantung pada dua format string yang kebetulan sama.
- `visitorHeaders()` dihapus; `request()` men-set header untuk semua request.

## Rencana berikutnya

**C2 — Matrix N×N.** Perluas response `/api/v1/rute/matrix` dengan jarak
antar-POI (origin + semua POI sebagai source), lalu pakai angka matrix yang
sama di Beranda dan route bar; `/rute` menjadi penyedia geometry. Syarat:
CR terpisah, `stop_distances_m` ditinjau ulang, dan seluruh tes `MapPage`
dijalankan kembali.

**Status 2026-12-04: dikerjakan di P1 sebagai CR-003.** Response API-008 kini
memuat `matrix` POI→POI, TTL cache matrix 24 jam, Home tidak lagi memanggil
`/rute`, dan route bar Map memakai matrix untuk `routeOrigin` snapshot. Desain:
`docs/specs/2026-12-04-matrix-nxn-design.md`.
