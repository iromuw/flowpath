import { createHmac, timingSafeEqual } from 'node:crypto'

// Stateless reset tokens: base64url("userId.expiry") + "." + HMAC(userId.expiry.currentPasswordHash).
// Signing over the current password hash makes a token single-use: once the password
// changes, every earlier token stops verifying. No database table needed.
export const RESET_TTL_MS = 30 * 60 * 1000

function sign(userId: string, exp: number, passwordHash: string): string {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('NEXTAUTH_SECRET is not set')
  return createHmac('sha256', secret).update(`${userId}.${exp}.${passwordHash}`).digest('base64url')
}

export function createResetToken(userId: string, passwordHash: string, now = Date.now()): string {
  const exp = now + RESET_TTL_MS
  return `${Buffer.from(`${userId}.${exp}`).toString('base64url')}.${sign(userId, exp, passwordHash)}`
}

export function parseResetToken(token: string): { userId: string; exp: number; sig: string } | null {
  const [payload, sig] = token.split('.')
  if (!payload || !sig) return null
  const [userId, expStr] = Buffer.from(payload, 'base64url').toString().split('.')
  const exp = Number(expStr)
  return userId && Number.isFinite(exp) ? { userId, exp, sig } : null
}

export function verifyResetToken(
  t: { userId: string; exp: number; sig: string },
  passwordHash: string,
  now = Date.now(),
): boolean {
  if (t.exp < now) return false
  const a = Buffer.from(t.sig)
  const b = Buffer.from(sign(t.userId, t.exp, passwordHash))
  return a.length === b.length && timingSafeEqual(a, b)
}
