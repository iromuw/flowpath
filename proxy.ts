import { getToken } from 'next-auth/jwt'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow auth endpoints, login, and register pages through.
  // /api/ingest and /api/cron check their own bearer secret inside the route.
  if (
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/register') ||
    pathname.startsWith('/api/ingest') ||
    pathname.startsWith('/api/cron') ||
    pathname.startsWith('/api/password-reset') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register')
  ) {
    return NextResponse.next()
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  })

  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return NextResponse.next()
}

export const config = {
  // Public files must skip the auth redirect: crawlers, the PWA install and Speed Insights' /_vercel beacon
  // and the Sentry tunnel (/monitoring) fetch them signed out.
  matcher: [
    '/((?!_next/static|_next/image|_vercel|monitoring|favicon.ico|robots.txt|manifest.webmanifest|sw.js|.*\\.svg$|.*\\.png$|.*\\.ico$).*)',
  ],
}
