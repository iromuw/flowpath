import { NextRequest } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import type { JobType, WorkMode } from '@/lib/types'
import { parseAiScore, toMatchScore } from '@/lib/matchScore'

// Machine-to-machine endpoint for job-radar (Daruma): bulk-adds scored jobs to Saved Jobs.
// Auth: `Authorization: Bearer ${JOB_RADAR_SECRET}`; jobs go to the user JOB_RADAR_USER_EMAIL.

const JOB_TYPES: JobType[] = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'CASUAL']
const WORK_MODES: WorkMode[] = ['ONSITE', 'HYBRID', 'REMOTE']
const MAX_BATCH = 100

type IncomingJob = {
  job_title: string
  company: string
  job_url: string
  location?: string
  platform?: string
  salary_range?: string
  job_type?: string
  work_mode?: string
  notes?: string
  match_score: number | null
}

function authorized(request: NextRequest): boolean {
  const secret = process.env.JOB_RADAR_SECRET
  const header = request.headers.get('authorization') ?? ''
  if (!secret) return false
  const a = Buffer.from(header)
  const b = Buffer.from(`Bearer ${secret}`)
  return a.length === b.length && timingSafeEqual(a, b)
}

const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined)

export async function POST(request: NextRequest) {
  if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const email = process.env.JOB_RADAR_USER_EMAIL
  const user = email ? await prisma.user.findUnique({ where: { email } }) : null
  if (!user) return Response.json({ error: 'JOB_RADAR_USER_EMAIL not configured' }, { status: 500 })

  const body = await request.json().catch(() => null)
  const raw: unknown[] = Array.isArray(body?.jobs) ? body.jobs : []
  if (raw.length === 0 || raw.length > MAX_BATCH) {
    return Response.json({ error: `jobs must be a non-empty array of at most ${MAX_BATCH}` }, { status: 400 })
  }

  const jobs: IncomingJob[] = []
  for (const r of raw as Record<string, unknown>[]) {
    const job_title = str(r?.job_title, 300)
    const company = str(r?.company, 200)
    const job_url = str(r?.job_url, 2000)
    if (!job_title || !company || !job_url?.startsWith('http')) {
      return Response.json({ error: 'each job needs job_title, company and an http(s) job_url' }, { status: 400 })
    }
    jobs.push({
      job_title, company, job_url,
      location: str(r.location, 300), platform: str(r.platform, 100),
      salary_range: str(r.salary_range, 100), job_type: str(r.job_type, 20),
      work_mode: str(r.work_mode, 20), notes: str(r.notes, 2000),
      match_score: toMatchScore(r.match_score) ?? parseAiScore(str(r.notes, 2000)),
    })
  }

  try {
    // Skip jobs already saved (same URL) so re-sends are harmless.
    const existing = await prisma.savedJob.findMany({
      where: { user_id: user.id, job_url: { in: jobs.map((j) => j.job_url) } },
      select: { job_url: true },
    })
    const have = new Set(existing.map((e) => e.job_url))
    const fresh = jobs.filter((j) => !have.has(j.job_url))

    // One JobPlatform per source name (e.g. "Himalayas"), created on first use.
    const platformIds = new Map<string, string>()
    for (const name of new Set(fresh.map((j) => j.platform).filter((p): p is string => !!p))) {
      const p = await prisma.jobPlatform.upsert({
        where: { user_id_name: { user_id: user.id, name } },
        update: {},
        create: { user_id: user.id, name },
      })
      platformIds.set(name, p.id)
    }

    const { count } = await prisma.savedJob.createMany({
      data: fresh.map((j) => ({
        user_id: user.id,
        job_title: j.job_title,
        company: j.company,
        job_url: j.job_url,
        location: j.location,
        salary_range: j.salary_range,
        notes: j.notes,
        match_score: j.match_score,
        platform_id: j.platform ? platformIds.get(j.platform) : null,
        job_type: JOB_TYPES.includes(j.job_type as JobType) ? (j.job_type as JobType) : 'FULL_TIME',
        work_mode: WORK_MODES.includes(j.work_mode as WorkMode) ? (j.work_mode as WorkMode) : 'REMOTE',
      })),
    })

    return Response.json({ created: count, skipped: jobs.length - fresh.length }, { status: 201 })
  } catch (error) {
    console.error(error)
    return Response.json({ error: 'Failed to save jobs' }, { status: 500 })
  }
}
