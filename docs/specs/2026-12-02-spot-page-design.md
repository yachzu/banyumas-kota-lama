# Desain — Spot Page: penyelarasan FigCraft + state & test

Tanggal: 2026-12-02
Status: Disetujui

## Intent

Halaman Spot sudah fungsional (pencarian, filter kategori, urutan terdekat) tetapi tampilannya masih generik. Selaraskan dengan frame `Spot` dan `Spot Dark` di FigCraft, mengikuti pola polish halaman About, tanpa mengubah perilaku atau kontrak.

## Approaches

- **1. Polish penuh sesuai desain — dipilih.** Susun header/list agar cocok dengan frame; fungsionalitas tetap.
- 2. Restyle minimal dengan judul/count dipertahankan — ditolak, masih menyimpang dari frame.
- 3. Bangun ulang dengan komponen baru — ditolak, `PoiCard` dan `BottomNav` sudah sesuai.

Permintaan tambahan: state loading/error beserta test, dan preview dev-only agar state bisa dilihat di UI.

## Goals

- Header `bg-accent` 124px, `rounded-b-[32px]`, padding 15: search 50px (ikon, placeholder, tombol X) + chip filter.
- Chip aktif `accent-soft` berbentuk pill dengan border; chip nonaktif `bg-surface/20` dengan teks muted; gap 10px; fade kiri/kanan pada scroll horizontal.
- Page `bg-surface-raised`; list `px/py-[15px] gap-[12px]`; kartu tetap `PoiCard`.
- Layout app-shell: root `h-dvh overflow-hidden`; Home hero ikut scroll di dalam kontainer; header Spot/About overlay `absolute` dengan `pt` konten sesuai tinggi header; konten tengah `overflow-y-auto overscroll-none`; BottomNav tetap; body tidak ikut scroll.
- Hapus `h1` "Spot" dan baris hitungan — keduanya tidak ada di desain.
- i18n: perbarui `spot.search` di empat bahasa, tambah `spot.clear` untuk aria-label; parity tetap.
- Loading: header tetap tampil (search + skeleton chip saat kategori belum tersedia) + 3 kartu skeleton, `aria-hidden="true"`, mengikuti `Home — Loading & Error States` di FigCraft.
- Error: `role="alert"`, pakai ulang `home.loadError*` + `common.retry`; retry me-refetch kedua query.
- Preview dev-only: `/spot?state=loading|network|server|generic`, memakai simulasi yang sama dengan HomePage di `api/client.ts`.
- Test: `src/pages/SpotPage.test.tsx` untuk render, query, clear, kategori, fallback geolokasi, loading, error, preview.

## Non-goals / Anti-goals

- Backend, API, schema, rute, geofence.
- Perubahan `PoiCard`, `BottomNav`, komponen bersama, dependency baru.
- Judul dan hitungan versi lama.

## Constraints

- React 19 + TypeScript + Vite 8, Tailwind v4 + CSS custom properties (token FigCraft).
- 4 bahasa: `id`, `en`, `cn`, `jp`; kunci i18n harus tetap sejajar.
- Mobile-first (baseline 360px), container `max-w-[800px]`.
- `npm test`, `npm run lint`, `npm run build` hijau dari `app/frontend`.
- Conventional commits; branch fitur di-PR ke `development`.

## Yang tersisa untuk implementer

- Eksekusi rencana di `docs/plans/2026-12-02-spot-page.md` dengan TDD.
