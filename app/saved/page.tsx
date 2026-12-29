'use client'

import { Suspense, useState, useEffect, useCallback, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { SavedJob, STATUS_LABELS } from '@/lib/types'
import { useCampaign } from '@/app/contexts/CampaignContext'
import { PageShell } from '@/app/components/PageShell'
import { ConfirmDeleteModal } from '@/app/components/ConfirmDeleteModal'
import { SaveJobModal } from './SaveJobModal'
import { SavedJobsTable, PAGE_SIZE_OPTIONS } from './SavedJobsTable'
import { paginate } from './paginate'

type Filter = 'NOT_APPLIED' | 'APPLIED' | 'ALL'
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'NOT_APPLIED', label: 'Not applied' },
  { key: 'APPLIED', label: 'Applied' },
  { key: 'ALL', label: 'All' },
]

function SavedJobsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { activeCampaign } = useCampaign()

  const filter: Filter = FILTERS.some((f) => f.key === searchParams.get('filter')) ? (searchParams.get('filter') as Filter) : 'NOT_APPLIED'
  const sizeParam = Number(searchParams.get('pageSize'))
  const pageSize = PAGE_SIZE_OPTIONS.includes(sizeParam) ? sizeParam : 10
  const pageParam = Number(searchParams.get('page') ?? '1') || 1

  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set())
  const [confirming, setConfirming] = useState<SavedJob | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const scrollRef = useRef<HTMLDivElement>(null)

  const fetchJobs = useCallback(async () => {
    try {
      const res = await fetch('/api/saved-jobs')
      if (res.status === 401) return router.replace('/login')
      if (res.ok) setSavedJobs(await res.json())
    } catch {
      // leave state intact on error
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    fetchJobs()
  }, [fetchJobs])

  function updateUrl(updates: { filter?: Filter; page?: number; pageSize?: number }) {
    const params = new URLSearchParams(searchParams.toString())
    for (const [k, v] of Object.entries(updates)) params.set(k, String(v))
    // Not router.replace: after a hard load with a query string, Next 16.2.4 keeps navigating to the old query.
    window.history.replaceState(null, '', `/saved?${params.toString()}`)
    // Selection is per view: changing filter or page starts fresh so nothing hidden stays selected.
    setSelectedIds(new Set())
  }

  // Returns false on failure; a 401 sends you to login.
  async function postDismiss(ids: string[], dismissed: boolean) {
    try {
      const res = await fetch('/api/saved-jobs/dismiss', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids, dismissed }),
      })
      if (res.status === 401) router.replace('/login')
      return res.ok
    } catch {
      return false
    }
  }

  // Hide right away and offer Undo instead of asking first: it's cheap to reverse.
  async function dismiss(targets: SavedJob[]) {
    const ids = targets.map((j) => j.id)
    setSelectedIds(new Set())
    setSavedJobs((list) => list.filter((j) => !ids.includes(j.id)))
    if (await postDismiss(ids, true)) {
      toast.success(ids.length === 1 ? `Dismissed ${targets[0].job_title}` : `Dismissed ${ids.length} jobs`, {
        action: {
          label: 'Undo',
          onClick: async () => {
            if (!(await postDismiss(ids, false))) toast.error('Could not undo — try again')
            void fetchJobs()
          },
        },
      })
    } else {
      toast.error('Could not dismiss — try again')
    }
    void fetchJobs()
  }

  // Optimistic: flip the row locally, then refetch; on failure put it back.
  async function setApplied(job: SavedJob, apply: boolean) {
    setPendingIds((s) => new Set(s).add(job.id))
    setSavedJobs((list) =>
      list.map((j) =>
        j.id === job.id ? { ...j, application_id: apply ? 'pending' : null, application: apply ? j.application : null } : j,
      ),
    )
    try {
      const res = await fetch(`/api/saved-jobs/${job.id}/apply`, {
        method: apply ? 'POST' : 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: apply ? JSON.stringify({ campaign_id: activeCampaign?.id ?? null }) : undefined,
      })
      if (res.status === 401) return router.replace('/login')
      if (!res.ok) throw new Error(String(res.status))
      // The row leaves the "Not applied" view, so say what happened and offer a way back.
      if (apply)
        toast.success(`Marked ${job.job_title} as applied`, {
          action: { label: 'Undo', onClick: () => void setApplied({ ...job, application_id: 'pending' }, false) },
        })
      await fetchJobs()
    } catch {
      // Revert now, then reload: the snapshot may be stale (e.g. ticked in another tab).
      setSavedJobs((list) => list.map((j) => (j.id === job.id ? job : j)))
      toast.error('Could not update — try again')
      void fetchJobs()
    } finally {
      setPendingIds((s) => {
        const next = new Set(s)
        next.delete(job.id)
        return next
      })
    }
  }

  function handleToggle(job: SavedJob) {
    if (pendingIds.has(job.id)) return
    if (!job.application_id) return void setApplied(job, true)
    // Unmarking deletes the application and its history, so always ask.
    setConfirming(job)
  }

  function changePage(p: number) {
    updateUrl({ page: p })
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }

  const appliedCount = savedJobs.filter((j) => j.application_id).length
  const counts: Record<Filter, number> = {
    NOT_APPLIED: savedJobs.length - appliedCount,
    APPLIED: appliedCount,
    ALL: savedJobs.length,
  }
  const filtered = savedJobs.filter((j) => (filter === 'ALL' ? true : filter === 'APPLIED' ? !!j.application_id : !j.application_id))
  const { visible, page, totalPages } = paginate(filtered, pageParam, pageSize)
  const selectedJobs = savedJobs.filter((j) => selectedIds.has(j.id) && !j.application_id)

  function toggleSelect(id: string) {
    setSelectedIds((s) => {
      const next = new Set(s)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    const ids = visible.filter((j) => !j.application_id).map((j) => j.id)
    setSelectedIds((s) => (ids.every((id) => s.has(id)) ? new Set() : new Set(ids)))
  }

  return (
    <PageShell>
      {/* Topbar */}
      <div className="bg-white border-b border-[rgba(26,101,90,0.15)] px-6 py-3.5 flex items-center justify-between flex-shrink-0">
        <h1 className="text-base font-medium text-[#1A2520]">Saved Jobs</h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0B7D59] rounded-lg transition-colors hover:bg-[#09684A]"
        >
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M7 2v10M2 7h10" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          Save job
        </button>
      </div>

      {/* Content */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div
              role="status"
              aria-label="Loading"
              className="w-7 h-7 border-2 border-[rgba(26,101,90,0.15)] border-t-[#3F786C] rounded-full animate-spin"
            />
          </div>
        ) : savedJobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#E6F4F1] flex items-center justify-center">
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none">
                <path d="M5 3h12a1 1 0 0 1 1 1v15l-7-4-7 4V4a1 1 0 0 1 1-1z" stroke="#3F786C" strokeWidth="1.5" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-[#1A2520]">No saved jobs yet</p>
              <p className="text-xs text-[#3F786C] mt-1">You&apos;ll be able to save jobs here before applying.</p>
            </div>
            <button
              onClick={() => setShowModal(true)}
              className="mt-1 px-4 py-2 text-sm font-medium text-white bg-[#0B7D59] rounded-lg transition-colors hover:bg-[#09684A]"
            >
              + Save job
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 min-h-7">
              <div role="group" aria-label="Filter saved jobs" className="flex gap-1.5">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={filter === f.key}
                    onClick={() => updateUrl({ filter: f.key, page: 1 })}
                    className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors whitespace-nowrap ${
                      filter === f.key
                        ? 'text-white bg-[#0B7D59] border-transparent'
                        : 'border-[rgba(26,101,90,0.15)] text-[#3F786C] bg-transparent hover:bg-[#E6F4F1]'
                    }`}
                  >
                    {f.label} <span className="tabular-nums opacity-70">{counts[f.key]}</span>
                  </button>
                ))}
              </div>
              {selectedJobs.length > 0 && (
                <div className="flex items-center gap-2 text-xs text-[#3F786C]">
                  <span aria-live="polite">{selectedJobs.length} selected</span>
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set())}
                    className="px-2.5 py-1 rounded-lg hover:text-[#1A2520] transition-colors"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => void dismiss(selectedJobs)}
                    className="px-2.5 py-1 font-medium text-[#C0392B] border border-[rgba(192,57,43,0.3)] rounded-lg hover:bg-[#F5E8E8] transition-colors"
                  >
                    Dismiss {selectedJobs.length}
                  </button>
                </div>
              )}
            </div>
            {filtered.length === 0 ? (
              <p className="py-12 text-center text-sm text-[#3F786C]">No jobs in this view</p>
            ) : (
              <SavedJobsTable
                jobs={visible}
                page={page}
                pageSize={pageSize}
                totalCount={filtered.length}
                totalPages={totalPages}
                pendingIds={pendingIds}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelect}
                onToggleSelectAll={toggleSelectAll}
                onToggleApplied={handleToggle}
                onDismiss={(job) => void dismiss([job])}
                onPageChange={changePage}
                onPageSizeChange={(s) => updateUrl({ pageSize: s, page: 1 })}
              />
            )}
          </div>
        )}
      </div>

      {showModal && (
        <SaveJobModal
          onClose={() => setShowModal(false)}
          onCreated={() => {
            toast.success('Job saved')
            void fetchJobs()
          }}
        />
      )}

      {confirming?.application && (
        <ConfirmDeleteModal
          title={`${confirming.job_title} at ${confirming.company}`}
          subtitle={`It is at ${STATUS_LABELS[confirming.application.current_status]}. Unmarking it deletes the application.`}
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            const job = confirming
            setConfirming(null)
            void setApplied(job, false)
          }}
        />
      )}
    </PageShell>
  )
}

export default function SavedJobsPage() {
  return (
    <Suspense>
      <SavedJobsContent />
    </Suspense>
  )
}
