// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@/lib/prisma', () => ({ prisma: { application: { findUnique: vi.fn(), update: vi.fn() } } }))

import { getServerSession } from 'next-auth'
import { prisma } from '@/lib/prisma'
import { PATCH } from './route'

const db = vi.mocked(prisma, { deep: true })
const patch = (body: unknown) =>
  PATCH(new NextRequest('http://localhost/api/applications/a1', { method: 'PATCH', body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: 'a1' }),
  })
const updateData = () => (db.application.update.mock.calls[0][0] as { data: Record<string, unknown> }).data

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getServerSession).mockResolvedValue({ user: { id: 'user-1' } } as never)
  db.application.findUnique.mockResolvedValue({ id: 'a1', current_status: 'APPLICATION_VIEWED' } as never)
  db.application.update.mockResolvedValue({ id: 'a1' } as never)
})

describe('PATCH /api/applications/[id]', () => {
  it('records a follow-up without changing the status', async () => {
    expect((await patch({ followed_up: true })).status).toBe(200)
    expect(updateData()).toEqual({
      status_history: { create: { status: 'APPLICATION_VIEWED', note: 'Followed up' } },
    })
  })

  it('still records a status change', async () => {
    await patch({ current_status: 'OFFER' })
    expect(updateData()).toEqual({
      current_status: 'OFFER',
      status_history: { create: { status: 'OFFER', note: undefined } },
    })
  })

  it("404s on another user's application", async () => {
    db.application.findUnique.mockResolvedValue(null)
    expect((await patch({ followed_up: true })).status).toBe(404)
    expect(db.application.findUnique).toHaveBeenCalledWith({ where: { id: 'a1', user_id: 'user-1' } })
    expect(db.application.update).not.toHaveBeenCalled()
  })
})
