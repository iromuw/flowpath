// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    application: { findMany: vi.fn(), updateMany: vi.fn() },
    statusHistory: { createMany: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '@/lib/prisma'
import { GET } from './route'

const db = vi.mocked(prisma, { deep: true })
const SECRET = 'cron-secret'
const NOW = new Date(2026, 6, 15, 12, 0, 0) // 15 Jul 2026, local time
const CUTOFF = new Date(2026, 5, 15, 12, 0, 0) // exactly 30 days earlier
const UNSUCCESSFUL_GROUP = ['APPLICATION_VIEWED', 'PRE_SCREENING', 'FIRST_ROUND', 'SECOND_ROUND', 'FINAL_ROUND']
const NOTE = 'Auto-marked: no response for 30+ days'

const req = (auth?: string) =>
  new NextRequest('http://localhost/api/cron/check-no-reply', {
    headers: auth === undefined ? {} : { authorization: auth },
  })

// findMany is called twice in parallel: first for the no-reply group, then the unsuccessful group.
function stale(noReply: string[], unsuccessful: string[]) {
  db.application.findMany
    .mockResolvedValueOnce(noReply.map((id) => ({ id })) as never)
    .mockResolvedValueOnce(unsuccessful.map((id) => ({ id })) as never)
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  vi.stubEnv('CRON_SECRET', SECRET)
  vi.spyOn(console, 'log').mockImplementation(() => {})
  // Tag each queued operation so we can assert what went into the transaction.
  db.statusHistory.createMany.mockImplementation(((args: unknown) => ({ op: 'history', args })) as never)
  db.application.updateMany.mockImplementation(((args: unknown) => ({ op: 'update', args })) as never)
  db.$transaction.mockResolvedValue([] as never)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('GET /api/cron/check-no-reply — auth', () => {
  it.each([
    ['no Authorization header', undefined],
    ['a wrong secret', 'Bearer wrong'],
    ['the secret without Bearer', SECRET],
  ])('returns 401 with %s', async (_label, auth) => {
    const res = await GET(req(auth))
    expect(res.status).toBe(401)
    expect(db.application.findMany).not.toHaveBeenCalled()
  })

  it('fails closed (401) when CRON_SECRET is not configured, even for "Bearer undefined"', async () => {
    vi.stubEnv('CRON_SECRET', undefined)
    for (const header of ['Bearer undefined', 'Bearer ', 'Bearer']) {
      expect((await GET(req(header))).status).toBe(401)
    }
    expect(db.application.findMany).not.toHaveBeenCalled()
  })
})

describe('GET /api/cron/check-no-reply — selection', () => {
  it('looks for applications with no status change in the last 30 days, split into two status groups', async () => {
    stale([], [])
    await GET(req(`Bearer ${SECRET}`))

    const staleWhere = { status_history: { none: { changed_at: { gte: CUTOFF } } } }
    expect(db.application.findMany).toHaveBeenCalledTimes(2)
    expect(db.application.findMany).toHaveBeenNthCalledWith(1, {
      where: { current_status: { in: ['SUBMITTED'] }, ...staleWhere },
      select: { id: true },
    })
    expect(db.application.findMany).toHaveBeenNthCalledWith(2, {
      where: { current_status: { in: UNSUCCESSFUL_GROUP }, ...staleWhere },
      select: { id: true },
    })
  })

  it('never touches terminal statuses (offer, withdrawn, closed, already marked)', async () => {
    stale([], [])
    await GET(req(`Bearer ${SECRET}`))
    const statuses = db.application.findMany.mock.calls.flatMap(
      ([args]) => (args as { where: { current_status: { in: string[] } } }).where.current_status.in,
    )
    for (const s of ['OFFER', 'WITHDRAWN', 'JOB_CLOSED', 'NO_REPLY', 'UNSUCCESSFUL']) {
      expect(statuses).not.toContain(s)
    }
  })
})

describe('GET /api/cron/check-no-reply — updates', () => {
  it('returns updated: 0 and skips the transaction when nothing is stale', async () => {
    stale([], [])
    const res = await GET(req(`Bearer ${SECRET}`))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ updated: 0 })
    expect(db.$transaction).not.toHaveBeenCalled()
  })

  it('marks SUBMITTED as NO_REPLY and in-progress as UNSUCCESSFUL, with history rows, in one transaction', async () => {
    stale(['a1', 'a2'], ['b1'])
    const res = await GET(req(`Bearer ${SECRET}`))

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ updated: 3, noReplyIds: ['a1', 'a2'], unsuccessfulIds: ['b1'] })
    expect(db.$transaction).toHaveBeenCalledTimes(1)
    expect(db.$transaction.mock.calls[0][0]).toEqual([
      {
        op: 'history',
        args: {
          data: [
            { application_id: 'a1', status: 'NO_REPLY', note: NOTE },
            { application_id: 'a2', status: 'NO_REPLY', note: NOTE },
          ],
        },
      },
      { op: 'update', args: { where: { id: { in: ['a1', 'a2'] } }, data: { current_status: 'NO_REPLY' } } },
      { op: 'history', args: { data: [{ application_id: 'b1', status: 'UNSUCCESSFUL', note: NOTE }] } },
      { op: 'update', args: { where: { id: { in: ['b1'] } }, data: { current_status: 'UNSUCCESSFUL' } } },
    ])
  })

  it('only queues the group that has stale applications', async () => {
    stale([], ['b1'])
    const res = await GET(req(`Bearer ${SECRET}`))
    expect(await res.json()).toEqual({ updated: 1, noReplyIds: [], unsuccessfulIds: ['b1'] })
    const ops = db.$transaction.mock.calls[0][0] as unknown as { args: { data: unknown } }[]
    expect(ops).toHaveLength(2)
    expect(ops[1].args.data).toEqual({ current_status: 'UNSUCCESSFUL' })
  })

  it('returns 500 when the database fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    db.application.findMany.mockRejectedValue(new Error('db down'))
    const res = await GET(req(`Bearer ${SECRET}`))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: 'Failed to update applications' })
  })
})
