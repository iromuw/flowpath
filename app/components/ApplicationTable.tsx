'use client'

import { useState, useEffect, useId } from 'react'
import { useDialog } from '@/app/hooks/useDialog'
import { Application, WORK_MODE_LABELS } from '@/lib/types'
import { StatusBadge } from './StatusBadge'

export type DashboardFilter = 'ALL' | 'INTERVIEWS' | 'NO_REPLY' | 'OFFER' | 'UNSUCCESSFUL'
export type SortOrder = 'newest' | 'oldest'

const FILTERS: { key: DashboardFilter; label: string; dotColor: string }[] = [
  { key: 'ALL',          label: 'All',          dotColor: 'var(--color-brand)' },
  { key: 'INTERVIEWS',   label: 'Interviews',   dotColor: 'var(--color-status-interview)' },
  { key: 'NO_REPLY',     label: 'No reply',     dotColor: 'var(--color-status-no-reply)' },
  { key: 'OFFER',        label: 'Offers',       dotColor: 'var(--color-status-offer)' },
  { key: 'UNSUCCESSFUL', label: 'Unsuccessful', dotColor: 'var(--color-status-rejected)' },
]

const PAGE_SIZE_OPTIONS = [10, 20, 30, 50]

interface ApplicationTableProps {
  applications: Application[]
  filter: DashboardFilter
  onFilterChange: (f: DashboardFilter) => void
  onRowClick: (id: string) => void
  title?: string
  currentPage?: number
  onPageChange?: (page: number) => void
  currentPageSize?: number
  onPageSizeChange?: (size: number) => void
  dateFrom?: string
  dateTo?: string
  onDateFromChange?: (v: string) => void
  onDateToChange?: (v: string) => void
  search?: string
  onSearchChange?: (v: string) => void
  sortOrder?: SortOrder
  onSortOrderChange?: (v: SortOrder) => void
  onClearAll?: () => void
}

export function ApplicationTable({
  applications,
  filter,
  onFilterChange,
  onRowClick,
  title = 'Applications',
  currentPage: controlledPage,
  onPageChange,
  currentPageSize: controlledPageSize,
  onPageSizeChange,
  dateFrom = '',
  dateTo = '',
  onDateFromChange,
  onDateToChange,
  search = '',
  onSearchChange,
  sortOrder = 'newest',
  onSortOrderChange,
  onClearAll,
}: ApplicationTableProps) {
  const isControlled = controlledPage !== undefined && onPageChange !== undefined

  const [localPage, setLocalPage] = useState(1)
  const [localPageSize, setLocalPageSize] = useState(10)
  const [filterSheetOpen, setFilterSheetOpen] = useState(false)
  const uid = useId()
  const filterSheetRef = useDialog<HTMLDivElement>(filterSheetOpen, () => setFilterSheetOpen(false))

  const currentPage = isControlled ? controlledPage : localPage
  const pageSize = isControlled && controlledPageSize !== undefined ? controlledPageSize : localPageSize

  function handlePageChange(page: number) {
    if (isControlled) onPageChange!(page)
    else setLocalPage(page)
  }

  function handlePageSizeChange(size: number) {
    if (isControlled && onPageSizeChange) onPageSizeChange(size)
    else { setLocalPageSize(size); setLocalPage(1) }
  }

  useEffect(() => {
    if (!isControlled) setLocalPage(1)
  }, [filter, localPageSize, isControlled])

  const totalPages = Math.max(1, Math.ceil(applications.length / pageSize))
  const start = (currentPage - 1) * pageSize
  const visible = applications.slice(start, start + pageSize)

  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
    .reduce<(number | '...')[]>((acc, p, i, arr) => {
      if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push('...')
      acc.push(p)
      return acc
    }, [])

  const hasActiveFilter = search || dateFrom || dateTo || filter !== 'ALL'
  const activeSheetFilterCount = [filter !== 'ALL', !!dateFrom, !!dateTo].filter(Boolean).length

  function clearAll() {
    onClearAll?.()
  }

  const inputClass =
    'w-full px-3 py-2 text-sm border border-line rounded-lg text-ink bg-field placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-transparent transition-colors'

  return (
    <div className="bg-white rounded-xl border border-line overflow-hidden hover:border-line-strong transition-colors">

      {/* Title row */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 px-4 py-3 border-b border-line">
        <h2 className="text-sm font-medium text-ink">{title}</h2>
      </div>

      {/* Unified filter bar — Applications page, desktop */}
      {/* Mobile: search + filter icon */}
      <div className="md:hidden px-4 py-2.5 border-b border-line bg-subtle/20 flex items-center gap-2">
        <div className="relative flex-1">
          <svg aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none" width="14" height="14" viewBox="0 0 14 14" fill="none">
            <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.4" />
            <path d="M9.5 9.5L12.5 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <input
            aria-label="Search applications"
            type="text"
            placeholder="Search job title, company…"
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="w-full pl-9 pr-3 py-[7px] text-sm border border-line rounded-lg text-ink placeholder:text-ink-faint bg-field focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-transparent transition-colors"
          />
        </div>
        <button
          onClick={() => setFilterSheetOpen(true)}
          type="button"
          aria-haspopup="dialog"
          aria-label={activeSheetFilterCount > 0 ? `Filters, ${activeSheetFilterCount} active` : 'Filters'}
          className={`flex-shrink-0 p-2 rounded-lg border transition-colors relative ${
            activeSheetFilterCount > 0
              ? 'border-brand text-brand-strong bg-subtle'
              : 'border-line text-ink-muted'
          }`}
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M2 4h12M4.5 8h7M7 12h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          {activeSheetFilterCount > 0 && (
            <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-brand-strong text-white text-[9px] font-bold flex items-center justify-center">
              {activeSheetFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Tablet+: full filter bar */}
      <div className="hidden md:block px-4 py-3 border-b border-line bg-subtle/20">
        <div className="flex items-center gap-2.5 flex-wrap">

          {/* Keyword search */}
          <div className="relative flex-1 min-w-[200px]">
            <svg aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none" width="14" height="14" viewBox="0 0 14 14" fill="none">
              <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.4" />
              <path d="M9.5 9.5L12.5 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
            <input
              aria-label="Search applications"
              type="text"
              placeholder="Search by job title, company or location…"
              value={search}
              onChange={(e) => onSearchChange?.(e.target.value)}
              className="w-full pl-9 pr-3 py-[7px] text-sm border border-line rounded-lg text-ink placeholder:text-ink-faint bg-field focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-transparent transition-colors"
            />
          </div>

          {/* Date range */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative">
              <svg aria-hidden="true" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none" width="13" height="13" viewBox="0 0 13 13" fill="none">
                <rect x="1" y="2.5" width="11" height="9.5" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
                <path d="M1 5.5h11" stroke="currentColor" strokeWidth="1.3" />
                <path d="M4 1v3M9 1v3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
              <input
                aria-label="Applied from"
                type="date"
                value={dateFrom}
                onChange={(e) => onDateFromChange?.(e.target.value)}
                className="pl-[30px] pr-2 py-[7px] text-xs border border-line rounded-lg text-ink bg-white focus:outline-none focus:border-brand transition-colors cursor-pointer"
              />
            </div>
            <span aria-hidden="true" className="text-xs text-ink-faint">—</span>
            <input
              aria-label="Applied to"
              type="date"
              value={dateTo}
              onChange={(e) => onDateToChange?.(e.target.value)}
              className="px-2 py-[7px] text-xs border border-line rounded-lg text-ink bg-white focus:outline-none focus:border-brand transition-colors cursor-pointer"
            />
          </div>

          {/* Status filter */}
          <div className="relative shrink-0">
            <div
              className="absolute left-3 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full pointer-events-none"
              style={{ backgroundColor: FILTERS.find((f) => f.key === filter)?.dotColor ?? 'var(--color-brand)' }}
            />
            <select
              aria-label="Filter by status"
              value={filter}
              onChange={(e) => onFilterChange(e.target.value as DashboardFilter)}
              className="pl-7 pr-6 py-[7px] text-xs border border-line rounded-lg text-ink bg-white focus:outline-none focus:border-brand appearance-none cursor-pointer transition-colors"
            >
              {FILTERS.map((f) => (
                <option key={f.key} value={f.key}>{f.label}</option>
              ))}
            </select>
            <svg aria-hidden="true" className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-ink-faint" width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M2 4l3 3 3-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          {/* Sort order */}
          <div className="relative shrink-0">
            <svg aria-hidden="true" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none" width="13" height="13" viewBox="0 0 13 13" fill="none">
              <path d="M2 3.5h9M3 6.5h7M4.5 9.5h4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
            <select
              aria-label="Sort order"
              value={sortOrder}
              onChange={(e) => onSortOrderChange?.(e.target.value as SortOrder)}
              className="pl-7 pr-6 py-[7px] text-xs border border-line rounded-lg text-ink bg-white focus:outline-none focus:border-brand appearance-none cursor-pointer transition-colors"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
            <svg aria-hidden="true" className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-ink-faint" width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M2 4l3 3 3-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          {/* Clear all */}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearAll}
              className="shrink-0 text-xs text-ink-muted hover:text-ink transition-colors whitespace-nowrap"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Mobile filter bottom sheet */}
      {filterSheetOpen && (
        <div className="fixed inset-0 z-[60] md:hidden flex flex-col justify-end">
          <div
            role="presentation"
            className="absolute inset-0 bg-black/40"
            onClick={() => setFilterSheetOpen(false)}
          />
          <div
            ref={filterSheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${uid}-filters-title`}
            tabIndex={-1}
            className="relative bg-white rounded-t-2xl shadow-xl"
          >
            <div className="p-5 pb-8 space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between">
                <h2 id={`${uid}-filters-title`} className="text-sm font-semibold text-ink">Filters</h2>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setFilterSheetOpen(false)}
                  className="w-7 h-7 flex items-center justify-center rounded-full text-ink-faint hover:text-ink transition-colors"
                >
                  <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              {/* Date range */}
              <div role="group" aria-labelledby={`${uid}-date-range`}>
                <span className="text-xs font-medium text-ink-muted block mb-1.5" id={`${uid}-date-range`}>Date range</span>
                <div className="flex items-center gap-2">
                  <input
                    aria-label="Applied from"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => onDateFromChange?.(e.target.value)}
                    className={`flex-1 ${inputClass}`}
                  />
                  <span aria-hidden="true" className="text-xs text-ink-faint flex-shrink-0">—</span>
                  <input
                    aria-label="Applied to"
                    type="date"
                    value={dateTo}
                    onChange={(e) => onDateToChange?.(e.target.value)}
                    className={`flex-1 ${inputClass}`}
                  />
                </div>
              </div>

              {/* Status */}
              <div>
                <label htmlFor={`${uid}-sheet-status`} className="text-xs font-medium text-ink-muted block mb-1.5">Status</label>
                <div className="relative">
                  <div
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full pointer-events-none"
                    style={{ backgroundColor: FILTERS.find((f) => f.key === filter)?.dotColor ?? 'var(--color-brand)' }}
                  />
                  <select
                    id={`${uid}-sheet-status`}
                    value={filter}
                    onChange={(e) => onFilterChange(e.target.value as DashboardFilter)}
                    className="w-full pl-7 pr-8 py-2 text-sm border border-line rounded-lg text-ink bg-white focus:outline-none focus:border-brand appearance-none cursor-pointer transition-colors"
                  >
                    {FILTERS.map((f) => (
                      <option key={f.key} value={f.key}>{f.label}</option>
                    ))}
                  </select>
                  <svg aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-ink-faint" width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <path d="M2 4l3 3 3-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </div>

              {/* Sort */}
              <div>
                <label htmlFor={`${uid}-sheet-sort`} className="text-xs font-medium text-ink-muted block mb-1.5">Sort by</label>
                <div className="relative">
                  <select
                    id={`${uid}-sheet-sort`}
                    value={sortOrder}
                    onChange={(e) => onSortOrderChange?.(e.target.value as SortOrder)}
                    className="w-full px-3 py-2 text-sm border border-line rounded-lg text-ink bg-white focus:outline-none focus:border-brand appearance-none cursor-pointer transition-colors"
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                  </select>
                  <svg aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-ink-faint" width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <path d="M2 4l3 3 3-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-1">
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() => { clearAll(); setFilterSheetOpen(false) }}
                    className="flex-1 py-2.5 text-sm text-ink-muted border border-line rounded-lg hover:bg-subtle transition-colors"
                  >
                    Clear all
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFilterSheetOpen(false)}
                  className="flex-1 py-2.5 text-sm font-medium text-white bg-brand-strong rounded-lg hover:bg-brand-strong-hover transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="px-4 py-12 text-center text-sm text-ink-muted">
          No applications found.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full table-fixed border-collapse">
            <thead className="bg-subtle">
              <tr>
                <th className="text-left text-[11px] font-medium text-ink-muted px-4 py-2.5 border-b border-line">
                  Job title
                </th>
                <th className="w-[28%] md:w-[22%] lg:w-[18%] text-left text-[11px] font-medium text-ink-muted px-4 py-2.5 border-b border-line">
                  Company
                </th>
                <th className="hidden md:table-cell w-[16%] lg:w-[14%] text-left text-[11px] font-medium text-ink-muted px-4 py-2.5 border-b border-line">
                  Location
                </th>
                <th className="hidden lg:table-cell w-[10%] text-left text-[11px] font-medium text-ink-muted px-4 py-2.5 border-b border-line">
                  Platform
                </th>
                <th className="w-[10%] text-left text-[11px] font-medium text-ink-muted px-4 py-2.5 border-b border-line">
                  Status
                </th>
                <th className="hidden md:table-cell w-[11%] lg:w-[10%] text-left text-[11px] font-medium text-ink-muted px-4 py-2.5 border-b border-line">
                  Applied
                </th>
                <th className="hidden lg:table-cell w-[8%] text-left text-[11px] font-medium text-ink-muted px-4 py-2.5 border-b border-line">
                  Mode
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((app) => (
                <tr
                  key={app.id}
                  onClick={() => onRowClick(app.id)}
                  className="cursor-pointer hover:bg-subtle transition-colors border-b border-line last:border-b-0"
                >
                  <td className="px-4 py-3 text-sm font-medium text-ink">
                    {/* Gives keyboard users a way in; the click bubbles to the row onClick. */}
                    <button type="button" className="text-left">
                      {app.job_title}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-sm text-ink-muted">
                    {app.company}
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 text-sm text-ink-muted overflow-hidden text-ellipsis whitespace-nowrap">
                    {app.location ?? '—'}
                  </td>
                  <td className="hidden lg:table-cell px-4 py-3">
                    <span className="text-sm text-ink-muted">
                      {app.platform?.name ?? '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3 overflow-hidden">
                    <StatusBadge status={app.current_status} />
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 text-sm text-ink-muted whitespace-nowrap">
                    {new Date(app.submitted_date).toLocaleDateString('en-AU', {
                      timeZone: 'Australia/Sydney',
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="hidden lg:table-cell px-4 py-3 text-sm text-ink-muted">
                    {WORK_MODE_LABELS[app.work_mode]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination footer */}
      {applications.length > 0 && (
        <div className="px-4 py-3 border-t border-line flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span>Show</span>
            <select
              aria-label="Applications per page"
              value={pageSize}
              onChange={(e) => handlePageSizeChange(Number(e.target.value))}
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
              {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, applications.length)} of {applications.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous page"
                onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="px-2 py-1 text-xs rounded border border-line text-ink-muted hover:bg-subtle disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                ←
              </button>
              {pageNumbers.map((p, i) =>
                p === '...' ? (
                  <span key={`ellipsis-${i}`} aria-hidden="true" className="px-1 text-xs text-ink-muted">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    aria-label={`Page ${p}`}
                    aria-current={currentPage === p ? 'page' : undefined}
                    onClick={() => handlePageChange(p as number)}
                    className={`min-w-[28px] px-1.5 py-1 text-xs rounded border transition-colors ${
                      currentPage === p
                        ? 'bg-brand-strong text-white border-transparent'
                        : 'border-line text-ink-muted hover:bg-subtle'
                    }`}
                  >
                    {p}
                  </button>
                )
              )}
              <button
                type="button"
                aria-label="Next page"
                onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="px-2 py-1 text-xs rounded border border-line text-ink-muted hover:bg-subtle disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
