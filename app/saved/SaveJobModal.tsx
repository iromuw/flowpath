'use client'

import { useId, useState } from 'react'
import { useDialog } from '@/app/hooks/useDialog'
import { usePlatforms } from '@/app/hooks/usePlatforms'
import { X } from 'lucide-react'

interface Props {
  onClose: () => void
  onCreated: () => void
}

const inputCls =
  'w-full border border-[rgba(26,101,90,0.15)] rounded-lg px-3 py-2 text-sm text-[#1A2520] bg-[#E6F4F1] placeholder:text-[#51736E] focus:outline-none focus:ring-2 focus:ring-[#0FA878]/30'

export function SaveJobModal({ onClose, onCreated }: Props) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { active: platforms, loading: platformsLoading } = usePlatforms()
  const uid = useId()
  const dialogRef = useDialog<HTMLDivElement>(true, onClose)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const data = Object.fromEntries(new FormData(e.currentTarget))

    try {
      const res = await fetch('/api/saved-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (res.ok) {
        onCreated()
        onClose()
      } else {
        const json = await res.json()
        setError(json.error ?? 'Something went wrong.')
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        tabIndex={-1}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(26,101,90,0.15)]">
          <h2 id={`${uid}-title`} className="text-base font-semibold text-[#1A2520]">Save a job</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#E6F4F1] text-[#3F786C] transition-colors"
            aria-label="Close"
          >
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
          {error && (
            <p role="alert" className="text-sm text-[#C0392B] bg-[#F5E8E8] border border-[rgba(192,57,43,0.2)] rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor={`${uid}-job-title`} className="block text-xs font-medium text-[#3F786C] mb-1">Job Title *</label>
              <input data-autofocus id={`${uid}-job-title`} name="job_title" required className={inputCls} placeholder="e.g. Software Engineer" />
            </div>
            <div>
              <label htmlFor={`${uid}-company`} className="block text-xs font-medium text-[#3F786C] mb-1">Company *</label>
              <input id={`${uid}-company`} name="company" required className={inputCls} placeholder="e.g. Atlassian" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor={`${uid}-location`} className="block text-xs font-medium text-[#3F786C] mb-1">Location</label>
              <input id={`${uid}-location`} name="location" className={inputCls} placeholder="e.g. Sydney, NSW" />
            </div>
            <div>
              <label htmlFor={`${uid}-salary-range`} className="block text-xs font-medium text-[#3F786C] mb-1">Salary Range</label>
              <input id={`${uid}-salary-range`} name="salary_range" className={inputCls} placeholder="e.g. $100k–$120k" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label htmlFor={`${uid}-platform`} className="block text-xs font-medium text-[#3F786C] mb-1">Platform</label>
              <select id={`${uid}-platform`} name="platform_id" className={inputCls} disabled={platformsLoading}>
                <option value="">— none —</option>
                {platforms.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${uid}-job-type`} className="block text-xs font-medium text-[#3F786C] mb-1">Job Type *</label>
              <select id={`${uid}-job-type`} name="job_type" required className={inputCls}>
                <option value="FULL_TIME">Full Time</option>
                <option value="PART_TIME">Part Time</option>
                <option value="CONTRACT">Contract</option>
                <option value="CASUAL">Casual</option>
              </select>
            </div>
            <div>
              <label htmlFor={`${uid}-work-mode`} className="block text-xs font-medium text-[#3F786C] mb-1">Work Mode *</label>
              <select id={`${uid}-work-mode`} name="work_mode" required className={inputCls}>
                <option value="HYBRID">Hybrid</option>
                <option value="ONSITE">On-site</option>
                <option value="REMOTE">Remote</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor={`${uid}-job-url`} className="block text-xs font-medium text-[#3F786C] mb-1">Job URL</label>
              <input id={`${uid}-job-url`} name="job_url" type="url" className={inputCls} placeholder="https://..." />
            </div>
            <div>
              <label htmlFor={`${uid}-company-url`} className="block text-xs font-medium text-[#3F786C] mb-1">Company URL</label>
              <input id={`${uid}-company-url`} name="company_url" type="url" className={inputCls} placeholder="https://..." />
            </div>
          </div>

          <div>
            <label htmlFor={`${uid}-notes-why-interested`} className="block text-xs font-medium text-[#3F786C] mb-1">
              Notes / why interested
            </label>
            <textarea
              id={`${uid}-notes-why-interested`}
              name="notes"
              rows={3}
              className={inputCls}
              placeholder="e.g. Love the product, strong brand, good culture..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-[rgba(26,101,90,0.15)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#1A6B5A] bg-transparent border border-[#1A6B5A] rounded-lg hover:bg-[#E6F4F1] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B7D59] rounded-lg transition-colors hover:bg-[#09684A] disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save job'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
