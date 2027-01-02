import { PlatformPerformance } from '@/lib/types'

interface PlatformTableProps {
  data: PlatformPerformance[]
}

export function PlatformTable({ data }: PlatformTableProps) {
  return (
    <div className="bg-white rounded-xl border border-line overflow-hidden hover:border-line-strong transition-colors">
      <div className="px-4 py-3 border-b border-line">
        <h2 className="text-sm font-medium text-ink">Platform performance</h2>
      </div>
      {data.length === 0 ? (
        <p className="px-4 py-8 text-sm text-ink-muted text-center">No data yet.</p>
      ) : (
        <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] table-fixed border-collapse">
          <colgroup>
            <col style={{ width: '28%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '18%' }} />
          </colgroup>
          <thead className="bg-subtle">
            <tr>
              {['Platform', 'Applied', 'Interviews', 'Offers', 'Response rate'].map((h) => (
                <th
                  key={h}
                  className="text-left text-[11px] font-medium text-ink-muted px-4 py-2.5 border-b border-line"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr
                key={row.platform_id ?? row.label}
                className="border-b border-line last:border-b-0 hover:bg-subtle transition-colors"
              >
                <td className="px-4 py-3 text-sm font-medium text-ink">{row.label}</td>
                <td className="px-4 py-3 text-sm text-ink-muted">{row.total}</td>
                <td className="px-4 py-3 text-sm text-ink-muted">{row.interviews}</td>
                <td className="px-4 py-3 text-sm text-ink-muted">{row.offers}</td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs font-medium ${
                      row.responseRate >= 50
                        ? 'text-brand-strong'
                        : row.responseRate >= 20
                        ? 'text-warning'
                        : 'text-ink-faint'
                    }`}
                  >
                    {row.responseRate}%
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </div>
  )
}
