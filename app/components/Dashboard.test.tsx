import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import type { Application, ApplicationStatus, SavedJob } from '@/lib/types'

const router = vi.hoisted(() => ({ replace: vi.fn() }))
const campaign = vi.hoisted(() => ({ activeCampaign: { id: 'c1' } as { id: string } | null, isLoading: false }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/app/contexts/CampaignContext', () => ({ useCampaign: () => campaign }))
vi.mock('./PageShell', () => ({ PageShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }))
vi.mock('./AddApplicationModal', () => ({ AddApplicationModal: () => null }))
vi.mock('./ApplicationDetailPanel', () => ({
  ApplicationDetailPanel: ({ applicationId }: { applicationId: string | null }) => <p>panel:{applicationId ?? 'none'}</p>,
}))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

import { toast } from 'sonner'
import { Dashboard } from './Dashboard'

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()
const saved = (id: string, over: Partial<SavedJob> = {}) =>
  ({
    id, job_title: `Role ${id}`, company: 'Acme', job_url: 'https://example.com/job', match_score: 80,
    notes: '🎎 Daruma ⭐ 80/100 · Good fit', application_id: null, application: null, created_at: daysAgo(1), ...over,
  }) as SavedJob
const app = (id: string, status: ApplicationStatus, days: number) =>
  ({
    id, job_title: `App ${id}`, company: 'Beta', current_status: status, submitted_date: daysAgo(days),
    status_history: [{ id: `h${id}`, application_id: id, status, changed_at: daysAgo(days), note: null }],
  }) as Application

let savedJobs: SavedJob[]
let apps: Application[]
let mutationStatus: number
const fetchMock = vi.fn()
const reply = (status: number, data: unknown) => ({ ok: status < 400, status, json: async () => data })
const mutations = () =>
  fetchMock.mock.calls.filter(([, i]) => i?.method).map(([u, i]) => [i.method, u, i.body && JSON.parse(i.body)])
const column = (name: string) => within(screen.getByRole('region', { name }))
const undo = () =>
  (vi.mocked(toast.success).mock.calls[0][1] as unknown as { action: { onClick: () => void } }).action.onClick()

beforeEach(() => {
  vi.clearAllMocks()
  campaign.isLoading = false
  savedJobs = ['1', '2', '3', '4', '5', '6'].map((id) => saved(id))
  apps = [app('a', 'SUBMITTED', 3), app('b', 'SUBMITTED', 15), app('i', 'FINAL_ROUND', 26), app('x', 'NO_REPLY', 60)]
  mutationStatus = 200
  fetchMock.mockReset().mockImplementation(async (url: string, init?: RequestInit) =>
    init?.method ? reply(mutationStatus, {}) : reply(200, url.startsWith('/api/saved-jobs') ? savedJobs : apps),
  )
  vi.stubGlobal('fetch', fetchMock)
})

async function open() {
  const view = render(<Dashboard />)
  await screen.findByRole('region', { name: 'Applied' })
  return view
}

describe('Dashboard board', () => {
  it('shows the top five saved jobs and sorts applications by waiting time', async () => {
    const { container } = await open()
    expect(column('Saved').getAllByRole('listitem')).toHaveLength(5)
    expect(column('Saved').getByRole('link', { name: /View all 6/ })).toHaveAttribute('href', '/saved')
    expect(column('Saved').getAllByText('Good fit')).toHaveLength(5)
    const applied = column('Applied').getAllByRole('listitem')
    expect(applied[0]).toHaveTextContent('App b')
    expect(applied[0]).toHaveTextContent('Waiting 15 days')
    expect(applied[0]).toHaveTextContent('Follow up')
    expect(column('Interviewing').getByRole('listitem')).toHaveTextContent('Auto-closes in 4 days')
    expect(screen.queryByText('App x')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Other closed 1/ })).toHaveAttribute('href', '/applications')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('shows the five latest unsuccessful applications without waiting labels', async () => {
    apps = [1, 2, 3, 4, 5, 40].map((d) => app(`u${d}`, 'UNSUCCESSFUL', d))
    await open()
    const cards = column('Unsuccessful').getAllByRole('listitem')
    expect(cards).toHaveLength(5)
    expect(cards[0]).toHaveTextContent('App u1')
    expect(column('Unsuccessful').queryByText(/Waiting|Auto-closes|Followed up/)).not.toBeInTheDocument()
    expect(column('Unsuccessful').getByRole('link', { name: /View all 6/ })).toHaveAttribute('href', '/applications?filter=UNSUCCESSFUL')
  })

  it('waits for the campaign before loading applications', () => {
    campaign.isLoading = true
    render(<Dashboard />)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('applies once in the active campaign, moves the card, and can be undone', async () => {
    let release!: () => void
    await open()
    fetchMock.mockImplementationOnce(async () => {
      await new Promise<void>((r) => (release = r))
      return reply(201, {})
    })
    await userEvent.dblClick(screen.getByRole('button', { name: 'Mark Role 1 at Acme as applied' }))
    expect(column('Applied').getByText('Role 1')).toBeInTheDocument()
    expect(column('Saved').queryByText('Role 1')).not.toBeInTheDocument()
    expect(mutations()).toEqual([['POST', '/api/saved-jobs/1/apply', { campaign_id: 'c1' }]])
    release()
    await waitFor(() => expect(toast.success).toHaveBeenCalled())
    undo()
    await waitFor(() => expect(mutations()[1]?.slice(0, 2)).toEqual(['DELETE', '/api/saved-jobs/1/apply']))
  })

  it('dismisses a saved job, brings up the next one, and can be undone', async () => {
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss Role 1 at Acme' }))
    await waitFor(() => expect(toast.success).toHaveBeenCalled())
    expect(mutations()[0]).toEqual(['POST', '/api/saved-jobs/dismiss', { ids: ['1'], dismissed: true }])
    undo()
    await waitFor(() => expect(mutations()[1]?.[2]).toEqual({ ids: ['1'], dismissed: false }))
  })

  it('records a follow-up', async () => {
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Record follow-up for App b at Beta' }))
    expect(mutations()).toEqual([['PATCH', '/api/applications/b', { followed_up: true }]])
  })

  it('changes status from the menu and can be undone', async () => {
    await open()
    await userEvent.selectOptions(screen.getByLabelText('Status of App a at Beta'), 'UNSUCCESSFUL')
    await waitFor(() => expect(toast.success).toHaveBeenCalled())
    undo()
    await waitFor(() =>
      expect(mutations()).toEqual([
        ['PATCH', '/api/applications/a', { current_status: 'UNSUCCESSFUL' }],
        ['PATCH', '/api/applications/a', { current_status: 'SUBMITTED' }],
      ]),
    )
  })

  it('puts the card back when a change fails', async () => {
    await open()
    mutationStatus = 500
    await userEvent.selectOptions(screen.getByLabelText('Status of App a at Beta'), 'OFFER')
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(column('Applied').getByText('App a')).toBeInTheDocument()
  })

  it('shows an error with a retry when loading fails', async () => {
    fetchMock.mockImplementation(async () => reply(500, {}))
    render(<Dashboard />)
    const retry = await screen.findByRole('button', { name: 'Try again' })
    fetchMock.mockImplementation(async (url: string) => reply(200, url.startsWith('/api/saved-jobs') ? savedJobs : apps))
    await userEvent.click(retry)
    expect(await screen.findByRole('region', { name: 'Applied' })).toBeInTheDocument()
  })

  it('goes to login on 401', async () => {
    fetchMock.mockImplementation(async () => reply(401, {}))
    render(<Dashboard />)
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'))
  })

  it('never links an unsafe job URL, and opens the panel from an application title', async () => {
    savedJobs = [saved('1', { job_url: 'javascript:alert(1)' })]
    await open()
    expect(screen.queryByRole('link', { name: 'Role 1' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'App a' }))
    expect(screen.getByText('panel:a')).toBeInTheDocument()
  })
})
