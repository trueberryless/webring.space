import { expect, test } from './fixtures'

test('sends a content security policy that the app keeps to', async ({ page }) => {
  const violations: string[] = []
  await page.exposeFunction('reportViolation', (violation: string) => violations.push(violation))
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = (window as unknown as { reportViolation: (violation: string) => void }).reportViolation
      report(`${event.violatedDirective} ${event.blockedURI}`)
    })
  })
  await page.route('**/api/rings', (route) => route.fulfill({ json: { rings: [] } }))

  for (const path of ['/', '/login', '/developers', '/settings', '/translations', '/translations/review']) {
    const response = await page.goto(path)
    expect(response?.headers()['content-security-policy']).toContain("default-src 'self'")
  }

  expect(violations).toEqual([])
})

test('keeps pictures of members in a sandbox', async ({ request }) => {
  const response = await request.get('/icon/did:plc:x/nope')
  expect(response.headers()['content-security-policy']).toBe("default-src 'none'; sandbox")
})
