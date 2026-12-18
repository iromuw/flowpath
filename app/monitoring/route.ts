// Sentry tunnel: the browser SDK posts events here (tunnel: '/monitoring' in instrumentation-client.ts) and the
// server forwards them to Sentry, so ad blockers that block *.sentry.io don't drop them. It only forwards events for
// our own DSN and rejects others with a 403. Named /monitoring, not /sentry-*, because blockers also match on "sentry".
export { POST } from '@sentry/nextjs/tunnel'
