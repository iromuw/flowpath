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
    <main id="main-content" className="min-h-screen bg-[#F5F2EE] flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl border border-[rgba(26,101,90,0.15)] p-8 w-full max-w-sm shadow-sm">
        <div className="flex justify-center mb-6">
          <Image src="/favicon.svg" alt="Flowpath" width={40} height={40} style={{ height: '40px', width: 'auto' }} />
        </div>
        <h1 className="text-xl font-semibold text-[#1A2520] text-center mb-1">Reset your password</h1>

        {sent ? (
          <p className="text-sm text-[#3F786C] text-center mt-4 mb-6">
            If that email has an account, a reset link has been sent to the account owner&apos;s Telegram. It works
            for 30 minutes.
          </p>
        ) : (
          <>
            <p className="text-sm text-[#3F786C] text-center mb-7">We&apos;ll send a reset link to Telegram</p>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label htmlFor="email" className="block text-xs font-medium text-[#1A2520] mb-1.5">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-[rgba(26,101,90,0.20)] bg-white text-[#1A2520] placeholder:text-[#51736E] focus:outline-none focus:border-[#0FA878] focus:ring-1 focus:ring-[#0FA878]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="mt-1 w-full py-2.5 text-sm font-medium text-white bg-[#0B7D59] rounded-lg hover:bg-[#09684A] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
          </>
        )}

        <p className="text-xs text-center mt-5">
          <Link href="/login" className="text-[#3F786C] hover:text-[#0B7D59] hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </main>
  )
}
