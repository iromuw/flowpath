'use client'

import Link from 'next/link'
import type { SavedJob } from '@/lib/types'
import { safeUrl } from '@/lib/safeUrl'

export const PAGE_SIZE_OPTIONS = [10, 20, 30, 50]

const TH = 'text-left text-[11px] font-medium text-ink-muted px-4 py-2.5 border-b border-line'
const PAGER_BTN =
  'px-2 py-1 text-xs rounded border border-line text-ink-muted hover:bg-subtle disabled:opacity-40 disabled:cursor-not-allowed transition-colors'

interface Props {
  jobs: SavedJob[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  pendingIds: Set<string>
  selectedIds: Set<string>
  onToggleSelect: (id: string) => void
  onToggleSelectAll: () => void
  onToggleApplied: (job: SavedJob) => void
  onDismiss: (job: SavedJob) => void
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}

export function SavedJobsTable({
  jobs,
  page,
  pageSize,
  totalCount,
  totalPages,
  pendingIds,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onToggleApplied,
  onDismiss,
  onPageChange,
  onPageSizeChange,
}: Props) {
  // Only unapplied jobs can be dismissed, so only they are selectable.
  const selectable = jobs.filter((j) => !j.application_id)
  const selectedHere = selectable.filter((j) => selectedIds.has(j.id)).length
  const allSelected = selectable.length > 0 && selectedHere === selectable.length

  return (
    <div className="bg-white rounded-xl border border-line overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full table-fixed border-collapse">
          <thead className="bg-subtle">
            <tr>
              <th className={`${TH} w-10 pr-0`}>
                {selectable.length > 0 && (
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = selectedHere > 0 && !allSelected
                    }}
                    onChange={onToggleSelectAll}
                    aria-label="Select all unapplied jobs on this page"
                    className="w-4 h-4 accent-brand-strong cursor-pointer align-middle"
                  />
                )}
              </th>
              <th className={`${TH} w-16`}>Score</th>
              <th className={TH}>Role / Company</th>
              <th className={`${TH} hidden md:table-cell w-[22%]`}>Location</th>
              <th className={`${TH} hidden md:table-cell w-[12%]`}>Platform</th>
              <th className={`${TH} hidden lg:table-cell w-[12%]`}>Salary</th>
              <th className={`${TH} hidden lg:table-cell w-28`}>Saved</th>
              <th className={`${TH} w-40`}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => {
              const url = safeUrl(job.job_url)
              const applied = !!job.application_id
              return (
                <tr
                  key={job.id}
                  className={`border-b border-line last:border-b-0 ${
                    selectedIds.has(job.id) ? 'bg-subtle' : applied ? 'bg-subtle/30' : ''
                  }`}
                >
                  <td className="pl-4 py-3">
                    {!applied && (
                      <input
                        type="checkbox"
                        checked={selectedIds.has(job.id)}
                        onChange={() => onToggleSelect(job.id)}
                        aria-label={`Select ${job.job_title} at ${job.company}`}
                        className="w-4 h-4 accent-brand-strong cursor-pointer align-middle"
                      />
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-ink tabular-nums">
                    {job.match_score ?? <span className="text-ink-faint">—</span>}
                  </td>
                  <td className="px-4 py-3 min-w-0">
                    <p className={`text-sm font-medium truncate ${applied ? 'text-ink-faint' : 'text-ink'}`}>
                      {url ? (
                        <a href={url} target="_blank" rel="noopener noreferrer" className="hover:text-brand-strong hover:underline">
                          {job.job_title}
                        </a>
                      ) : (
                        job.job_title
                      )}
                    </p>
                    <p className="text-xs text-ink-muted truncate flex items-center gap-2">
                      <span className="truncate">{job.company}</span>
                      {job.application && (
                        <Link
                          href={`/applications/${job.application.id}`}
                          className="shrink-0 text-[10px] font-medium bg-subtle text-brand-strong px-1.5 py-0.5 rounded hover:underline"
                        >
                          Applied
                        </Link>
                      )}
                    </p>
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 text-sm text-ink-muted truncate">{job.location ?? '—'}</td>
                  <td className="hidden md:table-cell px-4 py-3 text-sm text-ink-muted truncate">{job.platform?.name ?? '—'}</td>
                  <td className="hidden lg:table-cell px-4 py-3 text-sm text-ink-muted truncate">{job.salary_range ?? '—'}</td>
                  <td className="hidden lg:table-cell px-4 py-3 text-sm text-ink-muted whitespace-nowrap">
                    {new Date(job.created_at).toLocaleDateString('en-AU', {
                      timeZone: 'Australia/Sydney',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-3">
                      <button
                        type="button"
                        aria-pressed={applied}
                        disabled={pendingIds.has(job.id)}
                        onClick={() => onToggleApplied(job)}
                        aria-label={`Mark ${job.job_title} at ${job.company} as applied`}
                        className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-wait ${
                          applied
                            ? 'text-brand-strong bg-subtle border-transparent hover:bg-brand/20'
                            : 'text-ink-muted border-line-strong hover:bg-subtle'
                        }`}
                      >
                        {applied ? 'Applied ✓' : 'Mark applied'}
                      </button>
                      {!applied && (
                        <button
                          type="button"
                          title="Dismiss"
                          onClick={() => onDismiss(job)}
                          disabled={pendingIds.has(job.id)}
                          aria-label={`Dismiss ${job.job_title} at ${job.company}`}
                          className="p-1 rounded text-ink-faint hover:text-danger hover:bg-danger-subtle transition-colors disabled:opacity-40"
                        >
                          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none">
                            <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-3 border-t border-line flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span>Show</span>
          <select
            aria-label="Saved jobs per page"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="border border-line rounded px-1.5 py-0.5 text-xs text-ink bg-white focus:outline-none focus:border-brand cursor-pointer"
          >
            {PAGE_SIZE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <span>per page</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-ink-muted">
            {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)} of {totalCount}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous page"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className={PAGER_BTN}
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Next page"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              className={PAGER_BTN}
            >
              →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
