// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/prisma', () => ({ prisma: { application: { count: vi.fn() } } }))

import { prisma } from '@/lib/prisma'
import { GET } from './route'

const count = vi.mocked(prisma.application.count)
const req = (auth?: string) =>
  new NextRequest('http://localhost/api/cron/ping', { headers: auth === undefined ? {} : { authorization: auth } })

beforeEach(() => {
  count.mockReset().mockResolvedValue(7 as never)
  vi.stubEnv('CRON_SECRET', 'cron-secret')
})
afterEach(() => vi.unstubAllEnvs())

describe('GET /api/cron/ping', () => {
  it.each([undefined, 'Bearer wrong', 'cron-secret'])('returns 401 for authorization %s', async (auth) => {
    expect((await GET(req(auth))).status).toBe(401)
    expect(count).not.toHaveBeenCalled()
  })

  it('fails closed (401) when CRON_SECRET is not configured, even for "Bearer undefined"', async () => {
    vi.stubEnv('CRON_SECRET', undefined)
    expect((await GET(req('Bearer undefined'))).status).toBe(401)
    expect(count).not.toHaveBeenCalled()
  })

  it('runs a real query and reports the count when authorized', async () => {
    const res = await GET(req('Bearer cron-secret'))
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ok: true, count: 7 })
  })

  it('returns 500 when the query fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    count.mockRejectedValue(new Error('db down'))
    expect((await GET(req('Bearer cron-secret'))).status).toBe(500)
  })
})
