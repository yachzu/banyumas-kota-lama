# Review Fixes — 7 Desember 2026

| Field | Detail |
|---|---|
| Status | Selesai di `development`; menunggu rilis produksi |
| Sumber | Review end-to-end 7 Desember 2026 (lihat `docs/specs/2026-12-04-audit-end-to-end.md` untuk audit pendahulu) |
| Prinsip | Perbaikan kecil, satu commit per temuan, TDD RED→GREEN, tanpa mengubah kontrak API (8 path / 9 operasi) |

## 1. Yang diperbaiki

| # | Commit | Perubahan | Test |
|---|---|---|---|
| 1 | `15ed007` | Rute kategori dari Home dan identifier di URL `/map` dibatasi 10 situs, sesuai batas backend `handlers.go:229` | `HomePage.test.tsx` (12 POI → href 10 id), `MapPage.test.tsx` (12 id URL → `useRute` 10 id) |
| 2 | `ca801ae` | Pill bahasa audio memakai `narasi.bahasa` yang benar-benar diputar, fallback ke bahasa UI bila narasi tidak punya `bahasa` | `PoiDetailPage.test.tsx` (UI `en`, narasi `id` → pill `ID`) |
| 3 | `04a6fe7` | `fetch` client punya `AbortSignal.timeout(10_000)`; abort dipetakan ke `TypeError` sehingga jatuh ke copy error jaringan | `api/client.test.ts` (sinyal diteruskan, abort → `TypeError`) |
| 4 | `d5c77bc` | `DesignOverlay` hanya dirender di `import.meta.env.DEV`; komponen dihapus 8 Des 2026 karena tidak lagi dipakai (lihat §5) | `DesignOverlay.test.tsx` (`?design=1` di produksi tidak merender) |
| 5 | `8d3bc2d` | Manifest PWA `lang: 'id'` (default plugin `en`) | Verifikasi build: `dist/manifest.webmanifest` memuat `"lang":"id"` |
| 6 | `ea9158b` | Header keamanan frontend via `vercel.json`: CSP, `Referrer-Policy`, `Permissions-Policy`, `nosniff`, `X-Frame-Options` | Validasi JSON + build sukses |
| 7 | `09851a6` | Autoplay carousel jeda saat tab `hidden`, hover, atau fokus; lanjut saat mouse keluar/blur | `PoiDetailPage.test.tsx` (2 test baru) |
| 8 | `9eeac48` | `OnboardingGate` naik ke satu layout route: semua halaman kecuali `/` dan `/onboarding` butuh onboarding | `App.test.tsx` (deep link `/map?poi=...` → `/onboarding`) |

### Keputusan kecil

- **Guard `DesignOverlay` diletakkan di dalam komponen**, bukan di `App.tsx` seperti rencana awal. Alasan: satu baris, satu file, dan perilaku sama; `App.tsx` tidak perlu berubah untuk item ini. Risiko jika salah: overlay dev tetap tampil di produksi — sudah dicegah test `DEV=false`. Komponen dan aset referensinya dihapus 8 Desember 2026 setelah visual QA onboarding selesai.
- **CSP memakai `connect-src 'self' https:`** karena domain backend berasal dari `VITE_API_BASE_URL` (build-time) dan tidak tersedia saat `vercel.json` ditulis. Risiko: origin backend HTTP non-HTTPS akan diblokir; semua environment terdokumentasi memakai HTTPS.
- **Cap ditempatkan di sumber URL** (`HomePage`, `MapPage`), bukan mengubah batas backend. Daftar yang terpotong memakai urutan nearest-first yang sama seperti kartu kategori.
- **`/` dan `/onboarding` sengaja di luar gate.** Memasukkan keduanya membuat `state.from="/"` mengarah kembali ke onboarding (loop).

## 2. Yang sengaja tidak diubah

| Temuan | Alasan |
|---|---|
| Deploy: rollback otomatis + smoke `/health` dan matrix | Prosedur CI/CD, bukan patch aplikasi; butuh keputusan operasional |
| Branch Neon `development` expired 2026-12-12 | Aksi manual di dashboard Neon |
| `ListPOILite` untuk matrix (`matrix.go:70`) | Refactor + test baru, dampak kecil karena cache 24 jam |
| `npm audit` dev (`cross-spawn`, `glob`, `minimatch`) | Toolchain build; `npm audit --omit=dev` = 0 |
| Aset `cn-...original.mp3` (7,6 MB) | Diminta tetap dipertahankan |

Risiko yang sudah diterima sejak awal tidak berubah: tanpa auth, `X-Visitor-Id` spoofable, kuota ORS dengan fallback, dan Lighthouse yang masih manual.

## 3. Verifikasi

`go test ./...` + `go vet ./...` (backend), `npm test` (41 file / 330 test), `npm run lint`,
`npm run build`, dan `npm run e2e` (Playwright smoke) dijalankan setelah perubahan dan hijau.
Setelah overlay dihapus 8 Desember 2026: 40 file / 328 test, 2 test E2E. Paritas i18n tetap
165 key per bahasa.

## 4. Tindak lanjut review akhir

Commit `8ebeadd` menambah pemetaan `TimeoutError` (selain `AbortError`) setelah reviewer
fresh-eyes menemukan bahwa `AbortSignal.timeout()` menghasilkan `TimeoutError` DOMException.
Test `api/client.test.ts` memakai `AbortSignal.timeout` asli yang dipercepat menjadi 1 ms.
Dua catatan minor sengaja ditunda:

- Status jeda carousel memakai satu boolean, jadi kombinasi hover+fokus bisa melanjutkan
  autoplay lebih awal dari yang ideal (`PoiDetailPage.tsx:280–283, 400–403`).
- `?state=slow` (delay 8 s di sebelum `fetch`) tetap lolos, tapi delay itu ditambah backend
  yang lambat bisa melewati batas 10 s; tidak ada test untuk kombinasi tersebut
  (`api/client.ts:17–20, 30–34`).

## 5. Tindak lanjut 8 Desember 2026

### 5.1 Overlay desain dihapus

`DesignOverlay`, test-nya, dan `dev/onboarding-reference.svg` (264 KB) dihapus karena hanya
dipakai untuk visual diff onboarding terhadap ekspor FigCraft dan tidak lagi dibutuhkan.
Baris `?design=1` di `docs/dev-states.md` ikut dihapus.

### 5.2 Scroll onboarding di viewport pendek

**Gejala:** di Chromium mobile (360×640), halaman onboarding tidak bisa digeser dengan
sentuhan/wheel sehingga tombol **Mulai jelajah** tidak tercapai. `window.scrollTo()` tetap
bekerja, jadi test lama tidak menangkapnya.

**Akar masalah:** `body { overflow-x: hidden }` membuat `body` menjadi scroll container
(`overflow-y` dihitung `auto`). Karena `body` juga punya `overscroll-behavior-y: none`,
rantai scroll dari `body` ke scroller dokumen diblokir. Onboarding satu-satunya halaman
yang mengandalkan scroll dokumen; halaman lain memakai container `overflow-y-auto` internal.

**Perbaikan:** `body { overflow-x: clip }`. `clip` tetap memotong horizontal tanpa membuat
scroll container, sehingga gesture sampai ke dokumen dan pull-to-refresh tetap tertahan oleh
`overscroll-behavior-y: none` di `html`.

**Regression test:** `e2e/onboarding-scroll.spec.ts` — viewport 360×640, tombol di luar
viewport, wheel 400 px, lalu `toBeInViewport()`. Test gagal sebelum perbaikan (rasio 0) dan
lulus setelahnya.
