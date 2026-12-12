// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    savedJob: { findUnique: vi.fn(), updateMany: vi.fn() },
    application: { create: vi.fn(), delete: vi.fn() },
  },
}))

import { getServerSession } from 'next-auth'
import { prisma } from '@/lib/prisma'
import { POST, DELETE } from './route'

const db = vi.mocked(prisma, { deep: true })
const session = vi.mocked(getServerSession)

const SAVED = {
  id: 'j1',
  user_id: 'user-1',
  job_title: 'Frontend Engineer',
  company: 'Acme',
  location: 'Sydney',
  platform_id: 'p1',
  job_url: 'https://jobs.example.com/1',
  company_url: 'https://acme.example.com',
  salary_range: '$120k',
  job_type: 'FULL_TIME',
  work_mode: 'REMOTE',
  notes: '🎎 Daruma ⭐ 85/100',
  application_id: null as string | null,
}

const ctx = { params: Promise.resolve({ id: 'j1' }) }
const post = (body: unknown = {}) =>
  POST(new NextRequest('http://localhost/api/saved-jobs/j1/apply', { method: 'POST', body: JSON.stringify(body) }), ctx)
const del = () => DELETE(new NextRequest('http://localhost/api/saved-jobs/j1/apply', { method: 'DELETE' }), ctx)
const createdData = () => (db.application.create.mock.calls[0][0] as { data: Record<string, unknown> }).data

beforeEach(() => {
  vi.resetAllMocks()
  session.mockResolvedValue({ user: { id: 'user-1' } } as never)
  db.$transaction.mockImplementation((async (fn: (tx: unknown) => unknown) => fn(prisma)) as never)
  db.application.create.mockResolvedValue({ id: 'a1' } as never)
  db.savedJob.findUnique
    .mockResolvedValueOnce({ ...SAVED } as never)
    .mockResolvedValue({ ...SAVED, application_id: 'a1' } as never)
  db.savedJob.updateMany.mockResolvedValue({ count: 1 } as never)
})

describe('POST /api/saved-jobs/[id]/apply', () => {
  it('creates an application from the saved job and links it', async () => {
    const res = await post({ campaign_id: 'c1' })
    expect(res.status).toBe(201)
    expect(db.savedJob.findUnique).toHaveBeenNthCalledWith(1, { where: { id: 'j1', user_id: 'user-1' } })
    expect(createdData()).toMatchObject({
      user_id: 'user-1',
      job_title: 'Frontend Engineer',
      company: 'Acme',
      location: 'Sydney',
      platform_id: 'p1',
      job_url: 'https://jobs.example.com/1',
      company_url: 'https://acme.example.com',
      salary_range: '$120k',
      job_type: 'FULL_TIME',
      work_mode: 'REMOTE',
      notes: '🎎 Daruma ⭐ 85/100',
      current_status: 'SUBMITTED',
      campaign_id: 'c1',
      status_history: { create: { status: 'SUBMITTED' } },
    })
    expect(createdData().submitted_date).toBeInstanceOf(Date)
    // Link only if still unlinked, so a concurrent apply can't overwrite it.
    expect(db.savedJob.updateMany).toHaveBeenCalledWith({
      where: { id: 'j1', application_id: null },
      data: { application_id: 'a1' },
    })
    expect((await res.json()).application_id).toBe('a1')
  })

  it('falls back to "Not specified" when location is empty', async () => {
    db.savedJob.findUnique.mockReset()
    db.savedJob.findUnique.mockResolvedValue({ ...SAVED, location: null } as never)
    await post()
    expect(createdData().location).toBe('Not specified')
  })

  it('uses null campaign when none is sent', async () => {
    await post({})
    expect(createdData().campaign_id).toBeNull()
  })

  it('returns 409 when already applied', async () => {
    db.savedJob.findUnique.mockReset()
    db.savedJob.findUnique.mockResolvedValue({ ...SAVED, application_id: 'a0' } as never)
    expect((await post()).status).toBe(409)
    expect(db.application.create).not.toHaveBeenCalled()
  })

  it('returns 409 and rolls back when a concurrent request linked it first', async () => {
    db.savedJob.updateMany.mockResolvedValue({ count: 0 } as never)
    const res = await post()
    expect(res.status).toBe(409)
    // the transaction callback must throw so Postgres rolls back the just-created application
    await expect(db.$transaction.mock.results[0].value).rejects.toBeDefined()
  })

  it("returns 404 for another user's saved job", async () => {
    db.savedJob.findUnique.mockReset()
    db.savedJob.findUnique.mockResolvedValue(null as never)
    expect((await post()).status).toBe(404)
    expect(db.application.create).not.toHaveBeenCalled()
  })

  it('returns 401 without a session', async () => {
    session.mockResolvedValue(null as never)
    expect((await post()).status).toBe(401)
  })
})

describe('DELETE /api/saved-jobs/[id]/apply', () => {
  it('deletes the linked application', async () => {
    db.savedJob.findUnique.mockReset()
    db.savedJob.findUnique.mockResolvedValue({ ...SAVED, application_id: 'a1' } as never)
    const res = await del()
    expect(res.status).toBe(204)
    expect(db.application.delete).toHaveBeenCalledWith({ where: { id: 'a1' } })
  })

  it('returns 404 when not applied', async () => {
    expect((await del()).status).toBe(404)
    expect(db.application.delete).not.toHaveBeenCalled()
  })

  it("returns 404 for another user's saved job", async () => {
    db.savedJob.findUnique.mockResolvedValue(null as never)
    expect((await del()).status).toBe(404)
  })
})
