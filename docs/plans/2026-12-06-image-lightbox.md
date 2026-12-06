# Image Lightbox Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengetuk thumbnail di tab Galeri membuka penampil foto fullscreen dengan zoom/pan dan navigasi.

**Architecture:** Satu komponen `ImageLightbox` memegang dialog, navigasi, dan state zoom. `PoiDetailPage` hanya mengirim daftar basename + index awal. `PoiImage` dipakai ulang dengan `variant="large"`.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library, lucide-react, Tailwind v4.

**Spec:** `docs/specs/2026-12-06-image-lightbox-design.md`

## Global Constraints

- Empat bahasa: `id`, `en`, `cn`, `jp`; key baru harus lengkap di keempat file.
- Aset WebP dari `public/assets/poi/`, tanpa konversi runtime.
- Modal mengikuti pola `MapDrawer`/`WarningModal`: `role="dialog"`, `aria-modal="true"`, focus trap, ESC, backdrop.
- Navigasi berhenti di ujung (tombol disabled), tidak wrap.
- Zoom: `MIN=1`, `MAX=4`, `DOUBLE_TAP=2.5`, `STEP=1.5`.
- Tanpa dependency baru. Tanpa `docs/superpowers/` (AGENTS.md).

## Review Focus

- Thumb rusak diketuk → lightbox menampilkan ikon rusak, tidak crash.
- Pindah foto saat zoom → skala kembali 1×.
- Drag saat skala 1× tidak menggeser gambar.
- Pan di-clamp agar foto tidak keluar frame.
- ESC/backdrop menutup dan melepas body scroll lock.

---

### Task 1: ImageLightbox shell

**Files:**
- Create: `app/frontend/src/components/ImageLightbox.tsx`
- Test: `app/frontend/src/components/ImageLightbox.test.tsx`

**Interfaces:**
- Consumes: `PoiImage` (`identifier`, `basename`, `variant="large"`, `alt`, `className`), `useI18n`.
- Produces: `ImageLightbox({ names, identifier, initialIndex, title, onClose })`

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/ImageLightbox.test.tsx
render(<ImageLightbox names={['1-a', '2-a', '3-a']} identifier="a" initialIndex={0} title="Situs" onClose={onClose} />)

expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')
expect(screen.getByTestId('lightbox-image').querySelector('img')).toHaveAttribute('src', '/assets/poi/a/1-a.webp')
expect(screen.getByText('1 / 3')).toBeInTheDocument()
expect(screen.getByRole('button', { name: 'lightboxPrev' })).toBeDisabled()
fireEvent.click(screen.getByRole('button', { name: 'lightboxNext' }))
expect(screen.getByText('2 / 3')).toBeInTheDocument()
fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
expect(onClose).toHaveBeenCalled()
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd app/frontend && npx vitest run src/components/ImageLightbox.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the shell**

Render `fixed inset-0 z-[60] bg-black/95` dialog with focus trap + ESC + scroll lock, header counter `{index+1} / {names.length}` and close button, `PoiImage variant="large"` inside `data-testid="lightbox-image"`, prev/next buttons disabled at the ends, arrow-key navigation. Reset index when `initialIndex` changes.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd app/frontend && npx vitest run src/components/ImageLightbox.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/frontend/src/components/ImageLightbox.tsx app/frontend/src/components/ImageLightbox.test.tsx
git commit -m "feat: add image lightbox dialog"
```

### Task 2: Zoom and pan

**Files:**
- Modify: `app/frontend/src/components/ImageLightbox.tsx`
- Test: `app/frontend/src/components/ImageLightbox.test.tsx`

**Interfaces:**
- Consumes: `ImageLightbox` from Task 1.
- Produces: `data-testid="lightbox-zoomable"` element carrying `style.transform`; buttons `lightboxZoomIn` / `lightboxZoomOut`.

- [ ] **Step 1: Write the failing tests**

```tsx
fireEvent.click(screen.getByRole('button', { name: 'lightboxZoomIn' }))
expect(zoomable()).toHaveStyle({ transform: 'translate(0px, 0px) scale(1.5)' })

// clamp
for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: 'lightboxZoomIn' }))
expect(zoomable().style.transform).toContain('scale(4)')

// reset on next
fireEvent.click(screen.getByRole('button', { name: 'lightboxNext' }))
expect(zoomable().style.transform).toBe('translate(0px, 0px) scale(1)')
```

Plus: double-tap toggles 2.5 and back to 1; pointer drag at scale 1 leaves translate 0; pan at scale 2 changes translate; pinch with two pointers increases scale.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd app/frontend && npx vitest run src/components/ImageLightbox.test.tsx`
Expected: FAIL — no zoom controls.

- [ ] **Step 3: Implement zoom/pan**

Local hook in the same file: pointer map, pinch distance/centroid, double-tap (two taps ≤ 300 ms) toggles `1 ↔ 2.5`, `+`/`−` step 1.5 clamped to `[1, 4]`, single-pointer drag pans only when scale > 1, translation clamped to `±(offsetWidth/2)*(scale-1)` (comment `ponytail:` — `object-contain` makes this an approximation), `touch-none` on the zoomable area, reset on index change and close. Swipe-to-navigate only at scale 1.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd app/frontend && npx vitest run src/components/ImageLightbox.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/frontend/src/components/ImageLightbox.tsx app/frontend/src/components/ImageLightbox.test.tsx
git commit -m "feat: add custom zoom and pan to the image lightbox"
```

### Task 3: Wire gallery thumbnails and i18n

**Files:**
- Modify: `app/frontend/src/pages/PoiDetailPage.tsx`
- Modify: `app/frontend/src/i18n/id.json`, `en.json`, `cn.json`, `jp.json`
- Test: `app/frontend/src/pages/PoiDetailPage.test.tsx`

**Interfaces:**
- Consumes: `ImageLightbox` from Tasks 1–2.
- Produces: thumbnails are `<button aria-label="{site name} {n}">`; new i18n keys `detail.lightboxPrev`, `detail.lightboxNext`, `detail.lightboxZoomIn`, `detail.lightboxZoomOut`.

- [ ] **Step 1: Write the failing test**

```tsx
fireEvent.click(screen.getAllByTestId('gallery-thumb')[1])
expect(screen.getByRole('dialog')).toBeInTheDocument()
expect(screen.getByText('2 / 6')).toBeInTheDocument()
```

Also: `?state=image-error` still opens the dialog and the lightbox image has `data-state="error"`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd app/frontend && npx vitest run src/pages/PoiDetailPage.test.tsx`
Expected: FAIL — no dialog.

- [ ] **Step 3: Implement wiring + i18n**

Add `data-testid="gallery-thumb"` buttons around each `PoiImage`, state `lightboxIndex: number | null`, render `ImageLightbox` with `names={poi.galeri_urls}`. Add the four keys to every language file.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd app/frontend && npm test -- --run && npm run lint && npm run build`
Expected: all green.

- [ ] **Step 5: Commit**

```bash
git add app/frontend/src/pages/PoiDetailPage.tsx app/frontend/src/pages/PoiDetailPage.test.tsx app/frontend/src/i18n
git commit -m "feat: open gallery thumbnails in the image lightbox"
```

### Task 4: Spec and final verification

**Files:**
- Create: `docs/specs/2026-12-06-image-lightbox-design.md`

- [ ] **Step 1: Write the spec** — intent, trigger (gallery thumbnails only), zoom model, navigation stops at ends, accessibility, non-goals (no hero trigger, no dependency).
- [ ] **Step 2: Run the full verification**

Run: `cd app/frontend && npm test -- --run && npm run lint && npm run build`
Run: `cd app/backend && go test ./...`
Expected: all green.

- [ ] **Step 3: Commit**

```bash
git add docs/specs/2026-12-06-image-lightbox-design.md docs/plans/2026-12-06-image-lightbox.md
git commit -m "docs: record the image lightbox design"
```
