'use client'

import Link from 'next/link'
import type { SavedJob } from '@/lib/types'

export const PAGE_SIZE_OPTIONS = [10, 20, 30, 50]

// Only link http(s) URLs: job_url can be typed by hand in SaveJobModal, so never render e.g. javascript: links.
const safeUrl = (url: string | null) => (url && /^https?:\/\//i.test(url) ? url : null)

const TH = 'text-left text-[11px] font-medium text-[#3F786C] px-4 py-2.5 border-b border-[rgba(26,101,90,0.15)]'
const PAGER_BTN =
  'px-2 py-1 text-xs rounded border border-[rgba(26,101,90,0.15)] text-[#3F786C] hover:bg-[#E6F4F1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors'

interface Props {
  jobs: SavedJob[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  pendingIds: Set<string>
  onToggleApplied: (job: SavedJob) => void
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
  onToggleApplied,
  onPageChange,
  onPageSizeChange,
}: Props) {
  return (
    <div className="bg-white rounded-xl border border-[rgba(26,101,90,0.15)] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full table-fixed border-collapse">
          <thead className="bg-[#E6F4F1]">
            <tr>
              <th className={`${TH} w-16`}>Applied</th>
              <th className={`${TH} w-16`}>Score</th>
              <th className={TH}>Role / Company</th>
              <th className={`${TH} hidden md:table-cell w-[22%]`}>Location</th>
              <th className={`${TH} hidden md:table-cell w-[12%]`}>Platform</th>
              <th className={`${TH} hidden lg:table-cell w-[12%]`}>Salary</th>
              <th className={`${TH} hidden lg:table-cell w-28`}>Saved</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => {
              const url = safeUrl(job.job_url)
              const applied = !!job.application_id
              return (
                <tr
                  key={job.id}
                  className={`border-b border-[rgba(26,101,90,0.15)] last:border-b-0 ${applied ? 'bg-[#F7FBFA]' : ''}`}
                >
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={applied}
                      disabled={pendingIds.has(job.id)}
                      onChange={() => onToggleApplied(job)}
                      aria-label={`Mark ${job.job_title} at ${job.company} as applied`}
                      className="w-4 h-4 accent-[#0B7D59] cursor-pointer disabled:cursor-wait"
                    />
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-[#1A2520] tabular-nums">
                    {job.match_score ?? <span className="text-[#51736E]">—</span>}
                  </td>
                  <td className="px-4 py-3 min-w-0">
                    <p className={`text-sm font-medium truncate ${applied ? 'text-[#51736E]' : 'text-[#1A2520]'}`}>
                      {url ? (
                        <a href={url} target="_blank" rel="noopener noreferrer" className="hover:text-[#0B7D59] hover:underline">
                          {job.job_title}
                        </a>
                      ) : (
                        job.job_title
                      )}
                    </p>
                    <p className="text-xs text-[#3F786C] truncate flex items-center gap-2">
                      <span className="truncate">{job.company}</span>
                      {job.application && (
                        <Link
                          href={`/applications/${job.application.id}`}
                          className="shrink-0 text-[10px] font-medium bg-[#E6F4F1] text-[#0B7D59] px-1.5 py-0.5 rounded hover:underline"
                        >
                          Applied
                        </Link>
                      )}
                    </p>
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 text-sm text-[#3F786C] truncate">{job.location ?? '—'}</td>
                  <td className="hidden md:table-cell px-4 py-3 text-sm text-[#3F786C] truncate">{job.platform?.name ?? '—'}</td>
                  <td className="hidden lg:table-cell px-4 py-3 text-sm text-[#3F786C] truncate">{job.salary_range ?? '—'}</td>
                  <td className="hidden lg:table-cell px-4 py-3 text-sm text-[#3F786C] whitespace-nowrap">
                    {new Date(job.created_at).toLocaleDateString('en-AU', {
                      timeZone: 'Australia/Sydney',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-3 border-t border-[rgba(26,101,90,0.15)] flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-[#3F786C]">
          <span>Show</span>
          <select
            aria-label="Saved jobs per page"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="border border-[rgba(26,101,90,0.15)] rounded px-1.5 py-0.5 text-xs text-[#1A2520] bg-white focus:outline-none focus:border-[#0FA878] cursor-pointer"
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
          <span className="text-xs text-[#3F786C]">
            {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)} of {totalCount}
          </span>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Previous page" onClick={() => onPageChange(page - 1)} disabled={page <= 1} className={PAGER_BTN}>
              ←
            </button>
            <button type="button" aria-label="Next page" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} className={PAGER_BTN}>
              →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
