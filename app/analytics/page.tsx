'use client'

import { useState, useEffect } from 'react'
import { AnalyticsStats } from '@/lib/types'
import { useCampaign } from '@/app/contexts/CampaignContext'
import { PageShell } from '@/app/components/PageShell'
import { SummaryRow } from '@/app/components/analytics/SummaryRow'
import { WeeklyChart } from '@/app/components/analytics/WeeklyChart'
import { StatusBarChart } from '@/app/components/analytics/StatusBarChart'
import { PlatformTable } from '@/app/components/analytics/PlatformTable'
import { TopCompanies } from '@/app/components/analytics/TopCompanies'

export default function AnalyticsPage() {
  const { activeCampaign } = useCampaign()
  const campaignId = activeCampaign?.id

  const [stats, setStats] = useState<AnalyticsStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    const qs = campaignId ? `?campaignId=${campaignId}` : ''
    fetch(`/api/stats${qs}`)
      .then((r) => r.json())
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [campaignId])

  return (
    <PageShell>
      {/* Topbar */}
      <div className="bg-white border-b border-[rgba(26,101,90,0.15)] px-6 py-3.5 flex-shrink-0">
        <h1 className="text-base font-medium text-[#1A2520]">Analytics</h1>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div role="status" aria-label="Loading" className="w-7 h-7 border-2 border-[rgba(26,101,90,0.15)] border-t-[#3F786C] rounded-full animate-spin" />
          </div>
        ) : !stats ? (
          <div className="flex items-center justify-center py-24 text-sm text-[#3F786C]">
            Failed to load analytics.
          </div>
        ) : (
          <>
            {/* Summary row */}
            <SummaryRow
              responseRate={stats.responseRate}
              interviewConversionRate={stats.interviewConversionRate}
              avgDaysToResponse={stats.avgDaysToResponse}
              offerRate={stats.offerRate}
            />

            {/* Charts row */}
            <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:gap-4">
              <WeeklyChart data={stats.weeklyApplications} />
              <StatusBarChart byStatus={stats.byStatus} />
            </div>

            {/* Bottom row */}
            <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:gap-4">
              <PlatformTable data={stats.platformPerformance} />
              <TopCompanies data={stats.topCompanies} />
            </div>
          </>
        )}
      </div>
    </PageShell>
  )
}
