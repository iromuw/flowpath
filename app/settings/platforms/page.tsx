'use client'

import { useState, useEffect, useCallback, useId } from 'react'
import { Plus, Trash2 } from 'lucide-react'

interface JobPlatform {
  id: string
  name: string
  is_active: boolean
  created_at: string
}

export default function PlatformsPage() {
  const [platforms, setPlatforms] = useState<JobPlatform[]>([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const uid = useId()

  const fetchPlatforms = useCallback(async () => {
    try {
      const res = await fetch('/api/platforms')
      if (res.ok) setPlatforms(await res.json())
    } catch {
      // leave existing state intact
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPlatforms()
  }, [fetchPlatforms])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = newName.trim()
    if (!trimmed) return

    setAdding(true)
    setAddError(null)

    try {
      const res = await fetch('/api/platforms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      })

      if (!res.ok) {
        const data = await res.json()
        setAddError(data.error ?? 'Failed to add platform')
        return
      }

      const created: JobPlatform = await res.json()
      setPlatforms((prev) => [...prev, created])
      setNewName('')
    } catch {
      setAddError('Network error, please try again')
    } finally {
      setAdding(false)
    }
  }

  async function handleToggle(platform: JobPlatform) {
    setTogglingId(platform.id)
    try {
      const res = await fetch(`/api/platforms/${platform.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !platform.is_active }),
      })
      if (res.ok) {
        const updated: JobPlatform = await res.json()
        setPlatforms((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      }
    } catch {
      // silently fail; state unchanged
    } finally {
      setTogglingId(null)
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id)
    try {
      const res = await fetch(`/api/platforms/${id}`, { method: 'DELETE' })
      if (res.ok || res.status === 204) {
        setPlatforms((prev) => prev.filter((p) => p.id !== id))
      }
    } catch {
      // silently fail
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-4">
      {/* Add platform */}
      <div className="bg-white rounded-xl border border-line p-6">
        <h2 className="text-sm font-semibold text-ink mb-4">Add platform</h2>
        <form onSubmit={handleAdd} className="flex gap-2">
          <input
            aria-label="Platform name"
            aria-invalid={addError ? true : undefined}
            aria-describedby={addError ? `${uid}-add-error` : undefined}
            type="text"
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value)
              setAddError(null)
            }}
            placeholder="e.g. LinkedIn, Indeed"
            className="flex-1 px-3 py-2 text-sm rounded-lg border border-line bg-field text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-transparent transition-colors"
          />
          <button
            type="submit"
            disabled={adding || !newName.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-brand-strong rounded-lg hover:bg-brand-strong-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            {adding ? (
              <span aria-hidden="true" className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            ) : (
              <Plus size={14} />
            )}
            Add
          </button>
        </form>
        {addError && (
          <p id={`${uid}-add-error`} role="alert" className="mt-2 text-xs text-danger bg-danger-subtle px-3 py-2 rounded-lg">
            {addError}
          </p>
        )}
      </div>

      {/* Platform list */}
      <div className="bg-white rounded-xl border border-line">
        <div className="px-6 py-4 border-b border-line">
          <h2 className="text-sm font-semibold text-ink">
            My platforms
            {!loading && (
              <span className="ml-2 text-xs font-normal text-ink-muted">
                {platforms.length}
              </span>
            )}
          </h2>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div role="status" aria-label="Loading" className="w-6 h-6 border-2 border-line border-t-ink-muted rounded-full animate-spin" />
          </div>
        ) : platforms.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-ink-faint">
            No platforms added yet
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {platforms.map((platform) => (
              <li key={platform.id} className="flex items-center gap-3 px-6 py-3.5">
                {/* Toggle switch */}
                <button
                  onClick={() => handleToggle(platform)}
                  disabled={togglingId === platform.id}
                  type="button"
                  title={platform.is_active ? 'Disable' : 'Enable'}
                  role="switch"
                  aria-checked={platform.is_active}
                  aria-label={`${platform.name} active`}
                  className={`relative w-9 h-5 rounded-full transition-colors flex-shrink-0 focus:outline-none disabled:opacity-60 ${
                    platform.is_active ? 'bg-brand' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                      platform.is_active ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>

                <span
                  className={`flex-1 text-sm ${
                    platform.is_active ? 'text-ink' : 'text-ink-faint'
                  }`}
                >
                  {platform.name}
                </span>

                {!platform.is_active && (
                  <span className="text-[10px] text-ink-faint bg-surface-hover px-2 py-0.5 rounded">
                    Disabled
                  </span>
                )}

                {/* Delete */}
                <button
                  onClick={() => handleDelete(platform.id)}
                  disabled={deletingId === platform.id}
                  type="button"
                  title="Delete"
                  aria-label={`Delete ${platform.name}`}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-ink-faint hover:text-danger hover:bg-danger-subtle transition-colors disabled:opacity-40"
                >
                  {deletingId === platform.id ? (
                    <span aria-hidden="true" className="w-3 h-3 border-2 border-ink-faint/40 border-t-ink-faint rounded-full animate-spin" />
                  ) : (
                    <Trash2 size={14} />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
