import { describe, expect, it } from 'vitest'
import en from '../i18n/en.json'
import { siteName } from './siteName'

function translator() {
  return (key: string) => {
    const value = key
      .split('.')
      .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], en)
    return typeof value === 'string' ? value : key
  }
}

describe('siteName', () => {
  it('menerjemahkan nama situs yang dikenal', () => {
    expect(
      siteName({ identifier: 'kota-lama-banyumas', nama: 'Kota Lama Banyumas' }, translator()),
    ).toBe('Banyumas Old Town')
  })

  it('memakai nama tersimpan untuk situs yang belum diterjemahkan', () => {
    expect(siteName({ identifier: 'situs-baru', nama: 'Situs Baru' }, translator())).toBe(
      'Situs Baru',
    )
  })
})
