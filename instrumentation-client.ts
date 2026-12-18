import * as Sentry from '@sentry/nextjs'

// Errors only: Core Web Vitals come from Vercel Speed Insights, so client tracing is left out
// (see bundleSizeOptimizations.excludeTracing in next.config.ts). Without a DSN, Sentry stays disabled.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  // Send through our own server (app/monitoring/route.ts) so ad blockers don't drop events.
  tunnel: '/monitoring',
})
