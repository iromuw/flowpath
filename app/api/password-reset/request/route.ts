import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createResetToken } from '@/lib/password-reset'

// Sends a reset link to the owner's Telegram (PASSWORD_RESET_TELEGRAM_BOT_TOKEN / _CHAT_ID).
// Always answers the same way so the form can't be used to check which emails exist.
// ponytail: no rate limit — someone could spam the owner's Telegram; add one if that ever happens.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const ok = Response.json({ ok: true })
  if (!email) return ok

  const token = process.env.PASSWORD_RESET_TELEGRAM_BOT_TOKEN
  const chatId = process.env.PASSWORD_RESET_TELEGRAM_CHAT_ID
  const baseUrl = process.env.NEXTAUTH_URL
  if (!token || !chatId || !baseUrl) {
    console.error('password reset: PASSWORD_RESET_TELEGRAM_* or NEXTAUTH_URL not set')
    return ok
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) return ok

    const link = `${baseUrl.replace(/\/$/, '')}/reset-password?token=${createResetToken(user.id, user.password)}`
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `🔑 Flowpath password reset for ${email}\n\n${link}\n\nValid for 30 minutes, one use. If you didn't ask for this, ignore it.`,
        disable_web_page_preview: true,
      }),
    })
    if (!res.ok) console.error('password reset: Telegram responded', res.status)
  } catch (error) {
    console.error('password reset request failed', error)
  }
  return ok
}
