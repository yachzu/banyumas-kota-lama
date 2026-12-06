import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useI18n } from '../i18n'
import { poiImageUrl } from '../utils/poiImage'
import { PoiImage } from './PoiImage'

type Props = {
  /** Gallery basenames, in display order. */
  names: string[]
  identifier: string
  initialIndex: number
  /** Site name, used for the dialog label and the image alt text. */
  title: string
  onClose: () => void
}

type Transform = { scale: number; x: number; y: number }

const IDENTITY: Transform = { scale: 1, x: 0, y: 0 }
const MIN_SCALE = 1
const MAX_SCALE = 4
const STEP = 1.5
const DOUBLE_TAP_SCALE = 2.5
const DOUBLE_TAP_MS = 300
const TAP_SLOP = 10
const SWIPE_DISTANCE = 50

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

// Fullscreen photo viewer for the gallery grid. The hero already shows a wide
// crop, so only the thumbnails open this.
export function ImageLightbox({ names, identifier, initialIndex, title, onClose }: Props) {
  const { t } = useI18n()
  const dialog = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(initialIndex)
  const [direction, setDirection] = useState<'next' | 'prev'>('next')
  const [animate, setAnimate] = useState(false)
  const [transform, setTransform] = useState<Transform>(IDENTITY)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{
    distance: number
    scale: number
    x: number
    y: number
    centerX: number
    centerY: number
  } | null>(null)
  const drag = useRef<{ startX: number; startY: number; x: number; y: number } | null>(null)
  const lastTap = useRef(0)
  const suppressClick = useRef(false)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.focus()
    // A disabled control (next on the last photo, + at 4x) drops focus to the
    // body; pull it back so Escape and Tab keep working.
    const guard = (event: FocusEvent) => {
      if (dialog.current && !dialog.current.contains(event.target as Node)) dialog.current.focus()
    }
    document.addEventListener('focusin', guard)
    return () => {
      document.removeEventListener('focusin', guard)
      previous?.focus?.()
    }
  }, [])

  useEffect(() => {
    const overflow = document.body.style.overflow
    const rootOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      document.documentElement.style.overflow = rootOverflow
    }
  }, [])

  // ponytail: the translation limit uses the box size, not the letterboxed
  // photo rect, so a zoomed portrait can still show a little empty edge.
  // Measure the img rect instead if that ever matters.
  const bounds = (scale: number) => {
    const width = surface.current?.clientWidth || window.innerWidth
    const height = surface.current?.clientHeight || window.innerHeight
    return { x: (width / 2) * (scale - 1), y: (height / 2) * (scale - 1) }
  }

  const clamped = (next: Transform): Transform => {
    const max = bounds(next.scale)
    return {
      scale: next.scale,
      x: clamp(next.x, -max.x, max.x),
      y: clamp(next.y, -max.y, max.y),
    }
  }

  const goTo = useCallback(
    (delta: number) => {
      const next = clamp(index + delta, 0, names.length - 1)
      if (next === index) return
      setDirection(delta > 0 ? 'next' : 'prev')
      setAnimate(true)
      setIndex(next)
      setTransform(IDENTITY)
      pointers.current.clear()
      pinch.current = null
      drag.current = null
    },
    [index, names.length],
  )

  // Warm the neighbouring 1600px files so a swipe does not always start from
  // a skeleton. Browsers dedupe against the <img> that follows.
  useEffect(() => {
    for (const neighbour of [index - 1, index + 1]) {
      if (neighbour < 0 || neighbour >= names.length) continue
      const image = new Image()
      image.src = poiImageUrl(identifier, names[neighbour], 'large')
    }
  }, [index, identifier, names])

  // A disabled control can drop focus to <body> without a focusin event.
  // Recover when the photo or zoom changes so keyboard use stays inside.
  useEffect(() => {
    const active = document.activeElement
    if (!dialog.current) return
    if (!active || active === document.body || !dialog.current.contains(active)) dialog.current.focus()
  }, [index, transform.scale])

  // Escape and arrows live on the document: after a focused button becomes
  // disabled, keyboard events no longer reach the dialog.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      } else if (event.key === 'ArrowLeft') {
        goTo(-1)
      } else if (event.key === 'ArrowRight') {
        goTo(1)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [goTo, onClose])

  const zoomBy = (factor: number) =>
    setTransform((current) => {
      const scale = clamp(current.scale + factor, MIN_SCALE, MAX_SCALE)
      if (scale === current.scale) return current
      const ratio = scale / current.scale
      return clamped({ scale, x: current.x * ratio, y: current.y * ratio })
    })

  const toggleZoom = (clientX: number, clientY: number) => {
    if (transform.scale > 1) {
      setTransform(IDENTITY)
      return
    }
    const rect = surface.current?.getBoundingClientRect()
    const cx = rect ? clientX - rect.left - rect.width / 2 : 0
    const cy = rect ? clientY - rect.top - rect.height / 2 : 0
    setTransform(
      clamped({
        scale: DOUBLE_TAP_SCALE,
        x: -cx * (DOUBLE_TAP_SCALE - 1),
        y: -cy * (DOUBLE_TAP_SCALE - 1),
      }),
    )
  }

  const startPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    suppressClick.current = false
    event.currentTarget.setPointerCapture?.(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    // A third finger is ignored: letting it set `drag` would make its lift
    // look like a swipe or a tap.
    if (pointers.current.size > 2) {
      pointers.current.delete(event.pointerId)
      return
    }
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const rect = surface.current?.getBoundingClientRect()
      pinch.current = {
        distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        scale: transform.scale,
        x: transform.x,
        y: transform.y,
        centerX: (a.x + b.x) / 2 - (rect?.left ?? 0) - (rect?.width ?? 0) / 2 + transform.x,
        centerY: (a.y + b.y) / 2 - (rect?.top ?? 0) - (rect?.height ?? 0) / 2 + transform.y,
      }
      drag.current = null
      return
    }
    drag.current = { startX: event.clientX, startY: event.clientY, x: transform.x, y: transform.y }
  }

  const movePointer = (event: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1
      const scale = clamp((pinch.current.scale * distance) / pinch.current.distance, MIN_SCALE, MAX_SCALE)
      const ratio = scale / pinch.current.scale
      setTransform(
        clamped({
          scale,
          x: pinch.current.centerX - (pinch.current.centerX - pinch.current.x) * ratio,
          y: pinch.current.centerY - (pinch.current.centerY - pinch.current.y) * ratio,
        }),
      )
      return
    }
    if (!drag.current || transform.scale <= 1) return
    const dx = event.clientX - drag.current.startX
    const dy = event.clientY - drag.current.startY
    setTransform(clamped({ scale: transform.scale, x: drag.current.x + dx, y: drag.current.y + dy }))
  }

  const endPointer = (event: PointerEvent<HTMLDivElement>) => {
    // `pointers` follows the finger for pinch; it is overwritten on every move,
    // so the swipe/tap origin must come from `drag`, which is set once on down.
    const start = drag.current
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    drag.current = null
    if (!start) return
    const dx = event.clientX - start.startX
    const dy = event.clientY - start.startY
    if (transform.scale === 1 && Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dy) < 40) {
      // A swipe also emits a click at the release point; swallow it so it does
      // not count as a backdrop tap. The next pointerdown clears any leftover.
      suppressClick.current = true
      goTo(dx > 0 ? -1 : 1)
      return
    }
    if (Math.hypot(dx, dy) >= TAP_SLOP) {
      // A mouse drag emits a click too; it must not count as a backdrop tap.
      suppressClick.current = true
      return
    }
    const now = Date.now()
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0
      toggleZoom(event.clientX, event.clientY)
    } else {
      lastTap.current = now
    }
  }

  const cancelPointer = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    drag.current = null
  }

  // Tap outside the rendered photo closes. object-contain does not expose the
  // photo rect, so derive it from the natural size; the element box is larger
  // than the visible photo when the aspect ratios differ.
  const onSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    if (transform.scale !== 1) return
    if (event.target === event.currentTarget) {
      onClose()
      return
    }
    const img = event.currentTarget.querySelector('img')
    if (!img?.naturalWidth || !img.naturalHeight) return
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight)
    const width = img.naturalWidth * ratio
    const height = img.naturalHeight * ratio
    const left = rect.left + (rect.width - width) / 2
    const top = rect.top + (rect.height - height) / 2
    const inside =
      event.clientX >= left &&
      event.clientX <= left + width &&
      event.clientY >= top &&
      event.clientY <= top + height
    if (!inside) onClose()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab' || !dialog.current) return
    const focusable = Array.from(
      dialog.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    )
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const active = document.activeElement
    const outside = active === dialog.current || !dialog.current.contains(active)
    if (event.shiftKey && (active === first || outside)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (active === last || outside)) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-[60] flex flex-col bg-black/95 text-white outline-none"
    >
      <header
        data-testid="lightbox-header"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
        className="relative z-10 flex items-center justify-between px-5 pt-5"
      >
        <span data-testid="lightbox-counter" aria-live="polite" className="text-sm font-medium tabular-nums">
          {index + 1} / {names.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white/10"
        >
          <X size={24} aria-hidden="true" />
        </button>
      </header>
      <div
        data-testid="lightbox-stage"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
        className="relative z-10 flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 pb-2 pt-3"
      >
        <button
          type="button"
          onClick={() => goTo(-1)}
          disabled={index === 0}
          aria-label={t('common.previous')}
          className="absolute left-3 z-10 flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white/10 disabled:opacity-30"
        >
          <ChevronLeft size={28} aria-hidden="true" />
        </button>
        <div
          key={index}
          data-testid="lightbox-slide"
          data-direction={direction}
          className={`pointer-events-none flex h-full w-full items-center justify-center ${
            animate ? (direction === 'next' ? 'animate-lightbox-next' : 'animate-lightbox-prev') : ''
          }`}
        >
          <div
            ref={surface}
            data-testid="lightbox-zoomable"
            onPointerDown={startPointer}
            onPointerMove={movePointer}
            onPointerUp={endPointer}
            onPointerCancel={cancelPointer}
            onClick={onSurfaceClick}
            onDragStart={(event) => event.preventDefault()}
            className="pointer-events-auto h-full w-full max-w-[1000px] touch-none select-none"
            style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})` }}
          >
            <div data-testid="lightbox-image" className="h-full w-full">
              <PoiImage
                identifier={identifier}
                basename={names[index] ?? ''}
                variant="large"
                fit="contain"
                alt={`${title} ${index + 1}`}
                loading="eager"
                fetchPriority="high"
                className="h-full w-full"
                fill="bg-transparent"
                iconTone="text-white/70"
                iconSize={40}
              />
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => goTo(1)}
          disabled={index === names.length - 1}
          aria-label={t('common.next')}
          className="absolute right-3 z-10 flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white/10 disabled:opacity-30"
        >
          <ChevronRight size={28} aria-hidden="true" />
        </button>
      </div>
      <div
        data-testid="lightbox-footer"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
        className="relative z-10 flex items-center justify-center gap-2 pb-5"
      >
        <button
          type="button"
          onClick={() => zoomBy(-STEP)}
          disabled={transform.scale === MIN_SCALE}
          aria-label={t('common.zoomOut')}
          className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white/10 disabled:opacity-30"
        >
          <ZoomOut size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(STEP)}
          disabled={transform.scale === MAX_SCALE}
          aria-label={t('common.zoomIn')}
          className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white/10 disabled:opacity-30"
        >
          <ZoomIn size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
