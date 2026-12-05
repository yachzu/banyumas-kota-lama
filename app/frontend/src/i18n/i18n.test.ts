import { describe, expect, it } from 'vitest'
import cn from './cn.json'
import en from './en.json'
import id from './id.json'
import jp from './jp.json'

const dictionaries = { id, en, cn, jp }

function flatten(node: unknown, prefix = '', out: Record<string, string> = {}) {
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === 'object') flatten(value, path, out)
    else out[path] = String(value)
  }
  return out
}

const flat = Object.fromEntries(
  Object.entries(dictionaries).map(([lang, dict]) => [lang, flatten(dict)]),
) as Record<keyof typeof dictionaries, Record<string, string>>

const keys = Object.keys(flat.id).sort()
const placeholders = (value: string) =>
  [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join(',')

describe('i18n', () => {
  it('memakai set key yang sama di semua bahasa', () => {
    for (const [lang, dict] of Object.entries(flat)) {
      expect(Object.keys(dict).sort(), lang).toEqual(keys)
    }
  })

  it('tidak menyisakan nilai kosong', () => {
    for (const [lang, dict] of Object.entries(flat)) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim(), `${lang}.${key}`).not.toBe('')
      }
    }
  })

  it('memakai placeholder yang sama per key', () => {
    for (const key of keys) {
      const expected = placeholders(flat.id[key])
      for (const lang of ['en', 'cn', 'jp'] as const) {
        expect(placeholders(flat[lang][key]), `${lang}.${key}`).toBe(expected)
      }
    }
  })
})
