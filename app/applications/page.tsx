'use client'

import { Suspense, useState, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Application } from '@/lib/types'
import { useCampaign } from '@/app/contexts/CampaignContext'
import { PageShell } from '@/app/components/PageShell'
import { ApplicationTable, DashboardFilter, SortOrder } from '@/app/components/ApplicationTable'
import { AddApplicationModal } from '@/app/components/AddApplicationModal'
import { ApplicationBottomSheet } from '@/app/components/ApplicationBottomSheet'

function ApplicationsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { activeCampaign } = useCampaign()
  const campaignId = activeCampaign?.id

  const filter = (searchParams.get('filter') ?? 'ALL') as DashboardFilter
  const currentPage = Math.max(1, Number(searchParams.get('page') ?? '1'))
  const currentPageSize = Number(searchParams.get('pageSize') ?? '10')
  const dateFrom = searchParams.get('dateFrom') ?? ''
  const dateTo = searchParams.get('dateTo') ?? ''
  const search = searchParams.get('search') ?? ''
  const sortOrder = (searchParams.get('sortOrder') ?? 'newest') as SortOrder

  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const fetchApps = useCallback(async () => {
    setLoading(true)
    try {
      const qs = campaignId ? `?campaignId=${campaignId}` : ''
      const res = await fetch(`/api/applications${qs}`)
      if (res.status === 401) return router.replace('/login')
      if (res.ok) setApplications(await res.json())
    } catch {
      // leave state intact on error
    } finally {
      setLoading(false)
    }
  }, [campaignId, router])

  useEffect(() => {
    fetchApps()
  }, [fetchApps])

  function updateUrl(updates: {
    page?: number
    filter?: DashboardFilter
    pageSize?: number
    dateFrom?: string
    dateTo?: string
    search?: string
    sortOrder?: SortOrder
  }) {
    const params = new URLSearchParams(searchParams.toString())
    if (updates.filter !== undefined) {
      params.set('filter', updates.filter)
      params.set('page', '1')
    }
    if (updates.pageSize !== undefined) {
      params.set('pageSize', String(updates.pageSize))
      params.set('page', '1')
    }
    if (updates.page !== undefined) {
      params.set('page', String(updates.page))
    }
    if (updates.dateFrom !== undefined) {
      updates.dateFrom ? params.set('dateFrom', updates.dateFrom) : params.delete('dateFrom')
      params.set('page', '1')
    }
    if (updates.dateTo !== undefined) {
      updates.dateTo ? params.set('dateTo', updates.dateTo) : params.delete('dateTo')
      params.set('page', '1')
    }
    if (updates.search !== undefined) {
      updates.search ? params.set('search', updates.search) : params.delete('search')
      params.set('page', '1')
    }
    if (updates.sortOrder !== undefined) {
      params.set('sortOrder', updates.sortOrder)
      params.set('page', '1')
    }
    // Not router.replace: after a hard load with a query string, Next 16.2.4 keeps navigating to the old query.
    window.history.replaceState(null, '', `/applications?${params.toString()}`)
  }

  const filteredApps = applications
    .filter((a) => {
      if (filter === 'INTERVIEWS' && !['FIRST_ROUND', 'SECOND_ROUND', 'FINAL_ROUND'].includes(a.current_status)) return false
      if (filter === 'NO_REPLY' && a.current_status !== 'NO_REPLY') return false
      if (filter === 'OFFER' && a.current_status !== 'OFFER') return false
      if (filter === 'UNSUCCESSFUL' && a.current_status !== 'UNSUCCESSFUL') return false
      if (dateFrom && new Date(a.submitted_date) < new Date(dateFrom)) return false
      if (dateTo) {
        const end = new Date(dateTo)
        end.setHours(23, 59, 59, 999)
        if (new Date(a.submitted_date) > end) return false
      }
      if (search) {
        const q = search.toLowerCase()
        const match =
          a.job_title.toLowerCase().includes(q) ||
          a.company.toLowerCase().includes(q) ||
          (a.location?.toLowerCase().includes(q) ?? false)
        if (!match) return false
      }
      return true
    })
    .sort((a, b) => {
      const diff = new Date(b.submitted_date).getTime() - new Date(a.submitted_date).getTime()
      return sortOrder === 'newest' ? diff : -diff
    })

  return (
    <PageShell>
      {/* Topbar */}
      <div className="bg-white border-b border-[rgba(26,101,90,0.15)] px-6 py-3.5 flex items-center justify-between flex-shrink-0">
        <h1 className="text-base font-medium text-[#1A2520]">All Applications</h1>
        <button
          onClick={() => setShowModal(true)}
          className="hidden md:flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0B7D59] rounded-lg transition-colors hover:bg-[#09684A]"
        >
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M7 2v10M2 7h10" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          Log application
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-5">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div role="status" aria-label="Loading" className="w-7 h-7 border-2 border-[rgba(26,101,90,0.15)] border-t-[#3F786C] rounded-full animate-spin" />
          </div>
        ) : (
          <ApplicationTable
            applications={filteredApps}
            filter={filter}
            onFilterChange={(f) => updateUrl({ filter: f })}
            onRowClick={setSelectedId}
            showAll
            title="Applications"
            currentPage={currentPage}
            onPageChange={(p) => updateUrl({ page: p })}
            currentPageSize={currentPageSize}
            onPageSizeChange={(s) => updateUrl({ pageSize: s })}
            dateFrom={dateFrom}
            dateTo={dateTo}
            onDateFromChange={(v) => updateUrl({ dateFrom: v })}
            onDateToChange={(v) => updateUrl({ dateTo: v })}
            search={search}
            onSearchChange={(v) => updateUrl({ search: v })}
            sortOrder={sortOrder}
            onSortOrderChange={(v) => updateUrl({ sortOrder: v })}
            onClearAll={() => updateUrl({ search: '', dateFrom: '', dateTo: '', filter: 'ALL' })}
          />
        )}
      </div>

      {/* Mobile FAB */}
      <button
        onClick={() => setShowModal(true)}
        className="fixed bottom-20 right-4 z-50 md:hidden w-14 h-14 rounded-full bg-[#0B7D59] text-white shadow-lg flex items-center justify-center hover:bg-[#09684A] transition-colors"
        aria-label="Log application"
      >
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 14 14" fill="none">
          <path d="M7 2v10M2 7h10" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>

      {showModal && (
        <AddApplicationModal onClose={() => setShowModal(false)} onCreated={fetchApps} />
      )}

      <ApplicationBottomSheet
        applicationId={selectedId}
        onClose={() => setSelectedId(null)}
        onStatusUpdated={fetchApps}
      />
    </PageShell>
  )
}

export default function ApplicationsPage() {
  return (
    <Suspense>
      <ApplicationsContent />
    </Suspense>
  )
}
