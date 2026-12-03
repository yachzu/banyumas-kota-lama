# Map States Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Samakan `MapPage` dengan empat frame FigCraft (idle, search, drawer, notifikasi) plus dua modal peringatan lokasi, lengkap dengan animasi CSS tanpa dependency baru.

> **Catatan snapshot (3 Des 2026):** rencana ini adalah versi awal. Selama implementasi, mode peek diganti `RouteBar`, tombol CTA menjadi 40px, rute dimulai dari `origin` pengguna, dan marker memakai kelas CSS stateful. State final ada di `docs/specs/2026-12-02-map-states-design.md`.

**Architecture:** `MapPage` menjadi orkestrator: peta Leaflet full-bleed + lapisan overlay absolute (pill pencarian, tombol mengambang, drawer, notifikasi, modal). Tiga komponen baru menampung UI yang berdiri sendiri (`MapDrawer`, `WarningModal`, `NotificationCard`); `GeofenceToast` memakai ulang `NotificationCard`. Semua animasi berupa keyframes di `src/index.css`.

**Tech Stack:** React 19, TypeScript, Vite 8, Tailwind v4, Leaflet, TanStack Query, lucide-react, Web Audio API, Vitest + Testing Library.

**Spec:** `docs/specs/2026-12-02-map-states-design.md`

## Global Constraints

- React 19 + TypeScript + Vite 8; Tailwind v4 dengan token `src/styles/tokens.css` (`surface`, `surface-raised`, `ink`, `muted`, `line`, `accent`, `accent-soft`, `danger`, `radius-control` 14, `radius-card` 24).
- Empat bahasa `id`, `en`, `cn`, `jp` — semua kunci hadir di keempat file.
- Tanpa dependency baru; tanpa perubahan backend/API/schema; tanpa perubahan `BottomNav`, `PoiCard`, `PoiDetailPage`.
- Mobile-first baseline 360px; `BottomNav` tetap 64px (frame 75px tidak diikuti).
- Perintah verifikasi dari `app/frontend`: `npm test`, `npm run lint`, `npm run build`.
- Conventional commits; branch `feat/map-states`, PR ke `development`. **Selesai:** branch di-merge fast-forward ke `development` pada 3 Desember 2026.

## Review Focus

- Tap di luar sheet saat rute aktif harus menghentikan rute, bukan menyisakan polyline yatim — Task 3 test 4.
- Sheet tanpa tombol close: swipe <80px harus kembali ke posisi semula, bukan menutup — Task 2 test 4.
- Pencarian tanpa hasil tidak boleh membuat peta kosong tanpa penjelasan — Task 1 test 5.
- Izin lokasi ditolak tidak boleh diam-diam memakai fallback POI untuk rute — Task 3 test 5.
- Notifikasi harus tetap tampil di halaman lain dan tidak dobel saat drawer terbuka — Task 4 test 2.

---

### Task 1: Peta full-bleed, tombol mengambang, pill pencarian, animasi dasar, i18n

**Files:**
- Modify: `app/frontend/src/pages/MapPage.tsx`
- Modify: `app/frontend/src/index.css`
- Modify: `app/frontend/src/i18n/id.json`, `en.json`, `cn.json`, `jp.json`
- Test: `app/frontend/src/pages/MapPage.test.tsx` (baru)

**Interfaces:**
- Consumes: `usePOI()`, `useGeolocation()` (`{lat,lng,accuracy,error,retry}`), `useI18n().t`, `FormatDistance`, `BottomNav`, `useSearchParams()`.
- Produces: halaman `/map` dengan `role="search"`-pill bernama `t('map.search')`, tombol `t('map.locate')` dan `t('map.openSearch')`, tombol tutup `t('map.close')`, serta kelas animasi `animate-pill-in/out`, `animate-buttons-in/out`. Task 2–4 menambah lapisan di file yang sama.

- [ ] **Step 1: Tulis test yang gagal — kerangka + idle + search**

```tsx
// MapPage.test.tsx
const markerHandlers: Record<string, () => void> = {}
vi.mock('leaflet', () => {
  const map = () => ({
    setView: () => mapInstance, addLayer() {}, fitBounds() {}, flyTo() {},
    remove() {}, on() {},
  })
  ...
})
```

Mock Leaflet harus menyediakan `map`, `tileLayer`, `layerGroup` (`clearLayers`, `addLayer`), `marker` (`bindPopup`, `on`, `getElement`), `divIcon`, `polyline` (`addTo`, `getBounds`, `remove`), `circleMarker`, `latLngBounds`. `L.marker()` mencatat handler `click` per identifier agar test bisa memicunya.

Test yang harus ada:
1. idle → tombol `Temukan lokasi saya` + `Cari situs` tampil, tidak ada searchbox, `BottomNav` tampil.
2. tap cari → `searchbox` bernama `Cari situs…` tampil, tombol kanan hilang, `aria-hidden` tetap benar.
3. X / `Tutup` menutup pill dan memunculkan tombol kanan lagi.
4. mengetik `sumur` memfilter marker (mock `marker` dipanggil 1× setelah query).
5. query tanpa hasil → teks `Tidak ada situs cocok`.

- [ ] **Step 2: Jalankan test dan pastikan gagal pada tempat yang benar**

Run: `cd app/frontend && npm test -- src/pages/MapPage.test.tsx`
Expected: FAIL pada assertion searchbox/tombol, bukan error import.

- [ ] **Step 3: Tambah kunci i18n di empat file**

`map.close` (Tutup/Close/关闭/閉じる), `map.searchEmpty` (Tidak ada situs cocok/No matching sites/Tidak ada situs cocok…), `map.locate` (Temukan lokasi saya/Find my location/定位我/現在地を表示), `map.startJourney`, `map.detail`, `map.playAudio`, `map.pauseAudio`, `map.notifEnter` (`{nama}`), `map.focusedLocationTitle/Body`, `map.routeOffTitle/Body`. Teks id mengikuti desain apa adanya; en/cn/jp terjemahan setara.

- [ ] **Step 4: Tambah keyframes di `index.css`**

`sheet-in` (translateY 100%→0, 260ms `cubic-bezier(.32,.72,0,1)`), `sheet-out` (200ms), `pill-in` (translateY -120%→0 + fade 200ms), `pill-out` (160ms), `slide-in-right` (translateX 120%→0 + fade 160ms), `slide-out-right` (160ms), `modal-in` (scale .96→1 + translateY 4px→0 + fade 180ms), `modal-out` (140ms), `notice-in` (translateY -12px→0 + fade 200ms), `notice-out` (160ms), `marker-pop` (scale 1→1.15), `route-in` (fade 300ms), `locate-spin`. Kelas `.animate-*` masing-masing. Tambah blok `@media (prefers-reduced-motion: reduce)` yang menyetel `animation-duration: 1ms` untuk semua kelas di atas (agar `animationend` tetap terpanggil) dan menghapus `animation-iteration-count` spinner.

- [ ] **Step 5: Tulis ulang layout `MapPage.tsx`**

- Root: `flex h-dvh flex-col overflow-hidden bg-surface`; isi: `<div className="relative min-h-0 flex-1">` berisi `<div ref={container} className="absolute inset-0" />`.
- Tombol kanan: `<div className="absolute right-[15px] top-[15px] z-20 flex flex-col gap-[10px]">`, dua tombol `h-[50px] w-[50px] rounded-pill border border-line bg-surface-raised`, ikon `Search`/`LocateFixed` size 24 `text-muted`, `aria-label` dari i18n. Saat `searchOpen`, wrapper memakai `animate-slide-out-right` + `pointer-events-none` (test memakai `queryByRole` sehingga harus `hidden`/unmount setelah animasi — gunakan `searchOpen &&` untuk unmount dan animasi hanya saat transisi).
- Pill: `absolute inset-x-[15px] top-[15px] z-30 flex h-[50px] items-center gap-[10px] rounded-[16px] border border-line bg-surface px-[16px]`; ikon `Search` 20 muted; `<input type="search" aria-label={t('map.search')} role="searchbox" ...>`; tombol X `aria-label={t('map.close')}`.
- Catcher: bila `searchOpen`, `<button aria-label={t('map.close')} className="absolute inset-0 z-10" onClick={close} />` di bawah pill.
- Marker: `L.divIcon({ className: '', html: '<span class="map-dot"></span>', iconSize: [28,28], iconAnchor: [14,14] })`; klik → `setSelected(poi.identifier)`.
- Filter: `query.trim()` mencocokkan `poi.nama`, dipakai untuk isi ulang `layerGroup`.
- `map-dot` di `index.css`: 28×28, `background: var(--accent)`, `border: 3px solid var(--surface)`, `border-radius: 999px`, `box-shadow`; `.map-dot--active` menambah `animation: marker-pop 150ms`.
- Empty hint: bila `query.trim()` dan hasil 0 → `absolute left-[15px] right-[15px] top-[75px] z-20 rounded-[12px] border border-line bg-surface px-[15px] py-[10px] text-xs text-muted`.

- [ ] **Step 6: Jalankan test hingga hijau**

Run: `cd app/frontend && npm test -- src/pages/MapPage.test.tsx`
Expected: PASS (5 test).

- [ ] **Step 7: Commit**

```bash
git add app/frontend/src/pages/MapPage.tsx app/frontend/src/pages/MapPage.test.tsx app/frontend/src/index.css app/frontend/src/i18n/*.json
git commit -m "feat(map): full-bleed map with floating search and locate"
```

---

### Task 2: Bottom drawer (full/peek, swipe, audio, detail)

**Files:**
- Create: `app/frontend/src/components/map/MapDrawer.tsx`
- Modify: `app/frontend/src/pages/MapPage.tsx`
- Test: `app/frontend/src/pages/MapPage.test.tsx`

**Interfaces:**
- Consumes: `useNarasi(identifier, lang)`, `useI18n().t`, `formatDistance`, `distanceMeters`, `POI`, `Lang`.
- Produces: `MapDrawer({ poi, distanceM, mode, closing, onExpand, onClose, onStartJourney })` dengan `mode: 'full' | 'peek'`; `role="dialog"` + `aria-labelledby` judul. Task 3 memanggil `onStartJourney`.

- [ ] **Step 1: Tulis test yang gagal**

Test: marker diklik → sheet memuat kategori, nama, tombol `Detail situs` (`href=/poi/<id>`), tombol `Mulai perjalanan`, tombol `Putar audio`; tap `Detail situs` bukan bagian dari test (link). Swipe: `fireEvent.pointerDown/pointerUp` pada sheet dengan `clientY` turun 120 → `Tutup` (sheet hilang). Swipe 40 → sheet tetap ada.

- [ ] **Step 2: Jalankan test dan pastikan gagal**

Run: `cd app/frontend && npm test -- src/pages/MapPage.test.tsx`
Expected: FAIL karena belum ada sheet.

- [ ] **Step 3: Implementasi `MapDrawer.tsx`**

- Root: `absolute inset-x-0 bottom-0 z-30 flex flex-col gap-[10px] overflow-hidden rounded-t-[24px] border border-line bg-surface px-[15px] pb-[10px] pt-[10px]` + `animate-sheet-in` / `animate-sheet-out` saat `closing`; `mode === 'peek'` → `h-[90px]`.
- Drag: `onPointerDown` menyimpan `clientY` + `setPointerCapture`; `onPointerMove` menyetel `style.transform = translateY(dy)` untuk `dy > 0`; `onPointerUp`: `dy > 80` → `onClose()`, selain itu reset transform. `touch-action: none` pada root.
- Grabber: `mx-auto h-[3px] w-[50px] rounded-pill bg-muted/50`.
- Gambar: `h-[250px] w-full rounded-[14px] object-cover`, fallback `bg-danger`; disembunyikan di mode peek.
- Kategori `text-xs font-medium text-muted`; judul `truncate font-heading text-[20px] font-medium text-ink`; meta `flex gap-[5px] text-xs text-muted` dengan `RouteArrowRight`/`Timer` 16.
- Play: `useNarasi(poi.identifier, lang)`; `<audio ref hidden>`; tombol 45×45 `rounded-pill bg-accent` dengan `Play`/`Pause` size 24 `text-ink`, `aria-label` `map.playAudio`/`map.pauseAudio`.
- Deskripsi: `line-clamp-6 text-xs leading-[14px] text-ink` dari `narasi?.teks_narasi || ''`; sembunyikan bila kosong.
- CTA: baris `flex gap-[10px]`; "Mulai perjalanan" `h-[35px] rounded-control bg-accent-soft px-[10px] text-sm font-medium` + ikon `Navigation` 20; "Detail situs" `Link` ke `/poi/:identifier` `bg-surface-raised`.
- Peek: klik root (bukan tombol) memanggil `onExpand()`.

- [ ] **Step 4: Hubungkan di `MapPage`**

`const selectedPOI = ...`; render `MapDrawer` bila `selected`; `closing` state + `onAnimationEnd` → `setSelected(null)`; catcher `z-10` saat sheet terbuka memanggil `onClose` (mulai animasi keluar).

- [ ] **Step 5: Jalankan test hingga hijau**

Run: `cd app/frontend && npm test -- src/pages/MapPage.test.tsx`
Expected: PASS (8 test).

- [ ] **Step 6: Commit**

```bash
git add app/frontend/src/components/map/MapDrawer.tsx app/frontend/src/pages/MapPage.tsx app/frontend/src/pages/MapPage.test.tsx
git commit -m "feat(map): bottom drawer with peek, swipe and audio"
```

---

### Task 3: Rute dari CTA, fitBounds, modal peringatan

**Files:**
- Create: `app/frontend/src/components/WarningModal.tsx`
- Modify: `app/frontend/src/pages/MapPage.tsx`
- Test: `app/frontend/src/pages/MapPage.test.tsx`

**Interfaces:**
- Consumes: `useRute(identifiers)` (`Envelope<Rute>`, aktif bila ≥2 identifier), `nearestPOIs`, `WarningModal({ icon, title, body, onClose })`.
- Produces: `routeIds` lokal (`string[]`), `modal: 'focused' | 'route' | null`; `WarningModal` dipakai dua kali.

- [ ] **Step 1: Tulis test yang gagal**

1. GPS ada + CTA → `useRute` dipanggil dengan `[originTerdekat, selected]` dan sheet menjadi 90px (`data-mode="peek"`).
2. GPS ada + CTA → `map.fitBounds` dipanggil (spy mock).
3. GPS ditolak + CTA → dialog `role="dialog"` bernama `map.routeOffTitle`, `useRute` tidak dipanggil.
4. Tutup sheet → `routeIds` kosong, polyline `remove()` dipanggil (mock).
5. GPS ditolak + tombol locate → dialog `map.focusedLocationTitle`.
6. GPS ada + locate → `map.flyTo` dipanggil.

- [ ] **Step 2: Jalankan test dan pastikan gagal**

Run: `cd app/frontend && npm test -- src/pages/MapPage.test.tsx`
Expected: FAIL pada `useRute`/dialog.

- [ ] **Step 3: Implementasi `WarningModal.tsx`**

`fixed inset-0 z-50 grid place-items-center px-4` dengan scrim `bg-black/40` + `animate-fade-in`; kartu `flex w-full max-w-[325px] flex-col items-center gap-[25px] rounded-card border border-line bg-surface px-[25px] py-[20px] text-center` + `animate-modal-in`; ikon `size={80}` (lucide `MapPinOff`/`RouteOff`); judul `font-heading text-[20px] font-medium`; body `text-xs font-medium text-muted`. Klik scrim → `onClose`; tombol scrim memakai `aria-label={t('map.close')}`. `role="dialog" aria-modal="true" aria-labelledby`.

- [ ] **Step 4: Implementasi alur rute di `MapPage`**

- Hapus efek rute otomatis `origin && selected`. `origin` = `nearestPOIs(pois, lat, lng).find(p => p.identifier !== selected)?.identifier`.
- `routeIds`: `?poi=` (≥2) → itu; selain itu `started ? [origin, selected] : []`, `started` state di-set `onStartJourney`.
- `onStartJourney`: bila `geo.error === 'denied'` atau `!geo.lat` → `setModal('route')`; bila `!origin` → tidak melakukan apa-apa; selain itu `setStarted(true)` + sheet `peek`.
- Polyline: `L.polyline(points, { color: '#CDB26A', weight: 4, className: 'animate-route-in' })`; `fitBounds` = `L.latLngBounds([...points, [lat,lng], [poi.lat, poi.lng]])` dengan `paddingTopLeft: [24, 90]`, `paddingBottomRight: [24, 114]`.
- Locate: `geo.error` → `setModal('focused')`; `geo.lat` ada → `map.flyTo([lat,lng], 17)`.
- Tutup sheet → `setSelected(null)`, `setStarted(false)`, `routeIds` kosong.

- [ ] **Step 5: Jalankan test hingga hijau**

Run: `cd app/frontend && npm test -- src/pages/MapPage.test.tsx`
Expected: PASS (14 test).

- [ ] **Step 6: Commit**

```bash
git add app/frontend/src/components/WarningModal.tsx app/frontend/src/pages/MapPage.tsx app/frontend/src/pages/MapPage.test.tsx
git commit -m "feat(map): start journey route with fit bounds and warning modals"
```

---

### Task 4: Notifikasi geofence 5 detik + bunyi

**Files:**
- Create: `app/frontend/src/components/NotificationCard.tsx`
- Create: `app/frontend/src/utils/chime.ts`
- Modify: `app/frontend/src/components/GeofenceToast.tsx`
- Modify: `app/frontend/src/hooks/useGeofence.ts`
- Test: `app/frontend/src/components/GeofenceToast.test.tsx` (baru)

**Interfaces:**
- Consumes: `useGeofence()` → sekarang mengembalikan `string | null` berisi **nama situs**.
- Produces: `NotificationCard({ text })` presentational; `GeofenceToast` menampilkan kartu 5000ms dengan animasi masuk/keluar.

- [ ] **Step 1: Tulis test yang gagal**

Mock `useGeofence` mengembalikan `'Alun-Alun Banyumas'` → teks `Anda sedang berada di kawasan Alun-Alun Banyumas` tampil dalam `role="status"`; setelah `vi.advanceTimersByTime(5000)` + `animationEnd` elemen hilang. Mock `null` → tidak ada apa pun.

- [ ] **Step 2: Jalankan test dan pastikan gagal**

Run: `cd app/frontend && npm test -- src/components/GeofenceToast.test.tsx`
Expected: FAIL karena teks lama `Anda memasuki …`.

- [ ] **Step 3: Implementasi**

- `useGeofence`: `TOAST_MS = 5000`; `setToast(match.properties.nama || identifier)`; panggil `playChime()` tepat setelah `setToast`.
- `utils/chime.ts`: `playChime()` membuat `AudioContext` sekali (modul-level `let ctx`), dua `OscillatorNode` (`sine` 880Hz 120ms lalu 1174Hz 140ms) dengan `GainNode` 0.15, seluruhnya dalam `try/catch` — gagal berarti senyap.
- `NotificationCard`: wrapper `fixed inset-x-0 top-[15px] z-40 mx-auto w-full max-w-[402px] px-[20px]` + kartu `flex min-h-[56px] items-center gap-[15px] rounded-[16px] border border-line bg-surface px-[15px] py-[10px] shadow-lg` + `Bell` 24 + `text-sm font-medium text-ink`, `role="status"`.
- `GeofenceToast`: simpan `shown` + `leaving`; saat teks berubah non-null → tampil `animate-notice-in`; saat teks null → `animate-notice-out` lalu unmount di `onAnimationEnd`.

- [ ] **Step 4: Jalankan test hingga hijau**

Run: `cd app/frontend && npm test -- src/components/GeofenceToast.test.tsx`
Expected: PASS (2 test).

- [ ] **Step 5: Commit**

```bash
git add app/frontend/src/components/NotificationCard.tsx app/frontend/src/utils/chime.ts app/frontend/src/components/GeofenceToast.tsx app/frontend/src/hooks/useGeofence.ts app/frontend/src/components/GeofenceToast.test.tsx
git commit -m "feat(map): geofence notification card with chime"
```

---

### Task 5: Preview dev-only + verifikasi penuh

**Files:**
- Modify: `app/frontend/src/pages/MapPage.tsx`
- Test: `app/frontend/src/pages/MapPage.test.tsx`

**Interfaces:**
- Produces: `/map?state=search|drawer|peek|notif|focused|routeoff` untuk QA tanpa GPS.

- [ ] **Step 1: Tulis test yang gagal**

`/map?state=search` → searchbox terbuka; `?state=drawer` → sheet POI pertama tampil; `?state=notif` → `NotificationCard` berisi `map.notifEnter`; `?state=focused` → dialog focused.

- [ ] **Step 2: Implementasi preview**

Baca `state` dari `useSearchParams()` satu kali (`const preview = searchParams.get('state')`), jadikan nilai awal `searchOpen`/`selected`/`modal`, dan render `NotificationCard` statis untuk `state=notif`.

- [ ] **Step 3: Jalankan seluruh verifikasi**

Run: `cd app/frontend && npm test && npm run lint && npm run build`
Expected: semua hijau; tidak ada warning `react-hooks/exhaustive-deps` baru.

- [ ] **Step 4: Commit**

```bash
git add app/frontend/src/pages/MapPage.tsx app/frontend/src/pages/MapPage.test.tsx
git commit -m "feat(map): add dev preview states"
```
