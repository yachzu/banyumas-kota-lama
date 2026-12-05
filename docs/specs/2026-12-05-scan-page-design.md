# Desain — Scan Page: state izin kamera + preview dev

Tanggal: 2026-12-05
Status: Disetujui & terimplementasi (merge `4181df1`)

## Intent

Halaman Scan sudah berfungsi (scan QR via `html5-qrcode`) tetapi UI-nya generik dan langsung menyalakan kamera. Selaraskan dengan frame FigCraft `Scan Permission Asking Warning State`, `Scan Permission Deny State`, dan `Scan QR` (beserta varian dark), dengan alur izin yang menunggu aksi pengguna dan state awal yang mengikuti izin yang sudah tersimpan di browser.

## Approaches

- **1. Rewrite `ScanPage` sebagai state machine full-screen — dipilih.** Satu file, lima state internal, tanpa dependency/komponen baru.
- 2. Pertahankan layout lama dan tambahkan modal izin di atasnya — ditolak, menyimpang dari frame dan menyisakan UI ganda.
- 3. Pisahkan tiap state jadi route/komponen sendiri — ditolak, state hanya sementara dan tidak perlu deep-link.

## State awal saat masuk `/scan`

`navigator.permissions.query({ name: 'camera' })` (Chrome 64+, Safari 16+, Firefox 132+):

| Hasil | State |
|---|---|
| `granted` | `scanning` + auto-start kamera, tanpa warning |
| `denied` | `denied` |
| `prompt` | `warning` (hanya selama izin belum diputuskan) |
| API tidak tersedia / query gagal | `warning` |

Dev-only `?state=warning|requesting|denied|scan` memaksa state dan melewati pengecekan izin.

## Flow

`checking` → (sesuai tabel) → `warning` → klik **Lanjutkan** → `requesting` → izin allow → `scanning`; izin deny **atau tidak ada respons 15 detik** → `denied`. Decode QR sekali → stop kamera → `/poi/:identifier`. Izin yang telat diberikan setelah timeout tetap masuk `scanning`.

- Tombol Lanjutkan memanggil `start()` langsung di handler klik agar prompt izin muncul setelah aksi pengguna.
- `html5-qrcode` melempar error `getUserMedia` sebagai **string** (`"Error getting userMedia, error = NotAllowedError: ..."`), jadi deteksi izin memakai `name` + isi string; selain izin → warning + `common.error`.
- Error non-izin saat auto-start (mis. kamera sibuk) tampil di hint layar scan.
- X: stop kamera lalu `navigate(-1)`; bila tidak ada riwayat (`location.key === 'default'`) → `/home` dengan `replace`.
- Preview dev: `/scan?state=warning|requesting|denied|scan`, di-gate `import.meta.env.DEV`; `state=scan` hanya menampilkan shell tanpa menyalakan kamera.

## Goals

- Layar izin/ditolak: `bg-surface-raised` full-screen, X kanan atas, ikon kamera 100px, judul 20px semibold, body 14px medium, tombol gold 300×41 `rounded-control`; dark otomatis lewat token.
- Layar scan: video full-screen, area target terang 256px; bracket sudut 24px (stroke 4px) menempel di tepi luar target, garis horizontal beranimasi di dalam target. Area luar target digelapkan lewat `box-shadow` cutout, hint bawah, X. Tombol senter kiri atas memakai `torchFeature()` dari track kamera; aktif kuning, nonaktif putih, ikon bergaris miring + `disabled` bila perangkat tidak mendukung.
- `#qr-reader` selalu ter-mount; CSS `index.css` memaksa `position: absolute` dan video `100%`/`object-fit: cover` karena library men-set inline `position: relative` + lebar px.
- Decode URL `/poi/<identifier>`; guard satu decode; error QR tak dikenal tampil di area hint.
- i18n `scan.*` diperbarui di empat bahasa (termasuk `scan.torch`); input manual dan tombol start/stop lama dihapus.
- Test: entry granted/denied/prompt/API-unsupported, block via DOMException dan string, timeout, izin telat, error non-izin, StrictMode, decode ganda, close (-1 & fallback), toggle senter, preview dev.

## Non-goals / Anti-goals

- Backend/API, QR generator, input kode manual, perubahan `App.tsx`/`BottomNav`/dependency.
- BottomNav di halaman scan (frame desain tidak memilikinya).
- Listener perubahan izin saat halaman terbuka; masuk ulang akan mengecek ulang.

## Constraints

- React 19 + TypeScript + Vite, Tailwind v4 + token FigCraft; mobile-first 402px.
- `npm test`, `npm run lint`, `npm run build` hijau dari `app/frontend`.

## Yang tersisa untuk implementer

- Kalibrasi durasi timeout bila field testing menunjukkan browser lambat merespons.
- Tambahkan kembali input manual bila diminta pada iterasi berikutnya.
