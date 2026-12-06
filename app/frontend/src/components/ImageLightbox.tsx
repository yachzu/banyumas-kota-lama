import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useI18n } from '../i18n'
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

// Fullscreen photo viewer for the gallery grid. The hero already shows a wide
// crop, so only the thumbnails open this.
export function ImageLightbox({ names, identifier, initialIndex, title, onClose }: Props) {
  const { t } = useI18n()
  const dialog = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(initialIndex)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.focus()
    return () => previous?.focus?.()
  }, [])

  useEffect(() => {
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
    }
  }, [])

  const step = (delta: number) =>
    setIndex((current) => Math.min(names.length - 1, Math.max(0, current + delta)))

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key === 'ArrowLeft') {
      step(-1)
      return
    }
    if (event.key === 'ArrowRight') {
      step(1)
      return
    }
    if (event.key !== 'Tab' || !dialog.current) return
    const focusable = Array.from(
      dialog.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    )
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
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
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0" />
      <header className="relative z-10 flex items-center justify-between px-5 pt-5">
        <span data-testid="lightbox-counter" className="text-sm font-medium tabular-nums">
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
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-4 pb-5 pt-3">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={index === 0}
          aria-label={t('common.previous')}
          className="absolute left-3 z-10 flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white/10 disabled:opacity-30"
        >
          <ChevronLeft size={28} aria-hidden="true" />
        </button>
        <div data-testid="lightbox-image" className="h-full w-full max-w-[1000px]">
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
        <button
          type="button"
          onClick={() => step(1)}
          disabled={index === names.length - 1}
          aria-label={t('common.next')}
          className="absolute right-3 z-10 flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white/10 disabled:opacity-30"
        >
          <ChevronRight size={28} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
