# Image Lightbox Audit Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tutup 9 gap audit image lightbox dan tambahkan animasi slide saat foto berganti.

**Architecture:** Animasi slide ditaruh di wrapper baru di atas `lightbox-zoomable` supaya `transform` pan/zoom tidak bertabrakan. Preload foto tetangga memakai util `poiImageUrl` yang sudah ada. Perbaikan modal/gesture tetap di komponen yang sama.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library, Tailwind v4, CSS keyframes.

**Spec:** `docs/specs/2026-12-06-image-lightbox-design.md`

## Global Constraints

- Tanpa dependency baru. Tanpa perubahan API/DB.
- Empat bahasa tetap; tidak ada key i18n baru.
- `prefers-reduced-motion: reduce` mematikan animasi.
- Komponen tetap satu file; test di file yang sudah ada.

## Review Focus

- Animasi tidak boleh menimpa pan/zoom (`transform` inner tetap).
- Preload tidak boleh memuat saat index di ujung (0 / terakhir).
- Jari ke-3 tidak boleh memicu swipe/tap.
- Klik setelah swipe tidak boleh menutup dialog.
- Scroll html+body kembali ke nilai semula saat ditutup.

---

### Task 1: Slide animation and neighbor preload

**Files:**
- Modify: `app/frontend/src/components/ImageLightbox.tsx`
- Modify: `app/frontend/src/index.css`
- Test: `app/frontend/src/components/ImageLightbox.test.tsx`

**Interfaces:**
- Produces: `data-testid="lightbox-slide"` wrapper with `data-direction="next" | "prev"` and class `animate-lightbox-next` / `animate-lightbox-prev`.

- [ ] **Step 1: Write the failing tests**

```tsx
it('menganimasikan foto berikutnya dari kanan', () => {
  renderLightbox()
  fireEvent.click(screen.getByRole('button', { name: 'Foto berikutnya' }))
  expect(screen.getByTestId('lightbox-slide')).toHaveAttribute('data-direction', 'next')
  expect(screen.getByTestId('lightbox-slide').className).toContain('animate-lightbox-next')
})

it('menganimasikan foto sebelumnya dari kiri', () => {
  renderLightbox({ initialIndex: 2 })
  fireEvent.click(screen.getByRole('button', { name: 'Foto sebelumnya' }))
  expect(screen.getByTestId('lightbox-slide')).toHaveAttribute('data-direction', 'prev')
  expect(screen.getByTestId('lightbox-slide').className).toContain('animate-lightbox-prev')
})

it('memuat foto tetangga lebih awal', () => {
  const srcs: string[] = []
  vi.stubGlobal('Image', class { set src(value: string) { srcs.push(value) } })
  renderLightbox()
  expect(srcs).toContain('/assets/poi/a/2-a.webp')
  fireEvent.click(screen.getByRole('button', { name: 'Foto berikutnya' }))
  expect(srcs).toContain('/assets/poi/a/3-a.webp')
  expect(srcs).toContain('/assets/poi/a/1-a.webp')
  vi.unstubAllGlobals()
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd app/frontend && npx vitest run src/components/ImageLightbox.test.tsx`
Expected: FAIL — no `lightbox-slide`, no preload.

- [ ] **Step 3: Implement**

- `direction` state (`'next' | 'prev'`), set in `goTo` from `delta` sign.
- Wrap `lightbox-zoomable` in `<div data-testid="lightbox-slide" key={index} data-direction={direction} className={direction === 'next' ? 'animate-lightbox-next' : 'animate-lightbox-prev'} ...>` with `h-full w-full flex items-center justify-center`.
- `useEffect` on `[index, identifier, names]`: for `index-1` and `index+1` in range, `const image = new Image(); image.src = poiImageUrl(identifier, names[i], 'large')`.
- Add keyframes and classes to `index.css`; add both classes to the reduced-motion block.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd app/frontend && npx vitest run src/components/ImageLightbox.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/frontend/src/components/ImageLightbox.tsx app/frontend/src/components/ImageLightbox.test.tsx app/frontend/src/index.css
git commit -m "feat: slide animation and neighbor preload for the lightbox"
```

### Task 2: Modal and gesture gap fixes

**Files:**
- Modify: `app/frontend/src/components/ImageLightbox.tsx`
- Test: `app/frontend/src/components/ImageLightbox.test.tsx`

**Interfaces:**
- Consumes: Task 1 wrapper unchanged.
- Produces: header/footer close on empty-area tap; `html` scroll lock; 3rd pointer ignored; memoized `goTo`.

- [ ] **Step 1: Write the failing tests**

```tsx
it('tap area kosong header dan footer menutup dialog', () => {
  const { onClose } = renderLightbox()
  fireEvent.click(screen.getByTestId('lightbox-header'))
  fireEvent.click(screen.getByTestId('lightbox-footer'))
  expect(onClose).toHaveBeenCalledTimes(2)
})

it('mengunci html dan body lalu melepasnya', () => {
  const { unmount } = renderLightbox()
  expect(document.documentElement.style.overflow).toBe('hidden')
  unmount()
  expect(document.documentElement.style.overflow).toBe('')
})

it('mengabaikan jari ketiga saat pinch', () => {
  renderLightbox()
  const el = zoomable()
  pointer(el, 'pointerDown', 1, 100, 100)
  pointer(el, 'pointerDown', 2, 200, 100)
  pointer(el, 'pointerDown', 3, 300, 300)
  pointer(el, 'pointerMove', 3, 500, 500)
  expect(el.style.transform).toContain('scale(1)')
})

it('mengembalikan fokus ke dialog saat fokus jatuh ke body', () => {
  renderLightbox()
  document.body.focus()
  fireEvent.click(screen.getByRole('button', { name: 'Foto berikutnya' }))
  expect(screen.getByRole('dialog')).toHaveFocus()
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd app/frontend && npx vitest run src/components/ImageLightbox.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement**

- `data-testid="lightbox-header"` / `lightbox-footer`; `onClick` with `event.target === event.currentTarget` → `onClose()`.
- Scroll lock: save/restore `document.documentElement.style.overflow` alongside body.
- Third pointer: after adding to the map, if `size > 2` delete it and return; pinch move requires `size === 2`.
- Focus effect on `[index, transform.scale]`: if activeElement is body/outside dialog, focus the dialog.
- `goTo` → `useCallback` with `[index, names.length]`; document keydown effect deps `[goTo, onClose]`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd app/frontend && npx vitest run src/components/ImageLightbox.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/frontend/src/components/ImageLightbox.tsx app/frontend/src/components/ImageLightbox.test.tsx
git commit -m "fix: close header/footer taps, lock html scroll, ignore extra pointers"
```

### Task 3: Missing regression tests

**Files:**
- Test: `app/frontend/src/components/ImageLightbox.test.tsx`

- [ ] **Step 1: Add the tests**

```tsx
it('panah kiri dan kanan berpindah foto', () => {
  renderLightbox()
  fireEvent.keyDown(document, { key: 'ArrowRight' })
  expect(screen.getByText('2 / 3')).toBeInTheDocument()
  fireEvent.keyDown(document, { key: 'ArrowLeft' })
  expect(screen.getByText('1 / 3')).toBeInTheDocument()
})

it('galeri satu foto menonaktifkan kedua panah', () => {
  renderLightbox({ names: ['1-a'], initialIndex: 0 })
  expect(screen.getByText('1 / 1')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Foto sebelumnya' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Foto berikutnya' })).toBeDisabled()
})

it('klik setelah swipe tidak menutup dialog', () => {
  const { onClose } = renderLightbox()
  const el = zoomable()
  pointer(el, 'pointerDown', 1, 200, 100)
  pointer(el, 'pointerMove', 1, 120, 100)
  pointer(el, 'pointerUp', 1, 120, 100)
  fireEvent.click(el)
  expect(onClose).not.toHaveBeenCalled()
  expect(screen.getByText('2 / 3')).toBeInTheDocument()
})

it('mengumumkan counter ke pembaca layar', () => {
  renderLightbox()
  expect(screen.getByTestId('lightbox-counter')).toHaveAttribute('aria-live', 'polite')
})
```

- [ ] **Step 2: Run tests**

Run: `cd app/frontend && npx vitest run src/components/ImageLightbox.test.tsx`
Expected: PASS (tests pin existing behavior).

- [ ] **Step 3: Manual browser check**

Run `npm run dev`, open a POI → Galeri, verify: slide direction, pinching with three fingers, header/footer tap, Escape, reduced-motion (DevTools emulation). Record the result in the ledger.

### Task 4: Sync documentation

**Files:**
- Modify: `AGENTS.md`
- Modify: `docs/plans/2026-12-06-image-lightbox.md`
- Modify: `docs/specs/2026-12-06-image-lightbox-design.md`

- [ ] **Step 1: Update `AGENTS.md`** — current test count, one sentence that the lightbox uses the root 1600px WebP and lives in `components/ImageLightbox.tsx`.
- [ ] **Step 2: Update the plan key names** — `detail.lightboxPrev` etc → `common.previous`, `common.next`, `common.zoomIn`, `common.zoomOut`, `common.close`.
- [ ] **Step 3: Update the spec** — additive zoom step (1 → 2.5 → 4), backdrop coverage (header/footer/stage/letterbox), slide animation + reduced motion, neighbor preload, static 1600px note.
- [ ] **Step 4: Verify and commit**

Run: `cd app/frontend && npm test -- --run && npm run lint && npm run build`
Run: `cd app/backend && go test ./...`
Expected: green.

```bash
git add AGENTS.md docs/plans/2026-12-06-image-lightbox.md docs/specs/2026-12-06-image-lightbox-design.md
git commit -m "docs: sync the lightbox audit fixes"
```
