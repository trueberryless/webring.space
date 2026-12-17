import { expect, test } from './fixtures'
import { serveAppview } from './data'

test.beforeEach(async ({ page }) => {
  await serveAppview(page)
})

for (const path of ['/', '/settings', '/login', '/translations', '/developers']) {
  test(`${path} fits a phone without horizontal scrolling`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('main')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
}

test('phones get a bottom navigation instead of the footer', async ({ page }) => {
  await page.goto('/')
  const nav = page.locator('[data-bottom-nav]')
  await expect(nav).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Explore' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('contentinfo')).toBeHidden()
})

test('a ring page fits a phone', async ({ page }) => {
  await page.goto('/login')
  await page.locator('[data-bottom-nav]').getByRole('link', { name: 'Explore' }).click()
  await page.getByRole('link', { name: /Cozy personal sites/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
