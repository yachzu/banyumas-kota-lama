import { describe, expect, it } from 'vitest'
import en from '../i18n/en.json'
import { kategoriName } from './kategori'

const t = (key: string) => {
  const value = key
    .split('.')
    .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], en)
  return typeof value === 'string' ? value : key
}

describe('kategoriName', () => {
  it('menerjemahkan kategori yang dikenal', () => {
    expect(kategoriName('Tempat Ibadah', t)).toBe('Place of Worship')
    expect(kategoriName('UMKM & Kuliner', t)).toBe('Local Business & Culinary')
  })

  it('memakai nama asli untuk kategori yang belum diterjemahkan', () => {
    expect(kategoriName('Kategori Baru', t)).toBe('Kategori Baru')
  })
})
