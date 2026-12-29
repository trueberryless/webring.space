import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { PICTURE_RING, RING, serveAppview } from './data'

test.beforeEach(async ({ page }) => {
  await serveAppview(page)
})

async function openExplore(page: Page) {
  await page.goto('/login')
  await page.getByRole('link', { name: 'Explore' }).first().click()
  await expect(page.getByRole('heading', { name: 'Recent webrings' })).toBeVisible()
}

test('lists webrings and filters them by search', async ({ page }) => {
  await openExplore(page)
  await expect(page.getByRole('link', { name: /Cozy personal sites/ })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search webrings' }).fill('nothing like this')
  await expect(page.getByText('No webring matches your search.')).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search webrings' }).fill('cozy')
  await expect(page.getByRole('link', { name: /Cozy personal sites/ })).toBeVisible()
})

test('explains a webring with links to try', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Hop from one small website to the next', level: 1 })).toBeVisible()
  await expect(page.getByText('alice.example')).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText('bob.example')).toBeVisible()
})

test('requests the list once when the page is opened directly', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/rings') requests.push(request.url())
  })
  const response = await page.goto('/')
  expect(await response!.text()).toMatch(/<link[^>]+rel="preload"[^>]+href="\/api\/rings"/)
  await expect(page.getByRole('link', { name: /Cozy personal sites/ })).toBeVisible()
  expect(requests).toHaveLength(1)
})

test('opens a ring with its sites in the order they joined', async ({ page }) => {
  await openExplore(page)
  await page.getByRole('link', { name: /Cozy personal sites/ }).click()
  await expect(page.getByRole('heading', { name: RING.name, level: 1 })).toBeVisible()
  const sites = page.getByRole('region', { name: 'Sites' }).getByRole('listitem')
  await expect(sites).toHaveCount(2)
  await expect(sites.first()).toContainText('Alice’s garden')
  await expect(sites.first()).not.toContainText('No ring links yet')
  await expect(sites.last()).toContainText('No ring links yet')
  await expect(page.getByText("The ring links skip sites that don't have them.")).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in to join' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Visit a random site' })).toHaveAttribute(
    'href',
    `/go/${RING.did}/${RING.rkey}/random`,
  )
})

test('lets anyone report a ring with its link filled in', async ({ page }) => {
  await openExplore(page)
  await page.getByRole('link', { name: /Cozy personal sites/ }).click()
  const report = page.getByRole('link', { name: 'Report this webring' })
  const url = new URL((await report.getAttribute('href'))!)
  expect(url.pathname).toBe('/trueberryless/webring.space/issues/new')
  expect(url.searchParams.get('template')).toBe('4_ring_report.yaml')
  expect(url.searchParams.get('ring')).toBe(`https://webring.space/ring/${RING.did}/${RING.rkey}`)
})

test('shows an empty state when there are no rings', async ({ page }) => {
  await page.unroute('**/api/rings')
  await serveAppview(page, [])
  await openExplore(page)
  await expect(page.getByText('There are no webrings yet. Be the first to start one.')).toBeVisible()
})

test('sends signed out visitors who want to create a ring to sign in', async ({ page }) => {
  await page.goto('/new')
  await expect(page).toHaveURL(/\/login\?redirect=\/new/)
})

test('sends signed out visitors of a private ring to sign in', async ({ page }) => {
  await page.goto('/private/did:plc:owner/3ring')
  await expect(page).toHaveURL(/\/login\?redirect=/)
})

test('shows the icon of every ring', async ({ page }) => {
  await page.unroute('**/api/rings')
  await serveAppview(page, [PICTURE_RING])
  await openExplore(page)
  const picture = page.getByRole('link', { name: /Snapshots/ }).locator('img')
  await expect(picture).toHaveAttribute('src', `/icon/did%3Aplc%3Aowner/${PICTURE_RING.icon!.cid}`)
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
})

test('shows the 8-bit emblem on the ring page', async ({ page }) => {
  await openExplore(page)
  await page.getByRole('link', { name: /Cozy personal sites/ }).click()
  const header = page.locator('section').filter({ has: page.getByRole('heading', { name: RING.name, level: 1 }) })
  await expect(header.locator('.ring-tile svg')).toBeVisible()
  await expect(header.locator('.ring-tile')).toHaveAttribute('style', /--violet/)
})

test('tells visitors that a ring belongs to a group', async ({ page }) => {
  await page.route('**/api/rings/*/*', (route) => route.fulfill({ json: { ...RING, joinPolicy: 'group' } }))
  await openExplore(page)
  await page.getByRole('link', { name: /Cozy personal sites/ }).click()
  await expect(page.getByText('For members of a group')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Sites' }).getByRole('listitem')).toHaveCount(2)
})
