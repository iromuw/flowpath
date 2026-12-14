import { NextRequest } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const MAX_IDS = 500

// Hide (or, with dismissed: false, restore) saved jobs. Only unapplied jobs can be dismissed:
// applied ones stay as the link to their application.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const ids = Array.isArray(body?.ids) ? body.ids.filter((id: unknown): id is string => typeof id === 'string') : []
  if (ids.length === 0 || ids.length > MAX_IDS) {
    return Response.json({ error: `ids must be a non-empty array of at most ${MAX_IDS}` }, { status: 400 })
  }
  const dismiss = body?.dismissed !== false

  try {
    const { count } = await prisma.savedJob.updateMany({
      where: { id: { in: ids }, user_id: session.user.id, ...(dismiss && { application_id: null }) },
      data: { dismissed_at: dismiss ? new Date() : null },
    })
    return Response.json({ count })
  } catch (error) {
    console.error(error)
    return Response.json({ error: 'Failed to update saved jobs' }, { status: 500 })
  }
}
