import { NextRequest } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const SAVED_JOB_INCLUDE = { platform: true, application: { select: { id: true, current_status: true } } } as const

// Thrown inside the transaction so Postgres rolls back the application it just created.
class AlreadyApplied extends Error {}

// Tick "Applied": create an Application from the saved job and link it (one per saved job).
export async function POST(request: NextRequest, ctx: RouteContext<'/api/saved-jobs/[id]/apply'>) {
  const session = await getServerSession(authOptions)
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await ctx.params
  const body = await request.json().catch(() => ({}))
  const campaign_id = typeof body?.campaign_id === 'string' && body.campaign_id ? body.campaign_id : null

  try {
    const result = await prisma.$transaction(async (tx) => {
      const job = await tx.savedJob.findUnique({ where: { id, user_id: session.user.id } })
      if (!job) return 404 as const
      if (job.application_id) return 409 as const

      const application = await tx.application.create({
        data: {
          user_id: session.user.id,
          job_title: job.job_title,
          company: job.company,
          location: job.location || 'Not specified',
          submitted_date: new Date(),
          current_status: 'SUBMITTED',
          platform_id: job.platform_id,
          campaign_id,
          job_url: job.job_url,
          company_url: job.company_url,
          salary_range: job.salary_range,
          job_type: job.job_type,
          work_mode: job.work_mode,
          notes: job.notes,
          status_history: { create: { status: 'SUBMITTED' } },
        },
      })

      // Link only if still unlinked: two concurrent requests both pass the check above,
      // and only one may win; the loser rolls back instead of orphaning a duplicate.
      const { count } = await tx.savedJob.updateMany({
        where: { id, application_id: null },
        data: { application_id: application.id },
      })
      if (count === 0) throw new AlreadyApplied()

      return tx.savedJob.findUnique({ where: { id }, include: SAVED_JOB_INCLUDE })
    })

    if (result === 404) return Response.json({ error: 'Not found' }, { status: 404 })
    if (result === 409) return Response.json({ error: 'Already applied' }, { status: 409 })
    return Response.json(result, { status: 201 })
  } catch (error) {
    if (error instanceof AlreadyApplied) return Response.json({ error: 'Already applied' }, { status: 409 })
    console.error(error)
    return Response.json({ error: 'Failed to mark as applied' }, { status: 500 })
  }
}

// Untick: delete the linked Application; the FK's ON DELETE SET NULL clears application_id.
export async function DELETE(_req: NextRequest, ctx: RouteContext<'/api/saved-jobs/[id]/apply'>) {
  const session = await getServerSession(authOptions)
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await ctx.params
  try {
    const job = await prisma.savedJob.findUnique({ where: { id, user_id: session.user.id } })
    if (!job?.application_id) return Response.json({ error: 'Not found' }, { status: 404 })

    await prisma.application.delete({ where: { id: job.application_id } })
    return new Response(null, { status: 204 })
  } catch (error) {
    console.error(error)
    return Response.json({ error: 'Failed to unmark as applied' }, { status: 500 })
  }
}
