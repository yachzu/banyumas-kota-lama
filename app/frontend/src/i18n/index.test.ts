import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import cn from './cn.json'
import en from './en.json'
import id from './id.json'
import jp from './jp.json'
import { I18nProvider, useI18n } from './index'

function keySet(value: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof child === 'object' && child !== null
      ? keySet(child as Record<string, unknown>, path)
      : [path]
  })
}

describe('t', () => {
  it('mengganti placeholder dengan nilai yang diberikan', () => {
    localStorage.clear()
    const { result } = renderHook(() => useI18n(), { wrapper: I18nProvider })
    expect(result.current.t('home.nextPhase', { n: 5, phase: 'Penjelajah' })).toBe(
      'Kunjungi 5 situs yang belum pernah dikunjungi untuk mencapai tahap Penjelajah.',
    )
  })

  it('memiliki himpunan kunci yang sama di empat bahasa', () => {
    const baseline = keySet(id as Record<string, unknown>).sort()
    expect(keySet(en as Record<string, unknown>).sort()).toEqual(baseline)
    expect(keySet(cn as Record<string, unknown>).sort()).toEqual(baseline)
    expect(keySet(jp as Record<string, unknown>).sort()).toEqual(baseline)
  })
})
