// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@/lib/prisma', () => ({ prisma: { savedJob: { findMany: vi.fn() } } }))

import { getServerSession } from 'next-auth'
import { prisma } from '@/lib/prisma'
import { GET } from './route'

const db = vi.mocked(prisma, { deep: true })
const session = vi.mocked(getServerSession)

beforeEach(() => {
  vi.resetAllMocks()
  session.mockResolvedValue({ user: { id: 'user-1' } } as never)
  db.savedJob.findMany.mockResolvedValue([] as never)
})

describe('GET /api/saved-jobs', () => {
  it('returns 401 without a session', async () => {
    session.mockResolvedValue(null as never)
    expect((await GET()).status).toBe(401)
    expect(db.savedJob.findMany).not.toHaveBeenCalled()
  })

  it('hides dismissed jobs, orders by score then newest and includes the application', async () => {
    await GET()
    expect(db.savedJob.findMany).toHaveBeenCalledWith({
      where: { user_id: 'user-1', dismissed_at: null },
      include: { platform: true, application: { select: { id: true, current_status: true } } },
      orderBy: [{ match_score: { sort: 'desc', nulls: 'last' } }, { created_at: 'desc' }],
    })
  })
})
