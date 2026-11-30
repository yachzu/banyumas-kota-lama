import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import Topography from './Topography'

describe('Topography', () => {
  it('renders its container', () => {
    render(<Topography />)
    expect(screen.getByTestId('topography')).toBeInTheDocument()
  })

  it('degrades gracefully without WebGL (jsdom has no WebGL context)', () => {
    // jsdom cannot create a WebGL context: the component must render an
    // empty container instead of throwing, leaving the CSS fallback visible.
    const { container, unmount } = render(<Topography animated={false} />)
    expect(container.querySelector('canvas')).toBeNull()
    expect(() => unmount()).not.toThrow()
  })
})
