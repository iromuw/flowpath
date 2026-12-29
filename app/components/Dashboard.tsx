'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { STATUS_LABELS, type Application, type ApplicationStatus, type SavedJob } from '@/lib/types'
import { groupApplications } from '@/lib/board'
import { useCampaign } from '@/app/contexts/CampaignContext'
import { PageShell } from './PageShell'
import { Board } from './Board'
import { AddApplicationModal } from './AddApplicationModal'
import { ApplicationDetailPanel } from './ApplicationDetailPanel'

function getGreeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function startOfWeek() {
  const monday = new Date()
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  monday.setHours(0, 0, 0, 0)
  return monday
}

interface BoardData {
  saved: SavedJob[]
  apps: Application[]
}

export function Dashboard() {
  const router = useRouter()
  const { activeCampaign, isLoading: campaignLoading } = useCampaign()
  const campaignId = activeCampaign?.id

  const [data, setData] = useState<BoardData | null>(null)
  const [failed, setFailed] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set())
  const inFlight = useRef(new Set<string>())
  const latestLoad = useRef(0)

  const load = useCallback(async () => {
    const thisLoad = ++latestLoad.current
    try {
      const responses = await Promise.all([
        fetch('/api/saved-jobs'),
        fetch(`/api/applications${campaignId ? `?campaignId=${campaignId}` : ''}`),
      ])
      if (responses.some((r) => r.status === 401)) return router.replace('/login')
      if (responses.some((r) => !r.ok)) throw new Error('Failed to load')
      const [saved, apps]: [SavedJob[], Application[]] = await Promise.all([responses[0].json(), responses[1].json()])
      // A newer load (campaign switch, another change) wins.
      if (thisLoad !== latestLoad.current) return
      setData({ saved: saved.filter((j) => !j.application_id), apps })
      setFailed(false)
    } catch {
      if (thisLoad === latestLoad.current) setFailed(true)
    }
  }, [campaignId, router])

  useEffect(() => {
    // Without a campaign id the API returns every campaign, so wait until we know which one is active.
    if (campaignLoading) return
    setData(null)
    void load()
  }, [campaignLoading, load])

  // Show the change right away, save it, then reload. On failure put the board back.
  async function mutate(
    id: string,
    optimistic: (d: BoardData) => BoardData,
    url: string,
    method: string,
    body: unknown,
    onSuccess?: () => void,
  ) {
    if (inFlight.current.has(id)) return
    inFlight.current.add(id)
    setPendingIds(new Set(inFlight.current))
    const before = data
    setData((d) => d && optimistic(d))
    try {
      const res = await fetch(url, {
        method,
        headers: { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      if (res.status === 401) return router.replace('/login')
      if (!res.ok) throw new Error(String(res.status))
      onSuccess?.()
    } catch {
      setData(before)
      toast.error('Could not update — try again')
    } finally {
      inFlight.current.delete(id)
      setPendingIds(new Set(inFlight.current))
    }
    await load()
  }

  const unchanged = (d: BoardData) => d

  function apply(job: SavedJob) {
    const now = new Date().toISOString()
    // Stand-in until the reload brings the real application; it shares the job's id so it stays disabled meanwhile.
    const standIn: Application = {
      ...job,
      location: job.location ?? '',
      submitted_date: now,
      current_status: 'SUBMITTED',
      status_history: [],
    }
    const url = `/api/saved-jobs/${job.id}/apply`
    void mutate(
      job.id,
      (d) => ({ saved: d.saved.filter((j) => j.id !== job.id), apps: [...d.apps, standIn] }),
      url,
      'POST',
      { campaign_id: campaignId ?? null },
      () =>
        toast.success(`Marked ${job.job_title} as applied`, {
          action: { label: 'Undo', onClick: () => void mutate(job.id, unchanged, url, 'DELETE', undefined) },
        }),
    )
  }

  function dismiss(job: SavedJob) {
    const url = '/api/saved-jobs/dismiss'
    void mutate(
      job.id,
      (d) => ({ ...d, saved: d.saved.filter((j) => j.id !== job.id) }),
      url,
      'POST',
      { ids: [job.id], dismissed: true },
      () =>
        toast.success(`Dismissed ${job.job_title}`, {
          action: { label: 'Undo', onClick: () => void mutate(job.id, unchanged, url, 'POST', { ids: [job.id], dismissed: false }) },
        }),
    )
  }

  function followUp(app: Application) {
    void mutate(app.id, unchanged, `/api/applications/${app.id}`, 'PATCH', { followed_up: true }, () =>
      toast.success(`Recorded follow-up for ${app.job_title}`),
    )
  }

  function changeStatus(app: Application, status: ApplicationStatus) {
    const url = `/api/applications/${app.id}`
    const set = (s: ApplicationStatus) => (d: BoardData) => ({
      ...d,
      apps: d.apps.map((a) => (a.id === app.id ? { ...a, current_status: s } : a)),
    })
    void mutate(app.id, set(status), url, 'PATCH', { current_status: status }, () =>
      toast.success(`Moved ${app.job_title} to ${STATUS_LABELS[status]}`, {
        action: {
          label: 'Undo',
          onClick: () => void mutate(app.id, set(app.current_status), url, 'PATCH', { current_status: app.current_status }),
        },
      }),
    )
  }

  const groups = groupApplications(data?.apps ?? [])
  const monday = startOfWeek()
  const thisWeek = (data?.apps ?? []).filter((a) => new Date(a.submitted_date) >= monday).length

  return (
    <PageShell>
      <div className="bg-white border-b border-[rgba(26,101,90,0.15)] px-6 py-3.5 flex items-center justify-between flex-shrink-0">
        <div>
          <h1 className="text-base font-medium text-[#1A2520]">
            {getGreeting()} <span aria-hidden="true">👋</span>
          </h1>
          {data && (
            <p className="text-xs text-[#3F786C]">
              Applied this week {thisWeek} · Waiting {groups.APPLIED.length} · Interviewing {groups.INTERVIEWING.length}
            </p>
          )}
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0B7D59] rounded-lg transition-colors hover:bg-[#09684A]"
        >
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M7 2v10M2 7h10" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          Log application
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {data ? (
          <Board
            savedJobs={data.saved}
            applications={data.apps}
            pendingIds={pendingIds}
            onApply={apply}
            onDismiss={dismiss}
            onFollowUp={followUp}
            onStatusChange={changeStatus}
            onOpen={setSelectedId}
          />
        ) : failed ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-24 text-sm text-[#3F786C]">
            Could not load your board.
            <button
              type="button"
              onClick={() => void load()}
              className="px-4 py-2 font-medium text-white bg-[#0B7D59] rounded-lg transition-colors hover:bg-[#09684A]"
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center py-24">
            <div
              role="status"
              aria-label="Loading"
              className="w-7 h-7 border-2 border-[rgba(26,101,90,0.15)] border-t-[#3F786C] rounded-full animate-spin"
            />
          </div>
        )}
      </div>

      {showModal && <AddApplicationModal onClose={() => setShowModal(false)} onCreated={load} />}
      <ApplicationDetailPanel applicationId={selectedId} onClose={() => setSelectedId(null)} onStatusUpdated={load} />
    </PageShell>
  )
}
