'use client'

import { useState, useEffect, useId } from 'react'
import { useSession } from 'next-auth/react'

export default function ProfilePage() {
  const { data: session, update: updateSession } = useSession()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const uid = useId()

  useEffect(() => {
    if (session?.user) {
      setName(session.user.name ?? '')
      setEmail(session.user.email ?? '')
    }
  }, [session])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSuccess(false)

    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim() }),
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error ?? 'Failed to save')
        return
      }

      await updateSession({ name: name.trim(), email: email.trim() })
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch {
      setError('Network error, please try again')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="bg-white rounded-xl border border-line p-6">
        <h2 className="text-sm font-semibold text-ink mb-5">Basic info</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor={`${uid}-name`} className="block text-xs font-medium text-ink-muted mb-1.5">Name</label>
            <input
              id={`${uid}-name`}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full px-3 py-2 text-sm rounded-lg border border-line bg-field text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-transparent transition-colors"
            />
          </div>

          <div>
            <label htmlFor={`${uid}-email`} className="block text-xs font-medium text-ink-muted mb-1.5">Email</label>
            <input
              id={`${uid}-email`}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
              className="w-full px-3 py-2 text-sm rounded-lg border border-line bg-field text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-transparent transition-colors"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-danger bg-danger-subtle px-3 py-2 rounded-lg">{error}</p>
          )}
          {success && (
            <p role="status" className="text-xs text-brand-strong bg-subtle px-3 py-2 rounded-lg">Saved</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-brand-strong rounded-lg hover:bg-brand-strong-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {saving && (
              <span aria-hidden="true" className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            )}
            Save
          </button>
        </form>
      </div>
    </div>
  )
}
