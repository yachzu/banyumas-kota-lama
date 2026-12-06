import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  /** Extra layout classes (spacing/gap) for the caller's content. */
  className?: string
}

// Text block at the bottom of a POI image. A dark scrim keeps the white text
// readable on any photo, which a light gradient could not guarantee.
// Shared by the detail hero and the popular card.
export function PoiOverlay({ children, className = '' }: Props) {
  return (
    <div
      data-testid="poi-overlay"
      className={`absolute inset-x-0 bottom-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.75),rgba(0,0,0,0.45)_45%,rgba(0,0,0,0))] px-5 pb-5 pt-14 text-white ${className}`}
    >
      {children}
    </div>
  )
}
