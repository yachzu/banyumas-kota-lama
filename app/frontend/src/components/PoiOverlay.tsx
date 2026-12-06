import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  /**
   * `photo` = dark scrim so white text reads on any photo.
   * `placeholder` = light panel for the broken/empty image state, where a dark
   * block would look like a rendering bug.
   */
  tone?: 'photo' | 'placeholder'
  /** Extra layout classes (spacing/gap) for the caller's content. */
  className?: string
}

const SHELL: Record<NonNullable<Props['tone']>, string> = {
  photo:
    'bg-[linear-gradient(to_top,rgba(0,0,0,0.75),rgba(0,0,0,0.45)_45%,rgba(0,0,0,0))] px-5 pb-5 pt-14 text-white',
  placeholder:
    'rounded-t-[24px] bg-surface px-5 pb-5 pt-4 text-ink shadow-[0_-2px_12px_rgba(0,0,0,0.06)]',
}

// Text block at the bottom of a POI image. Shared by the detail hero and the
// popular card so the two cannot drift.
export function PoiOverlay({ children, tone = 'photo', className = '' }: Props) {
  return (
    <div
      data-testid="poi-overlay"
      data-tone={tone}
      className={`absolute inset-x-0 bottom-0 ${SHELL[tone]} ${className}`}
    >
      {children}
    </div>
  )
}
