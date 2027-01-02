'use client'

import { useId, useState } from 'react'
import Link from 'next/link'

const inputClass =
  'w-full px-3 py-2.5 text-sm rounded-lg border border-line bg-white text-ink placeholder:text-ink-faint focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand'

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
        <p className="text-sm text-ink-muted mb-5">Your password has been updated.</p>
        <Link
          href="/login"
          className="inline-block w-full py-2.5 text-sm font-medium text-white bg-brand-strong rounded-lg hover:bg-brand-strong-hover transition-colors"
        >
          Sign in
        </Link>
      </div>
    )
  }

  if (!token) {
    return (
      <p className="text-sm text-center text-ink-muted">
        This link is missing its token.{' '}
        <Link href="/forgot-password" className="text-brand-strong hover:underline">
          Request a new one
        </Link>
      </p>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="password" className="block text-xs font-medium text-ink mb-1.5">
          New password
        </label>
        <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
      </div>
      <div>
        <label htmlFor="confirm" className="block text-xs font-medium text-ink mb-1.5">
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
      {error && <p id={`${uid}-error`} role="alert" className="text-xs text-danger text-center -mt-1">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="mt-1 w-full py-2.5 text-sm font-medium text-white bg-brand-strong rounded-lg hover:bg-brand-strong-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {loading ? 'Saving…' : 'Update password'}
      </button>
    </form>
  )
}
