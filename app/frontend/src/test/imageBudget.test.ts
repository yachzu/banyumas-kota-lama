import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// Guards the generated web assets: no variant may sneak in a full-size camera
// file again. Run `npm run images` to regenerate.
const ROOT = path.resolve('public/assets/poi')
const BUDGET_KB: Record<string, number> = {
  root: 650,
  thumbnails: 100,
  cover: 80,
  'carousel-image': 400,
}

function walk(dir: string, out: string[] = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

const files = walk(ROOT)
const variantOf = (file: string) => {
  const rel = path.relative(ROOT, file).split(path.sep)
  return rel.length === 1 ? 'root' : rel[0]
}

describe('aset gambar', () => {
  it('ada dan semuanya webp', () => {
    expect(files.length).toBeGreaterThan(0)
    expect(files.filter((f) => !f.endsWith('.webp'))).toEqual([])
  })

  it(`tidak ada file di atas budget per varian`, () => {
    const over = files
      .map((file) => ({ file: path.relative(ROOT, file), variant: variantOf(file), kb: fs.statSync(file).size / 1024 }))
      .filter(({ variant, kb }) => kb > BUDGET_KB[variant])
      .map(({ file, variant, kb }) => `${file} ${Math.round(kb)}KB > ${BUDGET_KB[variant]}KB (${variant})`)
    expect(over).toEqual([])
  })

  it('setiap situs punya cover nomor 1', () => {
    if (!fs.existsSync(ROOT)) return
    for (const site of fs.readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory())) {
      expect(fs.existsSync(path.join(ROOT, site.name, 'cover', `1-${site.name}.webp`)), site.name).toBe(true)
    }
  })
})
