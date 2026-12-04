'use client'

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { WeeklyCount } from '@/lib/types'

function formatWeek(week: string): string {
  const parts = week.split('-')
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${months[parseInt(parts[1]) - 1]} ${parseInt(parts[2])}`
}

interface WeeklyChartProps {
  data: WeeklyCount[]
}

export function WeeklyChart({ data }: WeeklyChartProps) {
  const chartData = data.map((d) => ({ ...d, weekLabel: formatWeek(d.week) }))

  return (
    <div className="bg-white rounded-xl border border-[rgba(26,101,90,0.15)] p-4 hover:border-[rgba(26,101,90,0.30)] transition-colors">
      <div className="mb-4">
        <h2 className="text-sm font-medium text-[#1A2520]">Applications over time</h2>
        <p className="text-xs text-[#3F786C] mt-0.5">Weekly applications submitted (last 12 weeks)</p>
      </div>
      {/* Text alternative for screen readers. */}
      <ul className="sr-only">
        {chartData.map((d) => (
          <li key={d.week}>{`Week of ${d.weekLabel}: ${d.count}`}</li>
        ))}
      </ul>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(26,101,90,0.15)" />
          <XAxis
            dataKey="weekLabel"
            tick={{ fontSize: 11, fill: '#3F786C' }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: '#3F786C' }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              background: '#fff',
              border: '1px solid rgba(26,101,90,0.15)',
              borderRadius: '8px',
              fontSize: '12px',
            }}
            labelStyle={{ color: '#1A2520', fontWeight: 500 }}
            itemStyle={{ color: '#0B7D59' }}
          />
          <Line
            type="monotone"
            dataKey="count"
            stroke="#0FA878"
            strokeWidth={2}
            dot={{ fill: '#0FA878', r: 3 }}
            activeDot={{ r: 5 }}
            name="Applications"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
