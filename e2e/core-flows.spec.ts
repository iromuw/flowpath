import { expect, test, type Page } from '@playwright/test'

// Seeded by scripts/seed-demo.ts (local databases only).
const EMAIL = 'demo@flowpath.app'
const PASSWORD = 'demo1234'

async function signIn(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(EMAIL)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
}

test('signs in and lands on the dashboard; protected pages redirect when signed out', async ({ page }) => {
  await page.goto('/applications')
  await expect(page).toHaveURL('/login')

  await signIn(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('rejects a wrong password', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill(EMAIL)
  await page.getByLabel('Password').fill('wrong-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page).toHaveURL('/login')
})

test('adds an application and shows it in the list', async ({ page }) => {
  const title = `E2E Engineer ${Date.now()}`
  await signIn(page)
  await page.goto('/applications')

  await page.getByRole('button', { name: 'Log application' }).click()
  const dialog = page.getByRole('dialog', { name: 'New Application' })
  await dialog.getByLabel('Job Title *').fill(title)
  await dialog.getByLabel('Company *').fill('Playwright Pty Ltd')
  await dialog.getByLabel('Location *').fill('Sydney, NSW')
  await dialog.getByRole('button', { name: 'Add Application' }).click()

  await expect(dialog).toBeHidden()
  await expect(page.getByText(title)).toBeVisible()
})

test('changes an application status and records it in the history', async ({ page }) => {
  await signIn(page)
  const res = await page.request.post('/api/applications', {
    data: {
      job_title: `E2E Status ${Date.now()}`,
      company: 'Playwright Pty Ltd',
      location: 'Remote',
      submitted_date: new Date().toISOString(),
      job_type: 'FULL_TIME',
      work_mode: 'REMOTE',
    },
  })
  expect(res.status()).toBe(201)
  const { id } = await res.json()

  await page.goto(`/applications/${id}`)
  await page.getByLabel('New Status').selectOption({ label: '1st Round' })
  await page.getByRole('button', { name: 'Update', exact: true }).click()

  await expect
    .poll(async () => (await (await page.request.get(`/api/applications/${id}`)).json()).current_status)
    .toBe('FIRST_ROUND')
  const history = (await (await page.request.get(`/api/applications/${id}`)).json()).status_history
  expect(history.map((h: { status: string }) => h.status)).toEqual(
    expect.arrayContaining(['SUBMITTED', 'FIRST_ROUND']),
  )
})

test('public files skip the sign-in redirect and only /login is indexable', async ({ page, request }) => {
  for (const path of ['/robots.txt', '/manifest.webmanifest', '/sw.js']) {
    const res = await request.get(path, { maxRedirects: 0 })
    expect(res.status(), path).toBe(200)
  }
  // The Sentry tunnel must accept signed-out POSTs (it rejects bad envelopes itself, but never redirects).
  const tunnel = await request.post('/monitoring', { data: 'not-an-envelope', maxRedirects: 0 })
  expect(tunnel.status()).not.toBe(307)

  await page.goto('/login')
  await expect(page).toHaveTitle('Sign in · Flowpath')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow')

  await signIn(page)
  await page.goto('/applications')
  await expect(page).toHaveTitle('Applications · Flowpath')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
})

// Regression: opening a URL that already had a query string left every filter and page-size control dead.
// The bug only appears once the sidebar links have been prefetched, hence the networkidle waits.
test('saved jobs filters and page size work after loading a URL with a query string', async ({ page }) => {
  await signIn(page)
  const res = await page.request.post('/api/saved-jobs', {
    data: { job_title: `E2E Saved ${Date.now()}`, company: 'Playwright Pty Ltd', job_type: 'FULL_TIME', work_mode: 'REMOTE' },
  })
  expect(res.status()).toBe(201)

  await page.goto('/saved?filter=ALL&page=1', { waitUntil: 'networkidle' })
  await page.getByLabel('Saved jobs per page').selectOption('20')
  await expect(page).toHaveURL(/pageSize=20/)
  await expect(page.getByLabel('Saved jobs per page')).toHaveValue('20')

  const applied = page.getByRole('group', { name: 'Filter saved jobs' }).getByRole('button', { name: /^Applied/ })
  await applied.click()
  await expect(page).toHaveURL(/filter=APPLIED/)
  await expect(applied).toHaveAttribute('aria-pressed', 'true')
})

// Uses controls that render even with no applications; page size goes through the same updateUrl.
test('applications filters work after loading a URL with a query string', async ({ page }) => {
  await signIn(page)
  await page.goto('/applications?page=1&pageSize=10', { waitUntil: 'networkidle' })
  await page.getByLabel('Sort order').selectOption('oldest')
  await expect(page).toHaveURL(/sortOrder=oldest/)
  await expect(page.getByLabel('Sort order')).toHaveValue('oldest')

  await page.getByLabel('Filter by status').selectOption('OFFER')
  await expect(page).toHaveURL(/filter=OFFER/)
  await expect(page.getByLabel('Filter by status')).toHaveValue('OFFER')
})

test('drags a saved job to Applied on the dashboard and it stays there', async ({ page }) => {
  const title = `E2E Board ${Date.now()}`
  await signIn(page)
  const res = await page.request.post('/api/saved-jobs', {
    data: { job_title: title, company: 'Playwright Pty Ltd', job_type: 'FULL_TIME', work_mode: 'REMOTE' },
  })
  expect(res.status()).toBe(201)

  await page.goto('/')
  const applied = page.getByRole('region', { name: 'Applied' })
  const card = page.getByRole('region', { name: 'Saved' }).getByRole('listitem').filter({ hasText: title })
  const from = (await card.boundingBox())!
  const to = (await applied.boundingBox())!
  await page.mouse.move(from.x + 20, from.y + 45)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + 80, { steps: 10 })
  await page.mouse.up()

  await expect(page.getByText(`Marked ${title} as applied`)).toBeVisible()
  await page.reload()
  await expect(applied.getByRole('button', { name: title, exact: true })).toBeVisible()
})
