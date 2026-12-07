import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 360, height: 640 } })

test('onboarding bisa discroll sampai tombol mulai', async ({ page }) => {
  await page.goto('/onboarding')

  const start = page.getByRole('button', { name: 'Mulai jelajah' })
  await expect(start).toBeVisible()
  await expect(start).not.toBeInViewport()

  await page.mouse.move(180, 320)
  await page.mouse.wheel(0, 400)

  await expect(start).toBeInViewport()
})
