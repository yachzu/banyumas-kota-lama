import { useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'

// ponytail: mouse-only drag; touch keeps its native momentum and scroll-snap.
// Without it a desktop mouse cannot move an overflow-x rail at all.
export function useDragScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)

  const onPointerDown = (event: ReactPointerEvent<T>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    drag.current = { x: event.clientX, left: ref.current?.scrollLeft ?? 0, moved: false }
  }

  const onPointerMove = (event: ReactPointerEvent<T>) => {
    const state = drag.current
    const element = ref.current
    if (!state || !element) return
    const dx = event.clientX - state.x
    if (!state.moved && Math.abs(dx) < 4) return
    if (!state.moved) {
      element.setPointerCapture?.(event.pointerId)
      // Scroll-smooth + mandatory snap make a 1:1 drag feel sticky.
      element.style.scrollBehavior = 'auto'
      element.style.scrollSnapType = 'none'
    }
    state.moved = true
    element.scrollLeft = state.left - dx
    event.preventDefault()
  }

  const onPointerUp = () => {
    const element = ref.current
    if (element) {
      element.style.scrollBehavior = ''
      element.style.scrollSnapType = ''
    }
    // Click fires before timers, so this only clears state when no click follows.
    window.setTimeout(() => {
      drag.current = null
    }, 0)
  }

  const onClickCapture = (event: ReactMouseEvent<T>) => {
    if (!drag.current?.moved) return
    event.preventDefault()
    event.stopPropagation()
    drag.current = null
  }

  return { ref, onPointerDown, onPointerMove, onPointerUp, onClickCapture }
}
