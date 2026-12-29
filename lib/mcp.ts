import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'

// Read-only MCP tools over one user's Flowpath data, for an AI client (Claude Code, Claude Desktop).
// ponytail: read-only is enforced by only calling find* here; a read-only Postgres role (its own
// DATABASE_URL) would enforce it in the database too, add it if this ever runs anywhere but my Mac.

export const APP_URL = 'https://flowpath-five.vercel.app'

const STATUSES = [
  'SUBMITTED', 'APPLICATION_VIEWED', 'PRE_SCREENING', 'FIRST_ROUND', 'SECOND_ROUND', 'FINAL_ROUND',
  'OFFER', 'NO_REPLY', 'WITHDRAWN', 'UNSUCCESSFUL', 'JOB_CLOSED',
] as const

const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const
const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null)
const json = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] })
const limit = z.number().int().min(1).max(200).default(50).describe('Maximum rows to return')

export function createFlowpathServer(userId: string) {
  const server = new McpServer({ name: 'flowpath', version: '1.0.0' })

  server.registerTool(
    'list_applications',
    {
      title: 'List job applications',
      description:
        'Job applications the user has submitted, newest first. Filter by status, company (partial match) or a ' +
        'submitted-on-or-after date. Each row has a link to the application in Flowpath.',
      inputSchema: {
        status: z.enum(STATUSES).optional().describe('Current status'),
        company: z.string().min(1).optional().describe('Company name contains this (case-insensitive)'),
        submitted_after: z.iso.date().optional().describe('YYYY-MM-DD; only applications submitted on or after it'),
        limit,
      },
      annotations: READ_ONLY,
    },
    async ({ status, company, submitted_after, limit }) => {
      const rows = await prisma.application.findMany({
        where: {
          user_id: userId,
          current_status: status,
          company: company ? { contains: company, mode: 'insensitive' } : undefined,
          submitted_date: submitted_after ? { gte: new Date(submitted_after) } : undefined,
        },
        orderBy: { submitted_date: 'desc' },
        take: limit,
        include: { platform: { select: { name: true } }, campaign: { select: { name: true } } },
      })
      return json(
        rows.map((a) => ({
          id: a.id,
          job_title: a.job_title,
          company: a.company,
          status: a.current_status,
          submitted_date: day(a.submitted_date),
          platform: a.platform?.name ?? null,
          campaign: a.campaign?.name ?? null,
          work_mode: a.work_mode,
          job_url: a.job_url,
          flowpath_url: `${APP_URL}/applications/${a.id}`,
        })),
      )
    },
  )

  server.registerTool(
    'get_application',
    {
      title: 'Get one job application',
      description: 'Every field of one application, its full status history and, if it came from Job Radar, the saved job and its AI match score.',
      inputSchema: { id: z.string().min(1).describe('Application id, from list_applications') },
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const a = await prisma.application.findFirst({
        where: { id, user_id: userId },
        include: {
          platform: { select: { name: true } },
          campaign: { select: { name: true } },
          status_history: { orderBy: { changed_at: 'asc' } },
          saved_job: { select: { id: true, match_score: true, notes: true } },
        },
      })
      if (!a) return { ...json({ error: `No application with id ${id}` }), isError: true }
      return json({
        id: a.id,
        job_title: a.job_title,
        company: a.company,
        status: a.current_status,
        location: a.location,
        work_mode: a.work_mode,
        job_type: a.job_type,
        salary_range: a.salary_range,
        job_url: a.job_url,
        company_url: a.company_url,
        notes: a.notes,
        saved_job: a.saved_job,
        submitted_date: day(a.submitted_date),
        platform: a.platform?.name ?? null,
        campaign: a.campaign?.name ?? null,
        status_history: a.status_history.map((h) => ({
          status: h.status,
          changed_at: h.changed_at.toISOString(),
          scheduled_at: h.scheduled_at?.toISOString() ?? null,
          note: h.note,
        })),
        flowpath_url: `${APP_URL}/applications/${a.id}`,
      })
    },
  )

  server.registerTool(
    'list_saved_jobs',
    {
      title: 'List saved jobs',
      description:
        'Jobs saved by Job Radar (the job-matching pipeline) or by hand, highest AI match score first. By default ' +
        'only jobs not yet applied to and not dismissed. match_score is 0-100; notes hold the scorer\'s one-line reason.',
      inputSchema: {
        min_score: z.number().min(0).max(100).optional().describe('Only jobs scored at least this'),
        include_applied: z.boolean().default(false).describe('Also return jobs already applied to'),
        include_dismissed: z.boolean().default(false).describe('Also return dismissed jobs'),
        limit,
      },
      annotations: READ_ONLY,
    },
    async ({ min_score, include_applied, include_dismissed, limit }) => {
      const rows = await prisma.savedJob.findMany({
        where: {
          user_id: userId,
          match_score: min_score === undefined ? undefined : { gte: min_score },
          application_id: include_applied ? undefined : null,
          dismissed_at: include_dismissed ? undefined : null,
        },
        orderBy: [{ match_score: { sort: 'desc', nulls: 'last' } }, { created_at: 'desc' }],
        take: limit,
        include: { platform: { select: { name: true } } },
      })
      return json(
        rows.map((j) => ({
          id: j.id,
          job_title: j.job_title,
          company: j.company,
          match_score: j.match_score,
          location: j.location,
          work_mode: j.work_mode,
          platform: j.platform?.name ?? null,
          deadline: day(j.deadline),
          job_url: j.job_url,
          notes: j.notes,
          application_id: j.application_id,
          dismissed: j.dismissed_at !== null,
          saved_on: day(j.created_at),
        })),
      )
    },
  )

  return server
}
