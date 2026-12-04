import { NextRequest } from 'next/server'
import { hash } from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { parseResetToken, verifyResetToken } from '@/lib/password-reset'

const INVALID = 'This reset link is invalid or has expired. Request a new one.'

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const token = typeof body?.token === 'string' ? body.token : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  if (password.length < 8) {
    return Response.json({ error: 'Password must be at least 8 characters' }, { status: 400 })
  }

  const parsed = parseResetToken(token)
  if (!parsed) return Response.json({ error: INVALID }, { status: 400 })

  try {
    const user = await prisma.user.findUnique({ where: { id: parsed.userId } })
    if (!user || !verifyResetToken(parsed, user.password)) {
      return Response.json({ error: INVALID }, { status: 400 })
    }
    // Same cost factor as the reset script and seed; changing the hash also invalidates this token.
    await prisma.user.update({ where: { id: user.id }, data: { password: await hash(password, 12) } })
    return Response.json({ ok: true })
  } catch (error) {
    console.error('password reset confirm failed', error)
    return Response.json({ error: 'Something went wrong. Try again.' }, { status: 500 })
  }
}
