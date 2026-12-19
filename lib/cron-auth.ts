import { timingSafeEqual } from 'node:crypto'

// True when the request carries `Authorization: Bearer ${secret}`. Fails closed when the secret is unset,
// so a missing env var can't turn into an accepted "Bearer undefined".
export function hasBearer(request: Request, secret: string | undefined): boolean {
  if (!secret) return false
  const a = Buffer.from(request.headers.get('authorization') ?? '')
  const b = Buffer.from(`Bearer ${secret}`)
  return a.length === b.length && timingSafeEqual(a, b)
}

// Vercel Cron sends `Authorization: Bearer ${CRON_SECRET}`.
export function isCronAuthorized(request: Request): boolean {
  return hasBearer(request, process.env.CRON_SECRET)
}
