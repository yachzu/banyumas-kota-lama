import fs from 'node:fs/promises'
import path from 'node:path'
import lighthouse from 'lighthouse'
import * as chromeLauncher from 'chrome-launcher'

const url = process.argv[2]
if (!url) {
  console.error('usage: npm run lighthouse -- <url>')
  process.exit(2)
}

// Lighthouse 12+ removed the PWA category; installability is checked manually.
const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-sandbox'] })
try {
  const result = await lighthouse(url, {
    port: chrome.port,
    output: ['json', 'html'],
    logLevel: 'error',
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
  })
  const dir = path.resolve('lighthouse-report')
  await fs.mkdir(dir, { recursive: true })
  const [json, html] = result.report
  await fs.writeFile(path.join(dir, 'report.json'), json)
  await fs.writeFile(path.join(dir, 'report.html'), html)
  for (const [id, category] of Object.entries(result.lhr.categories)) {
    console.log(`${id}: ${Math.round(category.score * 100)}`)
  }
  console.log(`report: ${dir}`)
} finally {
  await chrome.kill()
}
