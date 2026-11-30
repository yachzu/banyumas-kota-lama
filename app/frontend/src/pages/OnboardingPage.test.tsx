import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { I18nProvider } from '../i18n'
import { OnboardingPage } from './OnboardingPage'

describe('OnboardingPage', () => {
  it("selects a language and starts the tour", () => {
    localStorage.clear()
    render(
      <MemoryRouter>
        <I18nProvider>
          <OnboardingPage />
        </I18nProvider>
      </MemoryRouter>,
    )

    const indonesia = screen.getByRole('button', { name: 'Indonesia' })
    expect(indonesia.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'English' }))
    expect(screen.getByRole('button', { name: 'English' }).getAttribute('aria-pressed')).toBe('true')
    expect(localStorage.getItem('langPreference')).toBe('en')

    fireEvent.click(screen.getByRole('button', { name: 'Start exploring' }))
    expect(localStorage.getItem('onboarded')).toBe('true')
  })
})
