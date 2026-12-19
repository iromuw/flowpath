import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hasBearer } from '@/lib/cron-auth'
import type { JobType, WorkMode } from '@/lib/types'

// Machine-to-machine endpoint for an AI agent (Claude) to log an application the user just submitted.
// Auth: `Authorization: Bearer ${AGENT_API_SECRET}`; the application goes to the user JOB_RADAR_USER_EMAIL.
// ponytail: reuses job-radar's owner email (single-user app); add AGENT_USER_EMAIL if the owners ever differ.
//
// If job_url matches a Saved Job not yet applied to, the application is created from it and linked,
// like ticking "Applied" in Saved Jobs. If an application with that job_url exists, nothing is written (409).

const JOB_TYPES: JobType[] = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'CASUAL']
const WORK_MODES: WorkMode[] = ['ONSITE', 'HYBRID', 'REMOTE']

const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined)
const oneOf = <T extends string>(v: unknown, allowed: T[]) => (allowed.includes(v as T) ? (v as T) : undefined)

// Thrown inside the transaction so Postgres rolls back the application it just created.
class AlreadyLinked extends Error {}

export async function POST(request: NextRequest) {
  if (!hasBearer(request, process.env.AGENT_API_SECRET)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const email = process.env.JOB_RADAR_USER_EMAIL
  const user = email ? await prisma.user.findUnique({ where: { email } }) : null
  if (!user) return Response.json({ error: 'JOB_RADAR_USER_EMAIL not configured' }, { status: 500 })

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const job_url = str(body?.job_url, 2000)
  if (job_url && !job_url.startsWith('http')) {
    return Response.json({ error: 'job_url must be an http(s) URL' }, { status: 400 })
  }
  const submittedRaw = str(body?.submitted_date, 40)
  const submitted_date = submittedRaw ? new Date(submittedRaw) : new Date()
  if (Number.isNaN(submitted_date.getTime())) {
    return Response.json({ error: 'submitted_date must be an ISO date' }, { status: 400 })
  }

  try {
    if (job_url) {
      const existing = await prisma.application.findFirst({
        where: { user_id: user.id, job_url },
        select: { id: true },
      })
      if (existing) return Response.json({ error: 'Already logged', id: existing.id }, { status: 409 })
    }

    const saved = job_url
      ? await prisma.savedJob.findFirst({ where: { user_id: user.id, job_url, application_id: null } })
      : null

    const job_title = str(body?.job_title, 300) ?? saved?.job_title
    const company = str(body?.company, 200) ?? saved?.company
    if (!job_title || !company) {
      return Response.json({ error: 'job_title and company are required' }, { status: 400 })
    }

    const platformName = str(body?.platform, 100)
    const platform_id = platformName
      ? (
          await prisma.jobPlatform.upsert({
            where: { user_id_name: { user_id: user.id, name: platformName } },
            update: {},
            create: { user_id: user.id, name: platformName },
          })
        ).id
      : (saved?.platform_id ?? null)

    // The app lists applications by the selected campaign; pick it the way CampaignContext does
    // (newest non-archived, active first), or the application would not show up.
    const campaign = await prisma.campaign.findFirst({
      where: { user_id: user.id, is_archived: false },
      orderBy: [{ is_active: 'desc' }, { started_at: 'desc' }],
      select: { id: true },
    })

    const data = {
      user_id: user.id,
      job_title,
      company,
      location: str(body?.location, 300) ?? saved?.location ?? 'Not specified',
      submitted_date,
      current_status: 'SUBMITTED' as const,
      platform_id,
      campaign_id: campaign?.id ?? null,
      job_url: job_url ?? null,
      company_url: str(body?.company_url, 2000) ?? saved?.company_url ?? null,
      salary_range: str(body?.salary_range, 100) ?? saved?.salary_range ?? null,
      job_type: oneOf(body?.job_type, JOB_TYPES) ?? saved?.job_type ?? 'FULL_TIME',
      work_mode: oneOf(body?.work_mode, WORK_MODES) ?? saved?.work_mode ?? 'ONSITE',
      notes: str(body?.notes, 2000) ?? saved?.notes ?? null,
      status_history: { create: { status: 'SUBMITTED' as const, changed_at: submitted_date } },
    }

    const application = await prisma.$transaction(async (tx) => {
      const app = await tx.application.create({ data, select: { id: true } })
      if (saved) {
        // Link only if still unlinked, so a concurrent "Applied" tick can't leave a duplicate.
        const { count } = await tx.savedJob.updateMany({
          where: { id: saved.id, application_id: null },
          data: { application_id: app.id },
        })
        if (count === 0) throw new AlreadyLinked()
      }
      return app
    })

    return Response.json(
      { id: application.id, linked_saved_job_id: saved?.id ?? null, campaign_id: data.campaign_id },
      { status: 201 },
    )
  } catch (error) {
    if (error instanceof AlreadyLinked) return Response.json({ error: 'Already logged' }, { status: 409 })
    console.error(error)
    return Response.json({ error: 'Failed to log application' }, { status: 500 })
  }
}
