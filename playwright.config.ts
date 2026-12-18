import { defineConfig, devices } from '@playwright/test'

// E2E runs against a throwaway local Postgres, never the real database.
// Locally: docker run -d -p 5433:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=flowpath_e2e postgres:16
const databaseUrl =
  process.env.E2E_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5433/flowpath_e2e'
const dbHost = new URL(databaseUrl).hostname
if (!['localhost', '127.0.0.1', '::1'].includes(dbHost)) {
  throw new Error(`Refusing to run e2e: database host is ${dbHost}, not a local database.`)
}

const port = 3100
const baseURL = `http://localhost:${port}`

// Set on process.env (not only webServer.env) so prisma.config.ts and the seed script,
// which load .env.local with dotenv, keep these values: dotenv never overrides existing vars.
process.env.DATABASE_URL = databaseUrl
process.env.NEXTAUTH_URL = baseURL
process.env.NEXTAUTH_SECRET ??= 'e2e-only-secret'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Production build, as the Next.js testing guide recommends. CI gets a fresh DB each run; locally,
    // after a schema change, recreate the container (see the docker command at the top).
    command: `npx prisma db push && npm run seed:demo && npm run build && npm run start -- -p ${port}`,
    url: `${baseURL}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
})
