import { expect, test } from './fixtures'
import { serveAppview } from './data'

test.beforeEach(async ({ page }) => {
  await serveAppview(page)
})

for (const path of [
  '/',
  '/settings',
  '/settings?tab=appearance',
  '/settings?tab=data',
  '/login',
  '/translations',
  '/developers',
]) {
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

test('signed out, the my webrings tab opens sign in and stays highlighted', async ({ page }) => {
  await page.goto('/')
  const tab = page.locator('[data-bottom-nav]').getByRole('link', { name: 'My webrings' })
  await tab.click()
  await expect(page).toHaveURL(/\/login\?redirect=(%2F|\/)me$/)
  await expect(tab).toHaveAttribute('aria-current', 'page')
})

test('a ring page fits a phone', async ({ page }) => {
  await page.goto('/login')
  await page.locator('[data-bottom-nav]').getByRole('link', { name: 'Explore' }).click()
  await page.getByRole('link', { name: /Cozy personal sites/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('dark mode shows the page on its night sky', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('main')).toBeVisible()
})

test('the background animations can be paused', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Pause animations' }).click()
  await expect(page.locator('html')).toHaveClass(/motion-paused/)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Play animations' })).toBeVisible()
})

test('a right-to-left language flips the page and still fits a phone', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'webring-locale', value: 'ar', url: String(baseURL) }])
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('menus open right to left in a right-to-left language', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'webring-locale', value: 'ar', url: String(baseURL) }])
  await page.goto('/settings')
  await page.getByRole('button', { name: /العربية/ }).click()
  await expect(page.getByRole('menu')).toHaveAttribute('dir', 'rtl')
})

test('code reads left to right inside right-to-left text', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'webring-locale', value: 'ar', url: String(baseURL) }])
  await page.goto('/developers')
  const code = page.getByText('GET /api/rings', { exact: true })
  await expect(code).toHaveCSS('direction', 'ltr')
  await expect(code).toHaveCSS('unicode-bidi', 'isolate')
})

test('the arcade font covers polish letters', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'webring-locale', value: 'pl', url: String(baseURL) }])
  await page.goto('/')
  const ranges = await page.evaluate(() =>
    [...document.fonts].filter((font) => font.family.includes('Press Start 2P')).map((font) => font.unicodeRange),
  )
  expect(ranges.some((range) => /\bU\+0*100-/i.test(range))).toBe(true)
})

test('arabic labels keep their letters joined and readable', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'webring-locale', value: 'ar', url: String(baseURL) }])
  await page.goto('/login')
  const kicker = page.locator('.kicker').first()
  await expect(kicker).toHaveCSS('letter-spacing', /^(0px|normal)$/)
  await expect(kicker).toHaveCSS('font-size', '13px')
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('letter-spacing', /^(0px|normal)$/)
})

test('the home page comes in the language of each visitor', async ({ request }) => {
  await request.get('/')
  const response = await request.get('/', { headers: { cookie: 'webring-locale=de' } })
  expect(await response.text()).toMatch(/<html[^>]* lang="de"/)
  expect(response.headers()['set-cookie'] ?? '').not.toContain('webring-locale=en')
})
