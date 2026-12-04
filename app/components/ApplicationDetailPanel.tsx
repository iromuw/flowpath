'use client'

import { useState, useEffect, useId } from 'react'
import {
  Application,
  ApplicationStatus,
  JobType,
  WorkMode,
  STATUS_LABELS,
  JOB_TYPE_LABELS,
  WORK_MODE_LABELS,
  ALL_STATUSES,
} from '@/lib/types'
import { usePlatforms } from '@/app/hooks/usePlatforms'
import { useDialog } from '@/app/hooks/useDialog'
import { StatusBadge } from './StatusBadge'
import { ConfirmDeleteModal } from './ConfirmDeleteModal'

interface Props {
  applicationId: string | null
  onClose: () => void
  onStatusUpdated: () => void
}

const inputCls =
  'w-full border border-[rgba(26,101,90,0.15)] rounded-lg px-3 py-1.5 text-sm bg-[#E6F4F1] text-[#1A2520] placeholder:text-[#51736E] focus:outline-none focus:ring-2 focus:ring-[#0FA878]/30 focus:border-transparent'

interface EditData {
  job_title: string
  company: string
  location: string
  submitted_date: string
  platform_id: string
  job_type: JobType
  work_mode: WorkMode
  job_url: string
  company_url: string
  salary_range: string
  notes: string
}

export function ApplicationDetailPanel({ applicationId, onClose, onStatusUpdated }: Props) {
  const [app, setApp] = useState<Application | null>(null)
  const [loading, setLoading] = useState(false)
  const [newStatus, setNewStatus] = useState<ApplicationStatus>('SUBMITTED')
  const [updating, setUpdating] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editData, setEditData] = useState<EditData | null>(null)
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const { active: platforms } = usePlatforms()
  const uid = useId()

  useEffect(() => {
    if (!applicationId) {
      setApp(null)
      setIsEditing(false)
      setConfirmDelete(false)
      return
    }
    setLoading(true)
    setIsEditing(false)
    setConfirmDelete(false)
    fetch(`/api/applications/${applicationId}`)
      .then((r) => r.json())
      .then((data) => {
        setApp(data)
        setNewStatus(data.current_status)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [applicationId])

  function startEditing() {
    if (!app) return
    setEditData({
      job_title: app.job_title,
      company: app.company,
      location: app.location,
      submitted_date: app.submitted_date.split('T')[0],
      platform_id: app.platform_id ?? '',
      job_type: app.job_type,
      work_mode: app.work_mode,
      job_url: app.job_url ?? '',
      company_url: app.company_url ?? '',
      salary_range: app.salary_range ?? '',
      notes: app.notes ?? '',
    })
    setEditError('')
    setIsEditing(true)
  }

  function cancelEditing() {
    setIsEditing(false)
    setEditData(null)
    setEditError('')
  }

  async function handleSave() {
    if (!app || !editData) return
    setSaving(true)
    setEditError('')
    try {
      const res = await fetch(`/api/applications/${app.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...editData,
          platform_id: editData.platform_id || null,
          job_url: editData.job_url || null,
          company_url: editData.company_url || null,
          salary_range: editData.salary_range || null,
          notes: editData.notes || null,
        }),
      })
      if (res.ok) {
        const updated = await res.json()
        setApp(updated)
        setIsEditing(false)
        setEditData(null)
        onStatusUpdated()
      } else {
        const json = await res.json()
        setEditError(json.error ?? 'Save failed.')
      }
    } catch {
      setEditError('Network error. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!app) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/applications/${app.id}`, { method: 'DELETE' })
      if (res.ok) {
        onClose()
        onStatusUpdated()
      }
    } catch {
      // network error — stay open
    } finally {
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  async function handleStatusUpdate() {
    if (!app || newStatus === app.current_status) return
    setUpdating(true)
    try {
      const res = await fetch(`/api/applications/${app.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_status: newStatus }),
      })
      if (res.ok) {
        const updated = await res.json()
        setApp(updated)
        onStatusUpdated()
      }
    } catch {
      // network error — leave state as-is
    } finally {
      setUpdating(false)
    }
  }

  const isOpen = !!applicationId
  // Like the backdrop and close button, Escape does nothing while unsaved edits are open.
  const dialogRef = useDialog<HTMLDivElement>(isOpen, () => {
    if (!isEditing) onClose()
  })

  return (
    <>
      {isOpen && (
        <div
          role="presentation"
          className="fixed inset-0 z-40 bg-black/20 transition-opacity"
          onClick={isEditing ? undefined : onClose}
        />
      )}

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={app ? `${uid}-title` : undefined}
        aria-label={app ? undefined : 'Application details'}
        inert={!isOpen}
        tabIndex={-1}
        className={`fixed inset-x-0 bottom-0 md:inset-y-0 md:right-0 md:left-auto md:bottom-auto z-50 h-[90vh] w-full md:h-full md:w-[420px] lg:w-[440px] bg-white shadow-2xl flex flex-col rounded-t-2xl md:rounded-none transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-y-0 md:translate-x-0' : 'translate-y-full md:translate-y-0 md:translate-x-full'
        }`}
      >
        {/* Drag handle (mobile only) */}
        <div aria-hidden="true" className="w-10 h-1 bg-gray-300 rounded-full mx-auto mt-3 mb-1 md:hidden flex-shrink-0" />

        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-[rgba(26,101,90,0.15)]">
          <div className="flex-1 min-w-0 pr-4">
            {app ? (
              <>
                <h2 id={`${uid}-title`} className="font-semibold text-[#1A2520] truncate">{app.job_title}</h2>
                <p className="text-sm text-[#3F786C] mt-0.5">
                  {app.company} · {app.location}
                </p>
              </>
            ) : (
              <div className="h-5 w-40 bg-[#E6F4F1] rounded animate-pulse" />
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {app && !isEditing && (
              <>
                <button
                  onClick={startEditing}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#3F786C] border border-[rgba(26,101,90,0.2)] rounded-lg hover:bg-[#E6F4F1] transition-colors"
                >
                  <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path
                      d="M8.5 1.5a1.414 1.414 0 012 2L4 10H2v-2L8.5 1.5z"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Edit
                </button>
                <button
                  onClick={() => setConfirmDelete(true)}
                  type="button"
                  aria-label="Delete application"
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#F5E8E8] text-[#51736E] hover:text-[#C0392B] transition-colors"
                  title="Delete application"
                >
                  <svg aria-hidden="true" width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </>
            )}
            {!isEditing && (
              <button
                onClick={onClose}
                type="button"
                aria-label="Close"
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#E6F4F1] text-[#3F786C] transition-colors"
              >
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        {loading && (
          <div className="flex-1 flex items-center justify-center">
            <div role="status" aria-label="Loading" className="w-6 h-6 border-2 border-[rgba(26,101,90,0.15)] border-t-[#3F786C] rounded-full animate-spin" />
          </div>
        )}

        {!loading && app && !isEditing && (
          <div className="flex-1 overflow-y-auto">
            <div className="p-6 space-y-6">
              <StatusBadge status={app.current_status} />

              <div className="grid grid-cols-2 gap-3">
                {app.platform && <Detail label="Platform" value={app.platform.name} />}
                <Detail label="Job Type" value={JOB_TYPE_LABELS[app.job_type]} />
                <Detail label="Work Mode" value={WORK_MODE_LABELS[app.work_mode]} />
                <Detail
                  label="Applied"
                  value={new Date(app.submitted_date).toLocaleDateString('en-AU', {
                    timeZone: 'Australia/Sydney',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                />
                {app.salary_range && <Detail label="Salary" value={app.salary_range} />}
              </div>

              {(app.job_url || app.company_url) && (
                <div className="flex gap-2 flex-wrap">
                  {app.job_url && (
                    <a
                      href={app.job_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs px-3 py-1.5 rounded-full border border-[rgba(26,101,90,0.15)] text-[#3F786C] hover:bg-[#E6F4F1] transition-colors"
                    >
                      View job posting ↗
                    </a>
                  )}
                  {app.company_url && (
                    <a
                      href={app.company_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs px-3 py-1.5 rounded-full border border-[rgba(26,101,90,0.15)] text-[#3F786C] hover:bg-[#E6F4F1] transition-colors"
                    >
                      Company website ↗
                    </a>
                  )}
                </div>
              )}

              {app.notes && (
                <div>
                  <p className="text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-2">
                    Notes
                  </p>
                  <p className="text-sm text-[#1A2520] whitespace-pre-wrap leading-relaxed">
                    {app.notes}
                  </p>
                </div>
              )}

              <div>
                <p className="text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-3">
                  Timeline
                </p>
                <ol className="relative border-l border-[rgba(26,101,90,0.15)] space-y-4 ml-2">
                  {app.status_history.map((entry, i) => (
                    <li key={entry.id} className="ml-5">
                      <span
                        className={`absolute -left-2.5 flex h-5 w-5 items-center justify-center rounded-full ring-2 ring-white text-[10px] font-semibold ${
                          i === app.status_history.length - 1
                            ? 'bg-[#0B7D59] text-white'
                            : 'bg-[#E6F4F1] text-[#3F786C]'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge status={entry.status} />
                        <time className="text-xs text-[#3F786C]">
                          {new Date(entry.changed_at).toLocaleString('en-AU', {
                            timeZone: 'Australia/Sydney',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </time>
                      </div>
                      {entry.note && (
                        <p className="mt-1 text-xs text-[#3F786C] italic">{entry.note}</p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )}

        {/* Edit form */}
        {!loading && app && isEditing && editData && (
          <div className="flex-1 overflow-y-auto">
            <div className="p-6 space-y-4">
              {editError && (
                <p role="alert" className="text-sm text-[#C0392B] bg-[#F5E8E8] border border-[rgba(192,57,43,0.2)] rounded-lg px-3 py-2">
                  {editError}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`${uid}-job-title`} className="block text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-1">Job Title</label>
                  <input
                    id={`${uid}-job-title`}
                    value={editData.job_title}
                    onChange={(e) => setEditData({ ...editData, job_title: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor={`${uid}-company`} className="block text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-1">Company</label>
                  <input
                    id={`${uid}-company`}
                    value={editData.company}
                    onChange={(e) => setEditData({ ...editData, company: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`${uid}-location`} className="block text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-1">Location</label>
                  <input
                    id={`${uid}-location`}
                    value={editData.location}
                    onChange={(e) => setEditData({ ...editData, location: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor={`${uid}-date-applied`} className="block text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-1">Date Applied</label>
                  <input
                    id={`${uid}-date-applied`}
                    type="date"
                    value={editData.submitted_date}
                    onChange={(e) => setEditData({ ...editData, submitted_date: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor={`${uid}-platform`} className="block text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-1">Platform</label>
                  <select
                    id={`${uid}-platform`}
                    value={editData.platform_id}
                    onChange={(e) => setEditData({ ...editData, platform_id: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">— none —</option>
                    {platforms.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`${uid}-job-type`} className="block text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-1">Job Type</label>
                  <select
                    id={`${uid}-job-type`}
                    value={editData.job_type}
                    onChange={(e) => setEditData({ ...editData, job_type: e.target.value as JobType })}
                    className={inputCls}
                  >
                    <option value="FULL_TIME">Full Time</option>
                    <option value="PART_TIME">Part Time</option>
                    <option value="CONTRACT">Contract</option>
                    <option value="CASUAL">Casual</option>
                  </select>
                </div>
                <div>
                  <label htmlFor={`${uid}-work-mode`} className="block text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-1">Work Mode</label>
                  <select
                    id={`${uid}-work-mode`}
                    value={editData.work_mode}
                    onChange={(e) => setEditData({ ...editData, work_mode: e.target.value as WorkMode })}
                    className={inputCls}
                  >
                    <option value="HYBRID">Hybrid</option>
                    <option value="ONSITE">On-site</option>
                    <option value="REMOTE">Remote</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`${uid}-job-url`} className="block text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-1">Job URL</label>
                  <input
                    id={`${uid}-job-url`}
                    type="url"
                    value={editData.job_url}
                    onChange={(e) => setEditData({ ...editData, job_url: e.target.value })}
                    placeholder="https://..."
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor={`${uid}-company-url`} className="block text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-1">Company URL</label>
                  <input
                    id={`${uid}-company-url`}
                    type="url"
                    value={editData.company_url}
                    onChange={(e) => setEditData({ ...editData, company_url: e.target.value })}
                    placeholder="https://..."
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label htmlFor={`${uid}-salary-range`} className="block text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-1">Salary Range</label>
                <input
                  id={`${uid}-salary-range`}
                  value={editData.salary_range}
                  onChange={(e) => setEditData({ ...editData, salary_range: e.target.value })}
                  placeholder="e.g. $100k–$120k"
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor={`${uid}-notes`} className="block text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-1">Notes</label>
                <textarea
                  id={`${uid}-notes`}
                  rows={4}
                  value={editData.notes}
                  onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                  placeholder="Any notes about this role..."
                  className={inputCls}
                />
              </div>
            </div>
          </div>
        )}

        {/* Footer: status update (view mode) */}
        {!loading && app && !isEditing && (
          <div className="px-6 py-4 border-t border-[rgba(26,101,90,0.15)] space-y-2">
            <label htmlFor={`${uid}-update-status`} className="block text-xs font-medium text-[#3F786C]">Update status</label>
            <div className="flex gap-2">
              <select
                id={`${uid}-update-status`}
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as ApplicationStatus)}
                className="flex-1 border border-[rgba(26,101,90,0.15)] rounded-lg px-3 py-2 text-sm text-[#1A2520] bg-[#E6F4F1] focus:outline-none focus:ring-2 focus:ring-[#0FA878]/30"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
              <button
                onClick={handleStatusUpdate}
                disabled={updating || newStatus === app.current_status}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0B7D59] rounded-lg hover:bg-[#09684A] transition-colors disabled:opacity-40 flex items-center gap-1.5"
              >
                {updating && (
                  <span aria-hidden="true" className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                )}
                Save
              </button>
            </div>
          </div>
        )}

        {/* Footer: edit actions */}
        {!loading && app && isEditing && (
          <div className="px-6 py-4 border-t border-[rgba(26,101,90,0.15)] flex gap-2 justify-end">
            <button
              onClick={cancelEditing}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-[#1A6B5A] border border-[#1A6B5A] rounded-lg hover:bg-[#E6F4F1] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B7D59] rounded-lg hover:bg-[#09684A] transition-colors disabled:opacity-60 flex items-center gap-1.5"
            >
              {saving && (
                <span aria-hidden="true" className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              )}
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        )}
      </div>

      {confirmDelete && app && (
        <ConfirmDeleteModal
          title={app.job_title}
          subtitle={app.company}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
          loading={deleting}
        />
      )}
    </>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-semibold text-[#3F786C] uppercase tracking-wider mb-0.5">
        {label}
      </dt>
      <dd className="text-sm text-[#1A2520]">{value}</dd>
    </div>
  )
}
