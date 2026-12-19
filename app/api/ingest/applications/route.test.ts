// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn() },
    application: { findFirst: vi.fn(), create: vi.fn() },
    savedJob: { findFirst: vi.fn(), updateMany: vi.fn() },
    jobPlatform: { upsert: vi.fn() },
    campaign: { findFirst: vi.fn() },
  },
}))

import { prisma } from '@/lib/prisma'
import { POST } from './route'

const db = vi.mocked(prisma, { deep: true })
const SECRET = 'agent-secret'
const USER = { id: 'user-1', email: 'me@example.com' }
const URL_ = 'https://jobs.example.com/1'

function req(body: unknown, auth: string | null = `Bearer ${SECRET}`) {
  const headers = new Headers({ 'content-type': 'application/json' })
  if (auth !== null) headers.set('authorization', auth)
  return new NextRequest('http://localhost/api/ingest/applications', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const created = () => db.application.create.mock.calls[0]?.[0]?.data

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('AGENT_API_SECRET', SECRET)
  vi.stubEnv('JOB_RADAR_USER_EMAIL', USER.email)
  db.user.findUnique.mockResolvedValue(USER as never)
  db.application.findFirst.mockResolvedValue(null as never)
  db.savedJob.findFirst.mockResolvedValue(null as never)
  db.campaign.findFirst.mockResolvedValue({ id: 'camp-1' } as never)
  db.application.create.mockResolvedValue({ id: 'app-1' } as never)
  db.savedJob.updateMany.mockResolvedValue({ count: 1 } as never)
  db.jobPlatform.upsert.mockResolvedValue({ id: 'plat-1' } as never)
  db.$transaction.mockImplementation((async (fn: (tx: typeof prisma) => unknown) => fn(prisma)) as never)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /api/ingest/applications — auth', () => {
  it('returns 401 with a wrong or missing secret', async () => {
    expect((await POST(req({ job_title: 'x', company: 'y' }, null))).status).toBe(401)
    expect((await POST(req({ job_title: 'x', company: 'y' }, 'Bearer nope'))).status).toBe(401)
    expect(db.application.create).not.toHaveBeenCalled()
  })

  it('fails closed when AGENT_API_SECRET is unset', async () => {
    vi.stubEnv('AGENT_API_SECRET', '')
    expect((await POST(req({ job_title: 'x', company: 'y' }, 'Bearer '))).status).toBe(401)
  })
})

describe('POST /api/ingest/applications', () => {
  it('creates an application in the active campaign with defaults', async () => {
    const res = await POST(req({ job_title: 'Frontend Engineer', company: 'ABC', platform: 'Seek' }))

    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ id: 'app-1', linked_saved_job_id: null, campaign_id: 'camp-1' })
    expect(created()).toMatchObject({
      user_id: 'user-1',
      job_title: 'Frontend Engineer',
      company: 'ABC',
      location: 'Not specified',
      current_status: 'SUBMITTED',
      campaign_id: 'camp-1',
      platform_id: 'plat-1',
      job_type: 'FULL_TIME',
      work_mode: 'ONSITE',
    })
    // Same pick as CampaignContext, so the application shows up in the list.
    expect(db.campaign.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'user-1', is_archived: false },
        orderBy: [{ is_active: 'desc' }, { started_at: 'desc' }],
      }),
    )
  })

  it('rejects missing title/company, bad URL and bad date without writing', async () => {
    expect((await POST(req({ company: 'ABC' }))).status).toBe(400)
    expect((await POST(req({ job_title: 'x', company: 'y', job_url: 'ftp://x' }))).status).toBe(400)
    expect((await POST(req({ job_title: 'x', company: 'y', submitted_date: 'soon' }))).status).toBe(400)
    expect((await POST(req('not json'))).status).toBe(400)
    expect(db.application.create).not.toHaveBeenCalled()
  })

  it('returns 409 with the existing id when the job_url was already logged', async () => {
    db.application.findFirst.mockResolvedValue({ id: 'app-old' } as never)

    const res = await POST(req({ job_title: 'x', company: 'y', job_url: URL_ }))

    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'Already logged', id: 'app-old' })
    expect(db.application.create).not.toHaveBeenCalled()
  })

  it('creates from a matching Saved Job and links it, letting request fields win', async () => {
    db.savedJob.findFirst.mockResolvedValue({
      id: 'saved-1',
      job_title: 'Frontend Engineer',
      company: 'ABC',
      location: 'Sydney',
      platform_id: 'plat-saved',
      company_url: null,
      salary_range: '$120k',
      job_type: 'CONTRACT',
      work_mode: 'REMOTE',
      notes: 'Daruma 85/100',
    } as never)

    const res = await POST(req({ job_url: URL_, notes: 'Obsidian: ABC - Frontend Engineer' }))

    expect(res.status).toBe(201)
    expect((await res.json()).linked_saved_job_id).toBe('saved-1')
    expect(created()).toMatchObject({
      job_title: 'Frontend Engineer',
      location: 'Sydney',
      platform_id: 'plat-saved',
      job_type: 'CONTRACT',
      work_mode: 'REMOTE',
      notes: 'Obsidian: ABC - Frontend Engineer',
    })
    expect(db.savedJob.updateMany).toHaveBeenCalledWith({
      where: { id: 'saved-1', application_id: null },
      data: { application_id: 'app-1' },
    })
  })

  it('returns 409 when a concurrent "Applied" tick linked the Saved Job first', async () => {
    db.savedJob.findFirst.mockResolvedValue({ id: 'saved-1', job_title: 'x', company: 'y' } as never)
    db.savedJob.updateMany.mockResolvedValue({ count: 0 } as never)

    expect((await POST(req({ job_url: URL_ }))).status).toBe(409)
  })
})
