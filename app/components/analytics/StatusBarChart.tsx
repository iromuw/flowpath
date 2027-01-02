'use client'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'
import { ApplicationStatus, STATUS_LABELS } from '@/lib/types'

const STATUS_BAR_COLORS: Record<ApplicationStatus, string> = {
  SUBMITTED: 'var(--color-status-applied)',
  APPLICATION_VIEWED: 'var(--color-status-viewed)',
  PRE_SCREENING: 'var(--color-status-screening)',
  FIRST_ROUND: 'var(--color-status-interview)',
  SECOND_ROUND: 'var(--color-status-interview)',
  FINAL_ROUND: 'var(--color-status-interview)',
  OFFER: 'var(--color-status-offer)',
  NO_REPLY: 'var(--color-status-no-reply)',
  WITHDRAWN: 'var(--color-status-rejected)',
  UNSUCCESSFUL: 'var(--color-status-rejected)',
  JOB_CLOSED: 'var(--color-status-closed)',
}

interface StatusBarChartProps {
  byStatus: Record<ApplicationStatus, number>
}

export function StatusBarChart({ byStatus }: StatusBarChartProps) {
  const data = (Object.entries(byStatus) as [ApplicationStatus, number][])
    .filter(([, count]) => count > 0)
    .sort(([, a], [, b]) => b - a)
    .map(([status, count]) => ({
      status,
      name: STATUS_LABELS[status],
      count,
      color: STATUS_BAR_COLORS[status],
    }))

  return (
    <div className="bg-white rounded-xl border border-line p-4 hover:border-line-strong transition-colors">
      <div className="mb-4">
        <h2 className="text-sm font-medium text-ink">Status breakdown</h2>
        <p className="text-xs text-ink-muted mt-0.5">Applications per status</p>
      </div>
      {/* Text alternative for screen readers. */}
      <ul className="sr-only">
        {data.map((d) => (
          <li key={d.status}>{`${d.name}: ${d.count}`}</li>
        ))}
      </ul>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart
          layout="vertical"
          data={data}
          margin={{ top: 0, right: 24, left: 8, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={84}
            tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              background: '#fff',
              border: '1px solid var(--color-line)',
              borderRadius: '8px',
              fontSize: '12px',
            }}
            labelStyle={{ color: 'var(--color-ink)', fontWeight: 500 }}
            cursor={{ fill: 'var(--color-subtle)' }}
          />
          <Bar dataKey="count" name="Applications" radius={[0, 4, 4, 0]}>
            {data.map((entry) => (
              <Cell key={entry.status} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
