'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    const email = new FormData(e.currentTarget).get('email') as string
    await fetch('/api/password-reset/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    }).catch(() => {})
    setLoading(false)
    setSent(true)
  }

  return (
    <main id="main-content" className="min-h-screen bg-page flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl border border-line p-8 w-full max-w-sm shadow-sm">
        <div className="flex justify-center mb-6">
          <Image src="/favicon.svg" alt="Flowpath" width={40} height={40} style={{ height: '40px', width: 'auto' }} />
        </div>
        <h1 className="text-xl font-semibold text-ink text-center mb-1">Reset your password</h1>

        {sent ? (
          <p className="text-sm text-ink-muted text-center mt-4 mb-6">
            If that email has an account, a reset link has been sent to the account owner&apos;s Telegram. It works
            for 30 minutes.
          </p>
        ) : (
          <>
            <p className="text-sm text-ink-muted text-center mb-7">We&apos;ll send a reset link to Telegram</p>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label htmlFor="email" className="block text-xs font-medium text-ink mb-1.5">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-line bg-white text-ink placeholder:text-ink-faint focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="mt-1 w-full py-2.5 text-sm font-medium text-white bg-brand-strong rounded-lg hover:bg-brand-strong-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
          </>
        )}

        <p className="text-xs text-center mt-5">
          <Link href="/login" className="text-ink-muted hover:text-brand-strong hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </main>
  )
}
