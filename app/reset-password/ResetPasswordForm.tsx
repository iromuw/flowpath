'use client'

import { useId, useState } from 'react'
import Link from 'next/link'

const inputClass =
  'w-full px-3 py-2.5 text-sm rounded-lg border border-[rgba(26,101,90,0.20)] bg-white text-[#1A2520] placeholder:text-[#51736E] focus:outline-none focus:border-[#0FA878] focus:ring-1 focus:ring-[#0FA878]'

export function ResetPasswordForm({ token }: { token: string }) {
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)
  const uid = useId()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const password = form.get('password') as string
    if (password !== form.get('confirm')) return setError('Passwords do not match')

    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/password-reset/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) setDone(true)
      else setError(data.error ?? 'Something went wrong. Try again.')
    } catch {
      setError('Network error. Try again.')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="text-center">
        <p className="text-sm text-[#3F786C] mb-5">Your password has been updated.</p>
        <Link
          href="/login"
          className="inline-block w-full py-2.5 text-sm font-medium text-white bg-[#0B7D59] rounded-lg hover:bg-[#09684A] transition-colors"
        >
          Sign in
        </Link>
      </div>
    )
  }

  if (!token) {
    return (
      <p className="text-sm text-center text-[#3F786C]">
        This link is missing its token.{' '}
        <Link href="/forgot-password" className="text-[#0B7D59] hover:underline">
          Request a new one
        </Link>
      </p>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="password" className="block text-xs font-medium text-[#1A2520] mb-1.5">
          New password
        </label>
        <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
      </div>
      <div>
        <label htmlFor="confirm" className="block text-xs font-medium text-[#1A2520] mb-1.5">
          Repeat new password
        </label>
        <input
          id="confirm"
          name="confirm"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${uid}-error` : undefined}
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
      </div>
      {error && <p id={`${uid}-error`} role="alert" className="text-xs text-[#C0392B] text-center -mt-1">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="mt-1 w-full py-2.5 text-sm font-medium text-white bg-[#0B7D59] rounded-lg hover:bg-[#09684A] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {loading ? 'Saving…' : 'Update password'}
      </button>
    </form>
  )
}
