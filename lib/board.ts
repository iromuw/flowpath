import type { Application, ApplicationStatus } from './types'

export type BoardColumn = 'APPLIED' | 'INTERVIEWING' | 'OFFER' | 'UNSUCCESSFUL'

const DAY_MS = 86_400_000
const FOLLOW_UP_DAYS = 14
const CLOSING_SOON_DAYS = 25
// Keep in step with NO_REPLY_THRESHOLD_DAYS in app/api/cron/check-no-reply/route.ts.
const AUTO_CLOSE_DAYS = 30

const COLUMN_BY_STATUS: Record<ApplicationStatus, BoardColumn | 'CLOSED'> = {
  SUBMITTED: 'APPLIED',
  APPLICATION_VIEWED: 'APPLIED',
  PRE_SCREENING: 'INTERVIEWING',
  FIRST_ROUND: 'INTERVIEWING',
  SECOND_ROUND: 'INTERVIEWING',
  FINAL_ROUND: 'INTERVIEWING',
  OFFER: 'OFFER',
  NO_REPLY: 'CLOSED',
  WITHDRAWN: 'CLOSED',
  UNSUCCESSFUL: 'UNSUCCESSFUL',
  JOB_CLOSED: 'CLOSED',
}

export const columnOf = (status: ApplicationStatus) => COLUMN_BY_STATUS[status]

// The auto-close job counts from the latest history entry, so the board does too.
export const lastUpdate = (app: Application) =>
  new Date(app.status_history[0]?.changed_at ?? app.submitted_date).getTime()

export function groupApplications(apps: Application[]) {
  const groups: Record<BoardColumn | 'CLOSED', Application[]> = { APPLIED: [], INTERVIEWING: [], OFFER: [], UNSUCCESSFUL: [], CLOSED: [] }
  for (const app of [...apps].sort((a, b) => lastUpdate(a) - lastUpdate(b))) groups[columnOf(app.current_status)].push(app)
  groups.OFFER.reverse()
  groups.UNSUCCESSFUL.reverse()
  return groups
}

export function daysWaiting(app: Application, now = new Date()) {
  return Math.max(0, Math.floor((now.getTime() - lastUpdate(app)) / DAY_MS))
}

export function waitingLabel(days: number): string | null {
  if (days < FOLLOW_UP_DAYS) return null
  if (days < CLOSING_SOON_DAYS) return 'Follow up'
  const left = AUTO_CLOSE_DAYS - days
  return left <= 0 ? 'Auto-closes today' : `Auto-closes in ${left} day${left === 1 ? '' : 's'}`
}

const DROP_STATUS: Record<BoardColumn, ApplicationStatus> = {
  APPLIED: 'SUBMITTED',
  INTERVIEWING: 'FIRST_ROUND',
  OFFER: 'OFFER',
  UNSUCCESSFUL: 'UNSUCCESSFUL',
}

// The status a drop would set, or null if the card can't go there.
export function dropStatus(from: BoardColumn | 'SAVED', to: BoardColumn): ApplicationStatus | null {
  if (from === to || (from === 'SAVED' && to !== 'APPLIED')) return null
  return DROP_STATUS[to]
}
