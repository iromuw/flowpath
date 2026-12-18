import * as Sentry from '@sentry/nextjs'

// Runs once per server instance (Node.js and Edge). Error tracking only; without a DSN, Sentry stays disabled.
export function register() {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    // API routes catch their errors and console.error them, so those never reach onRequestError.
    integrations: [Sentry.captureConsoleIntegration({ levels: ['error'] })],
  })
}

// Reports uncaught errors from Server Components, Route Handlers, Server Actions and the proxy.
export const onRequestError = Sentry.captureRequestError
