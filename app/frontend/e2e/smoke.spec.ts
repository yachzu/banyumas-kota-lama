import { expect, test, type Page } from '@playwright/test'

const poi = {
  id: 'sumur-mas',
  identifier: 'sumur-mas',
  nama: 'Sumur Mas',
  kategori: { id: 1, nama: 'Kawasan Bersejarah' },
  latitude: -7.5221,
  longitude: 109.2951,
  galeri_urls: ['1-sumur-mas', '2-sumur-mas'],
  metadata: {},
  like_count: 12,
  liked_by_me: false,
}

// The smoke test must not need Postgres or ORS, so every API call is fulfilled
// from the same fixture the unit tests use.
async function mockApi(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/api/v1/poi') {
      return route.fulfill({ json: { data: [poi], meta: { total: 1 } } })
    }
    if (pathname === '/api/v1/kategori') {
      return route.fulfill({
        json: { data: [{ id: 1, nama: 'Kawasan Bersejarah' }], meta: { total: 1 } },
      })
    }
    if (pathname === '/api/v1/poi/sumur-mas') {
      return route.fulfill({ json: { data: poi, meta: { total: 1 } } })
    }
    if (pathname === '/api/v1/poi/sumur-mas/narasi') {
      return route.fulfill({
        json: {
          poi_identifier: 'sumur-mas',
          bahasa: 'id',
          teks_narasi: 'Narasi uji.',
          audio_url: '',
        },
      })
    }
    return route.fulfill({ status: 404, json: { message: 'not found' } })
  })
}

test('home → detail → galeri → lightbox', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('onboarded', 'true'))
  await mockApi(page)

  await page.goto('/home')
  await expect(page.getByText('Sumur Mas').first()).toBeVisible()

  await page.goto('/poi/sumur-mas')
  await expect(page.getByRole('heading', { name: 'Sumur Mas' })).toBeVisible()

  await page.getByRole('button', { name: 'Galeri' }).click()
  const thumbs = page.getByTestId('gallery-thumb')
  await expect(thumbs).toHaveCount(2)
  await thumbs.first().click()

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(page.getByText('1 / 2')).toBeVisible()

  await page.getByRole('button', { name: 'Foto berikutnya' }).click()
  await expect(page.getByText('2 / 2')).toBeVisible()

  await page.getByRole('button', { name: 'Tutup' }).click()
  await expect(dialog).toBeHidden()
})
