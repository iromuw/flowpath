import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@/lib/prisma', () => ({ prisma: { savedJob: { updateMany: vi.fn() } } }))

import { getServerSession } from 'next-auth'
import { prisma } from '@/lib/prisma'
import { POST } from './route'

const db = vi.mocked(prisma, { deep: true })
const session = vi.mocked(getServerSession)
const post = (body: unknown) =>
  POST(new NextRequest('http://localhost/api/saved-jobs/dismiss', { method: 'POST', body: JSON.stringify(body) }))
const call = () => db.savedJob.updateMany.mock.calls[0][0] as { where: Record<string, unknown>; data: { dismissed_at: Date | null } }

beforeEach(() => {
  vi.resetAllMocks()
  session.mockResolvedValue({ user: { id: 'user-1' } } as never)
  db.savedJob.updateMany.mockResolvedValue({ count: 2 } as never)
})

describe('POST /api/saved-jobs/dismiss', () => {
  it("dismisses only the user's unapplied jobs", async () => {
    const res = await post({ ids: ['j1', 'j2'] })
    expect(await res.json()).toEqual({ count: 2 })
    expect(call().where).toEqual({ id: { in: ['j1', 'j2'] }, user_id: 'user-1', application_id: null })
    expect(call().data.dismissed_at).toBeInstanceOf(Date)
  })

  it('restores with dismissed: false', async () => {
    await post({ ids: ['j1'], dismissed: false })
    expect(call().where).toEqual({ id: { in: ['j1'] }, user_id: 'user-1' })
    expect(call().data.dismissed_at).toBeNull()
  })

  it('rejects an empty or malformed id list', async () => {
    expect((await post({ ids: [] })).status).toBe(400)
    expect((await post({ ids: 'j1' })).status).toBe(400)
    expect(db.savedJob.updateMany).not.toHaveBeenCalled()
  })

  it('returns 401 without a session', async () => {
    session.mockResolvedValue(null as never)
    expect((await post({ ids: ['j1'] })).status).toBe(401)
  })
})
