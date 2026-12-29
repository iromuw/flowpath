import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ApplicationStatus, SavedJob } from '@/lib/types'

const nav = vi.hoisted(() => {
  const nav = { params: new URLSearchParams(), last: '', router: {} as { replace: (url: string) => void } }
  // Stable like Next's real router, so effects depending on it don't re-run every render.
  nav.router.replace = (url) => {
    nav.last = url
    nav.params = new URLSearchParams(url.split('?')[1] ?? '')
  }
  return nav
})
vi.mock('next/navigation', () => ({
  useSearchParams: () => nav.params,
  useRouter: () => nav.router,
}))
vi.mock('@/app/contexts/CampaignContext', () => ({ useCampaign: () => ({ activeCampaign: { id: 'c1' } }) }))
vi.mock('@/app/components/PageShell', () => ({ PageShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

import { toast } from 'sonner'
import SavedJobsPage from './page'

const job = (over: Partial<SavedJob> = {}): SavedJob => ({
  id: 'j1',
  job_title: 'Frontend Engineer',
  company: 'Acme',
  location: null,
  platform_id: null,
  platform: null,
  job_url: null,
  company_url: null,
  salary_range: null,
  job_type: 'FULL_TIME',
  work_mode: 'REMOTE',
  notes: null,
  deadline: null,
  match_score: 80,
  application_id: null,
  application: null,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
  ...over,
})
const applied = (status: ApplicationStatus, over: Partial<SavedJob> = {}) =>
  job({ id: 'j2', job_title: 'Designer', application_id: 'a2', application: { id: 'a2', current_status: status }, ...over })

let jobs: SavedJob[]
let applyStatus: number
const fetchMock = vi.fn()

beforeEach(() => {
  nav.params = new URLSearchParams()
  jobs = [job(), applied('SUBMITTED')]
  applyStatus = 201
  vi.mocked(toast.error).mockClear()
  vi.mocked(toast.success).mockClear()
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: string) => {
    if (url === '/api/saved-jobs') return { ok: true, json: async () => jobs }
    return { ok: applyStatus < 400, status: applyStatus, json: async () => ({}) }
  })
  vi.stubGlobal('fetch', fetchMock)
  // Next syncs useSearchParams with the native History API; mirror that here.
  vi.spyOn(window.history, 'replaceState').mockImplementation((_state, _title, url) => nav.router.replace(String(url)))
})

const applyCalls = (method: string) => fetchMock.mock.calls.filter(([, init]) => init?.method === method)
const box = (title: string) => screen.findByRole('button', { name: `Mark ${title} at Acme as applied` })

describe('SavedJobsPage', () => {
  it('defaults to Not applied', async () => {
    render(<SavedJobsPage />)
    expect(await box('Frontend Engineer')).toBeInTheDocument()
    expect(screen.queryByText('Designer')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Not applied/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows applied jobs under All', async () => {
    const { rerender } = render(<SavedJobsPage />)
    await box('Frontend Engineer')
    await userEvent.click(screen.getByRole('button', { name: /^All/ }))
    rerender(<SavedJobsPage />)
    expect(await box('Designer')).toHaveAttribute('aria-pressed', 'true')
  })

  it('ticking posts with the active campaign and refetches', async () => {
    render(<SavedJobsPage />)
    await userEvent.click(await box('Frontend Engineer'))
    await waitFor(() => expect(applyCalls('POST')).toHaveLength(1))
    const [url, init] = applyCalls('POST')[0]
    expect(url).toBe('/api/saved-jobs/j1/apply')
    expect(JSON.parse(init.body)).toEqual({ campaign_id: 'c1' })
    await waitFor(() => expect(fetchMock.mock.calls.filter(([u]) => u === '/api/saved-jobs')).toHaveLength(2))
  })

  it('a second click while pending sends nothing', async () => {
    let release!: () => void
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/saved-jobs') return { ok: true, json: async () => jobs }
      await new Promise<void>((r) => (release = r))
      return { ok: true, status: 201, json: async () => ({}) }
    })
    render(<SavedJobsPage />)
    const cb = await box('Frontend Engineer')
    await userEvent.click(cb)
    await userEvent.click(cb)
    expect(applyCalls('POST')).toHaveLength(1)
    release()
  })

  it('unmarking even a SUBMITTED application asks first', async () => {
    nav.params = new URLSearchParams('filter=APPLIED')
    render(<SavedJobsPage />)
    await userEvent.click(await box('Designer'))
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
    expect(applyCalls('DELETE')).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(applyCalls('DELETE')).toHaveLength(1))
    expect(applyCalls('DELETE')[0][0]).toBe('/api/saved-jobs/j2/apply')
  })

  it('marking shows a toast whose Undo deletes the new application', async () => {
    render(<SavedJobsPage />)
    await userEvent.click(await box('Frontend Engineer'))
    await waitFor(() => expect(toast.success).toHaveBeenCalled())
    const opts = vi.mocked(toast.success).mock.calls[0][1] as unknown as { action: { onClick: () => void } }
    opts.action.onClick()
    await waitFor(() => expect(applyCalls('DELETE')).toHaveLength(1))
    expect(applyCalls('DELETE')[0][0]).toBe('/api/saved-jobs/j1/apply')
  })

  it('dismisses one job with Undo that restores it', async () => {
    render(<SavedJobsPage />)
    const dismissBtn = await screen.findByRole('button', { name: 'Dismiss Frontend Engineer at Acme' })
    jobs = [applied('SUBMITTED')] // server state after the dismiss
    await userEvent.click(dismissBtn)
    expect(screen.queryByText('Frontend Engineer')).not.toBeInTheDocument()
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Dismissed Frontend Engineer', expect.anything()))
    const dismissCalls = () => fetchMock.mock.calls.filter(([u]) => u === '/api/saved-jobs/dismiss').map(([, i]) => JSON.parse(i.body))
    expect(dismissCalls()).toEqual([{ ids: ['j1'], dismissed: true }])
    const opts = vi.mocked(toast.success).mock.calls[0][1] as unknown as { action: { onClick: () => Promise<void> } }
    await opts.action.onClick()
    expect(dismissCalls()[1]).toEqual({ ids: ['j1'], dismissed: false })
  })

  it('bulk-dismisses the selected jobs', async () => {
    jobs = [job(), job({ id: 'j3', job_title: 'Backend Engineer' }), applied('SUBMITTED')]
    render(<SavedJobsPage />)
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select all unapplied jobs on this page' }))
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss 2' }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Dismissed 2 jobs', expect.anything()))
    const [, init] = fetchMock.mock.calls.find(([u]) => u === '/api/saved-jobs/dismiss')!
    expect(JSON.parse(init.body)).toEqual({ ids: ['j1', 'j3'], dismissed: true })
  })

  it('a failed dismiss shows an error and reloads the list', async () => {
    applyStatus = 500
    render(<SavedJobsPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Dismiss Frontend Engineer at Acme' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Could not dismiss — try again'))
    expect(await box('Frontend Engineer')).toBeInTheDocument()
  })

  it('changing page clears the selection', async () => {
    jobs = Array.from({ length: 12 }, (_, i) => job({ id: `j${i}`, job_title: `Role ${i}` }))
    const { rerender } = render(<SavedJobsPage />)
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Role 0 at Acme' }))
    expect(screen.getByText('1 selected')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    rerender(<SavedJobsPage />)
    expect(screen.queryByText(/selected/)).not.toBeInTheDocument()
  })

  it('shows a count on each filter', async () => {
    render(<SavedJobsPage />)
    await box('Frontend Engineer')
    expect(screen.getByRole('button', { name: 'Not applied 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Applied 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All 2' })).toBeInTheDocument()
  })

  it('unticking a progressed application asks first', async () => {
    jobs = [applied('FIRST_ROUND')]
    nav.params = new URLSearchParams('filter=APPLIED')
    render(<SavedJobsPage />)
    await userEvent.click(await box('Designer'))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('1st Round')
    expect(applyCalls('DELETE')).toHaveLength(0)

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(applyCalls('DELETE')).toHaveLength(0)

    await userEvent.click(await box('Designer'))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(applyCalls('DELETE')).toHaveLength(1))
  })

  it('shows a toast and reverts on failure', async () => {
    applyStatus = 500
    render(<SavedJobsPage />)
    const cb = await box('Frontend Engineer')
    await userEvent.click(cb)
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(await box('Frontend Engineer')).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows an empty-view message when a filter has no jobs', async () => {
    jobs = [applied('SUBMITTED')]
    render(<SavedJobsPage />)
    expect(await screen.findByText('No jobs in this view')).toBeInTheDocument()
  })

  it('reloads the list after a failed update so the row shows the server state', async () => {
    applyStatus = 409 // e.g. already ticked in another tab
    render(<SavedJobsPage />)
    await box('Frontend Engineer')
    jobs = [job({ application_id: 'a9', application: { id: 'a9', current_status: 'SUBMITTED' } })]
    await userEvent.click(await box('Frontend Engineer'))
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    await waitFor(() => expect(fetchMock.mock.calls.filter(([u]) => u === '/api/saved-jobs')).toHaveLength(2))
  })

  it('survives a failed reload without crashing', async () => {
    render(<SavedJobsPage />)
    await box('Frontend Engineer')
    fetchMock.mockImplementation(async (url: string) =>
      url === '/api/saved-jobs'
        ? { ok: false, status: 500, json: async () => ({ error: 'Failed' }) }
        : { ok: true, status: 201, json: async () => ({}) },
    )
    await userEvent.click(await box('Frontend Engineer'))
    await waitFor(() => expect(fetchMock.mock.calls.filter(([u]) => u === '/api/saved-jobs')).toHaveLength(2))
    expect(screen.getByRole('heading', { name: 'Saved Jobs' })).toBeInTheDocument()
  })

  it('sends you to login when the session has expired', async () => {
    fetchMock.mockImplementation(async () => ({ ok: false, status: 401, json: async () => ({ error: 'Unauthorized' }) }))
    render(<SavedJobsPage />)
    await waitFor(() => expect(nav.last).toBe('/login'))
  })

  it('keeps the first-run empty state when nothing is saved', async () => {
    jobs = []
    render(<SavedJobsPage />)
    expect(await screen.findByText('No saved jobs yet')).toBeInTheDocument()
  })
})
