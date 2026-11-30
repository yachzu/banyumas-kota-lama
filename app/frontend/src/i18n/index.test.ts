import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { I18nProvider, useI18n } from './index'

describe('t', () => {
  it('mengganti placeholder dengan nilai yang diberikan', () => {
    localStorage.clear()
    const { result } = renderHook(() => useI18n(), { wrapper: I18nProvider })
    expect(result.current.t('home.nextPhase', { n: 5, phase: 'Penjelajah' })).toBe(
      'Kunjungi 5 situs yang belum pernah dikunjungi untuk mencapai tahap Penjelajah.',
    )
  })
})
