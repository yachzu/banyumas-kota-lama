// Generate web-sized WebP assets for the POI photos.
//
// Source: a folder of <identifier>/ with the raw crops (outside the repo).
// Output: public/assets/poi/<identifier>/{,thumbnails,cover,carousel-image}/*.webp
//
// Usage: npm run images -- --src ~/Downloads/banyumas-kota-lama-picture [--force]
//
// Files are skipped when the output is newer than the source, so re-running
// after dropping in a few new crops only processes those.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'

const root = path.resolve(import.meta.dirname, '..')
const outRoot = path.join(root, 'public/assets/poi')
const args = process.argv.slice(2)
const srcArg = args[args.indexOf('--src') + 1]
const force = args.includes('--force')
const srcRoot = path.resolve(srcArg && !srcArg.startsWith('--') ? srcArg : path.join(os.homedir(), 'Downloads/banyumas-kota-lama-picture'))

// One row per slot: where it comes from, where it goes, its max size.
const VARIANTS = [
  { dir: 'thumbnails', size: 480, fit: 'cover' },
  { dir: 'cover', size: 400, fit: 'cover' },
  { dir: 'carousel-image', size: [1200, 900], fit: 'cover' },
  { dir: '', size: 1600, fit: 'inside' }, // large: full-frame for the zoom overlay
]

const listFiles = (dir) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile()).sort() : []

if (!fs.existsSync(srcRoot)) {
  console.error(`sumber tidak ditemukan: ${srcRoot}`)
  process.exit(1)
}

const sites = fs.readdirSync(srcRoot).filter((d) => fs.statSync(path.join(srcRoot, d)).isDirectory()).sort()
let written = 0
let skipped = 0
const totals = {}
const failures = []

for (const site of sites) {
  let siteBytes = 0
  for (const variant of VARIANTS) {
    const inDir = path.join(srcRoot, site, variant.dir)
    const outDir = path.join(outRoot, site, variant.dir)
    const sources = listFiles(inDir)
    if (!sources.length) continue
    fs.mkdirSync(outDir, { recursive: true })

    for (const file of sources) {
      const stem = path.basename(file, path.extname(file))
      const out = path.join(outDir, `${stem}.webp`)
      if (!force && fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(path.join(inDir, file)).mtimeMs) {
        skipped++
        siteBytes += fs.statSync(out).size
        continue
      }
      await sharp(path.join(inDir, file), { failOn: 'none' })
        .rotate()
        .resize(...(Array.isArray(variant.size) ? variant.size : [variant.size, variant.size]), {
          fit: variant.fit,
          withoutEnlargement: true,
        })
        .webp({ quality: 80, effort: 4 })
        .toFile(out)
        .catch((error) => {
          // ponytail: some camera JPEGs carry stray bytes; keep going and report.
          failures.push(`${site}/${variant.dir || 'root'}/${file}: ${error.message}`)
        })
      written++
      if (fs.existsSync(out)) siteBytes += fs.statSync(out).size
    }
  }
  totals[site] = siteBytes
  console.log(`${site.padEnd(32)} ${(siteBytes / 1048576).toFixed(2)} MB`)
}

const totalBytes = Object.values(totals).reduce((a, b) => a + b, 0)
console.log(`\n${sites.length} situs · ${written} ditulis · ${skipped} dilewati · total ${(totalBytes / 1048576).toFixed(1)} MB`)
if (failures.length) {
  console.error(`\n${failures.length} file gagal:`)
  failures.forEach((f) => console.error('  ' + f))
  process.exitCode = 1
}
