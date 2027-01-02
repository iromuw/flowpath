import { describe, it, expect } from 'vitest'
import { ALL_STATUSES, type Application, type ApplicationStatus } from './types'
import { columnOf, daysWaiting, dropStatus, groupApplications, waitingLabel } from './board'

const NOW = new Date('2026-12-29T12:00:00Z')
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString()
const app = (id: string, status: ApplicationStatus, days: number): Application =>
  ({
    id,
    current_status: status,
    submitted_date: daysAgo(days),
    status_history: [{ id: `h-${id}`, application_id: id, status, changed_at: daysAgo(days), note: null }],
  }) as Application

describe('board rules', () => {
  it('puts every status in a column', () => {
    expect(Object.fromEntries(ALL_STATUSES.map((s) => [s, columnOf(s)]))).toEqual({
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
    })
  })

  it('orders waiting columns longest first, offers and unsuccessful most recent first', () => {
    const g = groupApplications([
      app('a', 'SUBMITTED', 2), app('b', 'APPLICATION_VIEWED', 9), app('c', 'OFFER', 5), app('d', 'OFFER', 1),
      app('e', 'UNSUCCESSFUL', 8), app('f', 'UNSUCCESSFUL', 3),
    ])
    expect(g.APPLIED.map((a) => a.id)).toEqual(['b', 'a'])
    expect(g.OFFER.map((a) => a.id)).toEqual(['d', 'c'])
    expect(g.UNSUCCESSFUL.map((a) => a.id)).toEqual(['f', 'e'])
  })

  it('counts whole days from the latest history entry, else from the submitted date', () => {
    const followedUp = { ...app('a', 'SUBMITTED', 20), status_history: app('a', 'SUBMITTED', 3).status_history }
    expect(daysWaiting(followedUp, NOW)).toBe(3)
    expect(daysWaiting({ ...app('a', 'SUBMITTED', 7), status_history: [] }, NOW)).toBe(7)
    expect(daysWaiting(app('a', 'SUBMITTED', -1), NOW)).toBe(0)
  })

  it.each([
    [13, null], [14, 'Follow up'], [24, 'Follow up'], [25, 'Auto-closes in 5 days'],
    [29, 'Auto-closes in 1 day'], [30, 'Auto-closes today'], [33, 'Auto-closes today'],
  ])('labels %i days as %s', (days, label) => expect(waitingLabel(days)).toBe(label))

  it('only allows safe drops', () => {
    expect(dropStatus('SAVED', 'APPLIED')).toBe('SUBMITTED')
    expect(dropStatus('SAVED', 'INTERVIEWING')).toBeNull()
    expect(dropStatus('SAVED', 'OFFER')).toBeNull()
    expect(dropStatus('APPLIED', 'INTERVIEWING')).toBe('FIRST_ROUND')
    expect(dropStatus('INTERVIEWING', 'OFFER')).toBe('OFFER')
    expect(dropStatus('OFFER', 'APPLIED')).toBe('SUBMITTED')
    expect(dropStatus('INTERVIEWING', 'INTERVIEWING')).toBeNull()
    expect(dropStatus('SAVED', 'UNSUCCESSFUL')).toBeNull()
    expect(dropStatus('INTERVIEWING', 'UNSUCCESSFUL')).toBe('UNSUCCESSFUL')
    expect(dropStatus('UNSUCCESSFUL', 'INTERVIEWING')).toBe('FIRST_ROUND')
  })
})
