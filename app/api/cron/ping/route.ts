import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'

// Daily keep-alive: a real query so the Supabase free-tier project is never paused for inactivity.
// Called by Vercel Cron (vercel.json), which sends `Authorization: Bearer ${CRON_SECRET}`.
export async function GET(request: NextRequest) {
  if (request.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const count = await prisma.application.count()
    return Response.json({ ok: true, time: new Date().toISOString(), count })
  } catch (error) {
    console.error('keep-alive ping failed', error)
    return Response.json({ ok: false }, { status: 500 })
  }
}
