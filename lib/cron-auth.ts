import { timingSafeEqual } from 'node:crypto'

// Vercel Cron sends `Authorization: Bearer ${CRON_SECRET}`. Fails closed when CRON_SECRET is unset,
// so a missing env var can't turn into an accepted "Bearer undefined".
export function isCronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const a = Buffer.from(request.headers.get('authorization') ?? '')
  const b = Buffer.from(`Bearer ${secret}`)
  return a.length === b.length && timingSafeEqual(a, b)
}
