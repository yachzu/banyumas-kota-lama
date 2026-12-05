# Desain — Scan Page: state izin kamera + preview dev

Tanggal: 2026-12-05
Status: Disetujui

## Intent

Halaman Scan sudah berfungsi (scan QR via `html5-qrcode`) tetapi UI-nya generik dan langsung menyalakan kamera. Selaraskan dengan frame FigCraft `Scan Permission Asking Warning State`, `Scan Permission Deny State`, dan `Scan QR` (beserta varian dark), dengan alur izin yang menunggu aksi pengguna.

## Approaches

- **1. Rewrite `ScanPage` sebagai state machine full-screen — dipilih.** Satu file, empat state internal, tanpa dependency/komponen baru.
- 2. Pertahankan layout lama dan tambahkan modal izin di atasnya — ditolak, menyimpang dari frame dan menyisakan UI ganda.
- 3. Pisahkan tiap state jadi route/komponen sendiri — ditolak, state hanya sementara dan tidak perlu deep-link.

## Flow

`warning` (default) → klik **Lanjutkan** → `requesting` → izin allow → `scanning`; izin deny **atau tidak ada respons 15 detik** → `denied`. Decode QR sekali → stop kamera → `/poi/:identifier`. Error non-izin (`NotReadableError`, dll.) kembali ke `warning` dengan pesan `common.error`. X menutup halaman ke `/home`.

- Tombol Lanjutkan memanggil `start()` langsung di handler klik agar prompt izin muncul setelah aksi pengguna.
- Browser tidak memberi event saat prompt diabaikan; `PERMISSION_TIMEOUT_MS = 15_000` menjadi fallback "no response". Jika izin telat diberikan setelah timeout, stream langsung dimatikan dan state tetap `denied`.
- Preview dev-only: `/scan?state=warning|requesting|denied|scan`, di-gate `import.meta.env.DEV`; `state=scan` hanya menampilkan shell tanpa menyalakan kamera.

## Goals

- Layar izin/ditolak: `bg-surface-raised` full-screen, X kanan atas, ikon kamera 100px, judul 20px semibold, body 14px medium, tombol gold 300×41 `rounded-control`; dark otomatis lewat token.
- Layar scan: video full-screen, target 256px (4 sudut + garis tengah), hint bawah, X; chrome putih + gradient gelap agar terbaca di atas kamera. Tombol senter tidak dirender (ditunda).
- Decode URL `/poi/<identifier>`; guard satu decode; error QR tak dikenal tampil di area hint.
- i18n `scan.*` diperbarui di empat bahasa; input manual dan tombol start/stop lama dihapus.
- Test: `ScanPage.test.tsx` untuk urutan state, deny, timeout, error non-izin, race izin telat, decode ganda, close, dan preview dev.

## Non-goals / Anti-goals

- Backend/API, QR generator, flashlight/torch, input kode manual, perubahan `App.tsx`/`BottomNav`/dependency.
- BottomNav di halaman scan (frame desain tidak memilikinya).

## Constraints

- React 19 + TypeScript + Vite, Tailwind v4 + token FigCraft; mobile-first 402px.
- `npm test`, `npm run lint`, `npm run build` hijau dari `app/frontend`.

## Yang tersisa untuk implementer

- Kalibrasi durasi timeout bila field testing menunjukkan browser lambat merespons.
- Tambahkan kembali senter/input manual bila diminta pada iterasi berikutnya.
