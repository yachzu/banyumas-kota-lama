import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useDragScroll } from './useDragScroll'

const onCardClick = vi.fn()

function Rail() {
  const drag = useDragScroll<HTMLDivElement>()
  return (
    <div data-testid="rail" {...drag}>
      <button type="button" onClick={onCardClick}>
        card
      </button>
    </div>
  )
}

function renderRail() {
  render(<Rail />)
  const rail = screen.getByTestId('rail')
  let left = 0
  Object.defineProperty(rail, 'scrollLeft', {
    get: () => left,
    set: (value: number) => {
      left = value
    },
    configurable: true,
  })
  return { rail, left: () => left }
}

afterEach(() => {
  cleanup()
  onCardClick.mockClear()
})

describe('useDragScroll', () => {
  it('menggeser rail saat mouse di-drag', () => {
    const { rail, left } = renderRail()
    fireEvent.pointerDown(rail, { pointerType: 'mouse', button: 0, clientX: 200 })
    fireEvent.pointerMove(rail, { pointerType: 'mouse', clientX: 150 })
    expect(left()).toBe(50)
  })

  it('mengabaikan drag sentuh', () => {
    const { rail, left } = renderRail()
    fireEvent.pointerDown(rail, { pointerType: 'touch', button: 0, clientX: 200 })
    fireEvent.pointerMove(rail, { pointerType: 'touch', clientX: 150 })
    expect(left()).toBe(0)
  })

  it('menahan klik kartu setelah drag', () => {
    const { rail } = renderRail()
    fireEvent.pointerDown(rail, { pointerType: 'mouse', button: 0, clientX: 200 })
    fireEvent.pointerMove(rail, { pointerType: 'mouse', clientX: 150 })
    fireEvent.pointerUp(rail, { pointerType: 'mouse' })
    fireEvent.click(screen.getByText('card'))
    expect(onCardClick).not.toHaveBeenCalled()
  })

  it('meneruskan klik biasa', () => {
    const { rail } = renderRail()
    fireEvent.pointerDown(rail, { pointerType: 'mouse', button: 0, clientX: 200 })
    fireEvent.pointerUp(rail, { pointerType: 'mouse' })
    fireEvent.click(screen.getByText('card'))
    expect(onCardClick).toHaveBeenCalled()
  })
})
