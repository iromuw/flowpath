'use client'

import { useState, useEffect, useCallback } from 'react'
import { SavedJob } from '@/lib/types'
import { PageShell } from '@/app/components/PageShell'
import { SaveJobModal } from './SaveJobModal'

// Only link http(s) URLs — job_url can be typed by hand in SaveJobModal, so never render e.g. javascript: links.
const safeUrl = (url: string | null) => (url && /^https?:\/\//i.test(url) ? url : null)

function SavedJobCard({ job }: { job: SavedJob }) {
  const url = safeUrl(job.job_url)
  return (
    <div className="bg-white rounded-xl border border-[rgba(26,101,90,0.15)] p-4 hover:border-[rgba(26,101,90,0.30)] transition-colors">
      <div className="flex items-start justify-between gap-2 mb-1">
        <h2 className="text-sm font-medium text-[#1A2520] leading-snug">
          {url ? (
            <a href={url} target="_blank" rel="noopener noreferrer" className="hover:text-[#0B7D59] hover:underline">
              {job.job_title}
            </a>
          ) : (
            job.job_title
          )}
        </h2>
      </div>
      <p className="text-xs text-[#3F786C]">
        {job.company}
        {job.location ? ` · ${job.location}` : ''}
      </p>
      {job.salary_range && (
        <p className="text-xs text-[#3F786C] mt-1">{job.salary_range}</p>
      )}
      {job.notes && (
        <p className="text-xs text-[#3F786C] mt-2 line-clamp-2">{job.notes}</p>
      )}
      <div className="flex items-center justify-between gap-2 mt-3">
        <p className="text-[10px] text-[#51736E]">
          Saved {new Date(job.created_at).toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney', day: 'numeric', month: 'short', year: 'numeric' })}
          {job.platform ? ` · ${job.platform.name}` : ''}
        </p>
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-[#0B7D59] hover:text-[#09684A] hover:underline whitespace-nowrap"
          >
            Open job ↗
          </a>
        )}
      </div>
    </div>
  )
}

export default function SavedJobsPage() {
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)

  const fetchJobs = useCallback(async () => {
    try {
      const res = await fetch('/api/saved-jobs')
      const data = await res.json()
      setSavedJobs(data)
    } catch {
      // leave state intact on error
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchJobs()
  }, [fetchJobs])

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
          <div className="grid grid-cols-3 gap-3">
            {savedJobs.map((job) => (
              <SavedJobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <SaveJobModal onClose={() => setShowModal(false)} onCreated={fetchJobs} />
      )}
    </PageShell>
  )
}
