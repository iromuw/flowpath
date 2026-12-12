import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ApplicationStatus, SavedJob } from '@/lib/types'

const nav = vi.hoisted(() => ({ params: new URLSearchParams() }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => nav.params,
  useRouter: () => ({
    replace: (url: string) => {
      nav.params = new URLSearchParams(url.split('?')[1] ?? '')
    },
  }),
}))
vi.mock('@/app/contexts/CampaignContext', () => ({ useCampaign: () => ({ activeCampaign: { id: 'c1' } }) }))
vi.mock('@/app/components/PageShell', () => ({ PageShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }))
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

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
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: string) => {
    if (url === '/api/saved-jobs') return { ok: true, json: async () => jobs }
    return { ok: applyStatus < 400, status: applyStatus, json: async () => ({}) }
  })
  vi.stubGlobal('fetch', fetchMock)
})

const applyCalls = (method: string) => fetchMock.mock.calls.filter(([, init]) => init?.method === method)
const box = (title: string) => screen.findByRole('checkbox', { name: `Mark ${title} at Acme as applied` })

describe('SavedJobsPage', () => {
  it('defaults to Not applied', async () => {
    render(<SavedJobsPage />)
    expect(await box('Frontend Engineer')).toBeInTheDocument()
    expect(screen.queryByText('Designer')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Not applied' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows applied jobs under All', async () => {
    const { rerender } = render(<SavedJobsPage />)
    await box('Frontend Engineer')
    await userEvent.click(screen.getByRole('button', { name: 'All' }))
    rerender(<SavedJobsPage />)
    expect(await box('Designer')).toBeChecked()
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

  it('unticking a SUBMITTED application deletes without asking', async () => {
    nav.params = new URLSearchParams('filter=APPLIED')
    render(<SavedJobsPage />)
    await userEvent.click(await box('Designer'))
    await waitFor(() => expect(applyCalls('DELETE')).toHaveLength(1))
    expect(applyCalls('DELETE')[0][0]).toBe('/api/saved-jobs/j2/apply')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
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
    expect(await box('Frontend Engineer')).not.toBeChecked()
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
        ? { ok: false, status: 401, json: async () => ({ error: 'Unauthorized' }) }
        : { ok: true, status: 201, json: async () => ({}) },
    )
    await userEvent.click(await box('Frontend Engineer'))
    await waitFor(() => expect(fetchMock.mock.calls.filter(([u]) => u === '/api/saved-jobs')).toHaveLength(2))
    expect(screen.getByRole('heading', { name: 'Saved Jobs' })).toBeInTheDocument()
  })

  it('keeps the first-run empty state when nothing is saved', async () => {
    jobs = []
    render(<SavedJobsPage />)
    expect(await screen.findByText('No saved jobs yet')).toBeInTheDocument()
  })
})
