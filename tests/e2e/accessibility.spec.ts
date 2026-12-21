import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { serveAppview } from './data'
import { expect, test } from './fixtures'

async function seriousViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
}

for (const path of [
  '/',
  '/login',
  '/settings',
  '/settings?tab=appearance',
  '/settings?tab=data',
  '/translations',
  '/terms',
  '/privacy',
  '/developers',
  '/does-not-exist',
]) {
  test(`${path} has no serious violations`, async ({ page }) => {
    await serveAppview(page)
    await page.goto(path)
    await expect(page.getByRole('main')).toBeVisible()
    await page.waitForTimeout(300)
    expect(await seriousViolations(page)).toEqual([])
  })
}

test('a ring page has no serious violations in dark mode', async ({ page }) => {
  await serveAppview(page)
  await page.goto('/login')
  await page.getByRole('link', { name: 'Explore' }).first().click()
  await page.getByRole('link', { name: /Cozy personal sites/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('button', { name: /Switch to dark mode/ }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.waitForTimeout(300)
  expect(await seriousViolations(page)).toEqual([])
})

for (const path of ['/', '/login', '/settings', '/settings?tab=appearance', '/developers']) {
  test(`${path} has no serious violations in arabic`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'webring-locale', value: 'ar', url: String(baseURL) }])
    await serveAppview(page)
    await page.goto(path)
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('main')).toBeVisible()
    await page.waitForTimeout(300)
    expect(await seriousViolations(page)).toEqual([])
  })
}
