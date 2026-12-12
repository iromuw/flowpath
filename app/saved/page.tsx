'use client'

import { Suspense, useState, useEffect, useCallback } from 'react'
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

  const filter: Filter = FILTERS.some((f) => f.key === searchParams.get('filter'))
    ? (searchParams.get('filter') as Filter)
    : 'NOT_APPLIED'
  const sizeParam = Number(searchParams.get('pageSize'))
  const pageSize = PAGE_SIZE_OPTIONS.includes(sizeParam) ? sizeParam : 10
  const pageParam = Number(searchParams.get('page') ?? '1') || 1

  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set())
  const [confirming, setConfirming] = useState<SavedJob | null>(null)

  const fetchJobs = useCallback(async () => {
    try {
      const res = await fetch('/api/saved-jobs')
      if (res.ok) setSavedJobs(await res.json())
    } catch {
      // leave state intact on error
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchJobs()
  }, [fetchJobs])

  function updateUrl(updates: { filter?: Filter; page?: number; pageSize?: number }) {
    const params = new URLSearchParams(searchParams.toString())
    for (const [k, v] of Object.entries(updates)) params.set(k, String(v))
    router.replace(`/saved?${params.toString()}`)
  }

  // Optimistic: flip the row locally, then refetch; on failure put it back.
  async function setApplied(job: SavedJob, apply: boolean) {
    setPendingIds((s) => new Set(s).add(job.id))
    setSavedJobs((list) =>
      list.map((j) => (j.id === job.id ? { ...j, application_id: apply ? 'pending' : null, application: apply ? j.application : null } : j)),
    )
    try {
      const res = await fetch(`/api/saved-jobs/${job.id}/apply`, {
        method: apply ? 'POST' : 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: apply ? JSON.stringify({ campaign_id: activeCampaign?.id ?? null }) : undefined,
      })
      if (!res.ok) throw new Error(String(res.status))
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
    // Unticking deletes the application; ask first if it has moved past Submitted.
    if (job.application && job.application.current_status !== 'SUBMITTED') return setConfirming(job)
    void setApplied(job, false)
  }

  const filtered = savedJobs.filter((j) =>
    filter === 'ALL' ? true : filter === 'APPLIED' ? !!j.application_id : !j.application_id,
  )
  const { visible, page, totalPages } = paginate(filtered, pageParam, pageSize)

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
      <div className="flex-1 overflow-y-auto p-5">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div role="status" aria-label="Loading" className="w-7 h-7 border-2 border-[rgba(26,101,90,0.15)] border-t-[#3F786C] rounded-full animate-spin" />
          </div>
        ) : savedJobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#E6F4F1] flex items-center justify-center">
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none">
                <path
                  d="M5 3h12a1 1 0 0 1 1 1v15l-7-4-7 4V4a1 1 0 0 1 1-1z"
                  stroke="#3F786C"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-[#1A2520]">No saved jobs yet</p>
              <p className="text-xs text-[#3F786C] mt-1">
                You&apos;ll be able to save jobs here before applying.
              </p>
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
                  {f.label}
                </button>
              ))}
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
                onToggleApplied={handleToggle}
                onPageChange={(p) => updateUrl({ page: p })}
                onPageSizeChange={(s) => updateUrl({ pageSize: s, page: 1 })}
              />
            )}
          </div>
        )}
      </div>

      {showModal && <SaveJobModal onClose={() => setShowModal(false)} onCreated={fetchJobs} />}

      {confirming?.application && (
        <ConfirmDeleteModal
          title={`${confirming.job_title} at ${confirming.company}`}
          subtitle={`It is at ${STATUS_LABELS[confirming.application.current_status]}. Unticking deletes this application.`}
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
