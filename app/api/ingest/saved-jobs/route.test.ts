// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    savedJob: { findMany: vi.fn(), createMany: vi.fn() },
    jobPlatform: { upsert: vi.fn() },
  },
}))

import { prisma } from '@/lib/prisma'
import { POST } from './route'

const db = vi.mocked(prisma, { deep: true })
const SECRET = 'test-secret'
const USER = { id: 'user-1', email: 'radar@example.com' }

function req(body: unknown, auth: string | null = `Bearer ${SECRET}`) {
  const headers = new Headers({ 'content-type': 'application/json' })
  if (auth !== null) headers.set('authorization', auth)
  return new NextRequest('http://localhost/api/ingest/saved-jobs', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const job = (over: Record<string, unknown> = {}) => ({
  job_title: 'Frontend Engineer',
  company: 'Acme',
  job_url: 'https://jobs.example.com/1',
  ...over,
})

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('JOB_RADAR_SECRET', SECRET)
  vi.stubEnv('JOB_RADAR_USER_EMAIL', USER.email)
  db.user.findUnique.mockResolvedValue(USER as never)
  db.savedJob.findMany.mockResolvedValue([] as never)
  db.savedJob.createMany.mockImplementation((async (args: { data: unknown[] }) => ({ count: args.data.length })) as never)
  db.jobPlatform.upsert.mockImplementation((async (args: { create: { name: string } }) => ({ id: `plat-${args.create.name}` })) as never)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

function expectNothingWritten() {
  expect(db.savedJob.createMany).not.toHaveBeenCalled()
  expect(db.jobPlatform.upsert).not.toHaveBeenCalled()
}

describe('POST /api/ingest/saved-jobs — auth', () => {
  it('returns 401 without an Authorization header', async () => {
    const res = await POST(req({ jobs: [job()] }, null))
    expect(res.status).toBe(401)
    expect(db.user.findUnique).not.toHaveBeenCalled()
  })

  it('returns 401 with a wrong bearer token', async () => {
    const res = await POST(req({ jobs: [job()] }, 'Bearer nope'))
    expect(res.status).toBe(401)
    expectNothingWritten()
  })

  it('returns 401 when the token is sent without the Bearer prefix', async () => {
    const res = await POST(req({ jobs: [job()] }, SECRET))
    expect(res.status).toBe(401)
  })

  it('fails closed (401) when JOB_RADAR_SECRET is not configured', async () => {
    vi.stubEnv('JOB_RADAR_SECRET', undefined)
    for (const header of ['Bearer ', 'Bearer undefined', `Bearer ${SECRET}`]) {
      const res = await POST(req({ jobs: [job()] }, header))
      expect(res.status).toBe(401)
    }
    expect(db.user.findUnique).not.toHaveBeenCalled()
  })
})

describe('POST /api/ingest/saved-jobs — configuration', () => {
  it('returns 500 without querying when JOB_RADAR_USER_EMAIL is not configured', async () => {
    vi.stubEnv('JOB_RADAR_USER_EMAIL', undefined)
    const res = await POST(req({ jobs: [job()] }))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: 'JOB_RADAR_USER_EMAIL not configured' })
    expect(db.user.findUnique).not.toHaveBeenCalled()
    expectNothingWritten()
  })

  it('returns 500 when JOB_RADAR_USER_EMAIL does not match a user', async () => {
    db.user.findUnique.mockResolvedValue(null as never)
    const res = await POST(req({ jobs: [job()] }))
    expect(res.status).toBe(500)
    expect(db.user.findUnique).toHaveBeenCalledWith({ where: { email: USER.email } })
    expectNothingWritten()
  })
})

describe('POST /api/ingest/saved-jobs — validation', () => {
  it.each([
    ['an empty jobs array', { jobs: [] }],
    ['a missing jobs field', {}],
    ['jobs that is not an array', { jobs: job() }],
    ['more than 100 jobs', { jobs: Array.from({ length: 101 }, (_, i) => job({ job_url: `https://x.dev/${i}` })) }],
  ])('returns 400 for %s', async (_label, body) => {
    const res = await POST(req(body))
    expect(res.status).toBe(400)
    expectNothingWritten()
  })

  it('returns 400 for a body that is not valid JSON', async () => {
    const res = await POST(req('{not json'))
    expect(res.status).toBe(400)
    expectNothingWritten()
  })

  it('accepts exactly 100 jobs', async () => {
    const jobs = Array.from({ length: 100 }, (_, i) => job({ job_url: `https://x.dev/${i}` }))
    const res = await POST(req({ jobs }))
    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ created: 100, skipped: 0 })
  })

  it.each([
    ['job_title is missing', job({ job_title: undefined })],
    ['job_title is blank', job({ job_title: '   ' })],
    ['company is missing', job({ company: undefined })],
    ['company is not a string', job({ company: 42 })],
    ['job_url is missing', job({ job_url: undefined })],
    ['job_url is not http(s)', job({ job_url: 'ftp://jobs.example.com/1' })],
    ['job_url is a javascript: URL', job({ job_url: 'javascript:alert(1)' })],
  ])('returns 400 when %s', async (_label, bad) => {
    const res = await POST(req({ jobs: [job(), bad] }))
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'each job needs job_title, company and an http(s) job_url' })
    expectNothingWritten()
  })
})

describe('POST /api/ingest/saved-jobs — success', () => {
  it('creates saved jobs for the configured user with trimmed fields and defaults', async () => {
    const res = await POST(
      req({
        jobs: [
          job({
            job_title: '  Senior Dev  ',
            location: 'Sydney',
            platform: 'Himalayas',
            salary_range: '$150k',
            job_type: 'CONTRACT',
            work_mode: 'HYBRID',
            notes: 'score 9',
          }),
          job({ job_url: 'http://jobs.example.com/2', job_type: 'BOGUS', work_mode: 'moon' }),
        ],
      }),
    )

    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ created: 2, skipped: 0 })
    expect(db.jobPlatform.upsert).toHaveBeenCalledTimes(1)
    expect(db.jobPlatform.upsert).toHaveBeenCalledWith({
      where: { user_id_name: { user_id: USER.id, name: 'Himalayas' } },
      update: {},
      create: { user_id: USER.id, name: 'Himalayas' },
    })
    expect(db.savedJob.createMany).toHaveBeenCalledWith({
      data: [
        {
          user_id: USER.id,
          job_title: 'Senior Dev',
          company: 'Acme',
          job_url: 'https://jobs.example.com/1',
          location: 'Sydney',
          salary_range: '$150k',
          notes: 'score 9',
          match_score: null,
          platform_id: 'plat-Himalayas',
          job_type: 'CONTRACT',
          work_mode: 'HYBRID',
        },
        {
          user_id: USER.id,
          job_title: 'Frontend Engineer',
          company: 'Acme',
          job_url: 'http://jobs.example.com/2',
          location: undefined,
          salary_range: undefined,
          notes: undefined,
          match_score: null,
          platform_id: null,
          job_type: 'FULL_TIME',
          work_mode: 'REMOTE',
        },
      ],
    })
  })

  it('skips jobs whose URL is already saved for this user', async () => {
    db.savedJob.findMany.mockResolvedValue([{ job_url: 'https://jobs.example.com/1' }] as never)
    const res = await POST(req({ jobs: [job(), job({ job_url: 'https://jobs.example.com/new' })] }))

    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ created: 1, skipped: 1 })
    expect(db.savedJob.findMany).toHaveBeenCalledWith({
      where: { user_id: USER.id, job_url: { in: ['https://jobs.example.com/1', 'https://jobs.example.com/new'] } },
      select: { job_url: true },
    })
    const { data } = db.savedJob.createMany.mock.calls[0][0] as { data: { job_url: string }[] }
    expect(data.map((d) => d.job_url)).toEqual(['https://jobs.example.com/new'])
  })

  it('upserts each platform once and only for jobs that are actually created', async () => {
    db.savedJob.findMany.mockResolvedValue([{ job_url: 'https://x.dev/dup' }] as never)
    await POST(
      req({
        jobs: [
          job({ job_url: 'https://x.dev/1', platform: 'Seek' }),
          job({ job_url: 'https://x.dev/2', platform: 'Seek' }),
          job({ job_url: 'https://x.dev/dup', platform: 'LinkedIn' }),
        ],
      }),
    )
    expect(db.jobPlatform.upsert).toHaveBeenCalledTimes(1)
    expect(db.jobPlatform.upsert.mock.calls[0][0]).toMatchObject({ create: { name: 'Seek' } })
  })

  it('returns 500 when the database write fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    db.savedJob.createMany.mockRejectedValue(new Error('db down'))
    const res = await POST(req({ jobs: [job()] }))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: 'Failed to save jobs' })
  })
})

describe('POST /api/ingest/saved-jobs — match score', () => {
  const sentScore = () => (db.savedJob.createMany.mock.calls[0][0] as { data: { match_score: number | null }[] }).data.map((d) => d.match_score)

  it('stores match_score when sent', async () => {
    await POST(req({ jobs: [job({ match_score: 88, notes: '🎎 Daruma ⭐ 50/100' })] }))
    expect(sentScore()).toEqual([88])
  })

  it('falls back to the ⭐ score in notes', async () => {
    await POST(req({ jobs: [job({ notes: '🎎 Daruma ⭐ 77/100 · 很適合' })] }))
    expect(sentScore()).toEqual([77])
  })

  it('ignores keyword scores and out-of-range values', async () => {
    await POST(
      req({
        jobs: [
          job({ notes: '🎎 Daruma 關鍵字分數 12' }),
          job({ job_url: 'https://jobs.example.com/2', match_score: 150 }),
        ],
      }),
    )
    expect(sentScore()).toEqual([null, null])
  })
})
