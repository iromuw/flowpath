import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import type { SavedJob } from '@/lib/types'
import { SavedJobsTable } from './SavedJobsTable'

const job = (over: Partial<SavedJob> = {}): SavedJob => ({
  id: 'j1',
  job_title: 'Frontend Engineer',
  company: 'Acme',
  location: 'Remote · HQ Sydney, Australia',
  platform_id: null,
  platform: null,
  job_url: 'https://jobs.example.com/1',
  company_url: null,
  salary_range: '$120k',
  job_type: 'FULL_TIME',
  work_mode: 'REMOTE',
  notes: null,
  deadline: null,
  match_score: 85,
  application_id: null,
  application: null,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
  ...over,
})

function setup(jobs: SavedJob[], over: Partial<Parameters<typeof SavedJobsTable>[0]> = {}) {
  const props = {
    jobs,
    page: 1,
    pageSize: 10,
    totalCount: jobs.length,
    totalPages: 1,
    pendingIds: new Set<string>(),
    selectedIds: new Set<string>(),
    onToggleSelect: vi.fn(),
    onToggleSelectAll: vi.fn(),
    onToggleApplied: vi.fn(),
    onDismiss: vi.fn(),
    onPageChange: vi.fn(),
    onPageSizeChange: vi.fn(),
    ...over,
  }
  return { props, ...render(<SavedJobsTable {...props} />) }
}

describe('SavedJobsTable', () => {
  it('renders score, or — when missing', () => {
    setup([job(), job({ id: 'j2', match_score: null })])
    const rows = screen.getAllByRole('row').slice(1)
    expect(within(rows[0]).getByText('85')).toBeInTheDocument()
    expect(within(rows[1]).getAllByText('—').length).toBeGreaterThan(0)
  })

  it('applied button has an accessible name and reflects applied state', () => {
    setup([job(), job({ id: 'j2', job_title: 'Designer', application_id: 'a1', application: { id: 'a1', current_status: 'SUBMITTED' } })])
    expect(screen.getByRole('button', { name: 'Mark Frontend Engineer at Acme as applied' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Mark Designer at Acme as applied' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('link', { name: 'Applied' })).toHaveAttribute('href', '/applications/a1')
  })

  it('calls onToggleApplied on click', async () => {
    const { props } = setup([job()])
    await userEvent.click(screen.getByRole('button', { name: /as applied/ }))
    expect(props.onToggleApplied).toHaveBeenCalledWith(expect.objectContaining({ id: 'j1' }))
  })

  it('disables the applied button while pending', () => {
    setup([job()], { pendingIds: new Set(['j1']) })
    expect(screen.getByRole('button', { name: /as applied/ })).toBeDisabled()
  })

  it('only unapplied jobs can be selected or dismissed', async () => {
    const { props } = setup([job(), job({ id: 'j2', job_title: 'Designer', application_id: 'a1', application: { id: 'a1', current_status: 'SUBMITTED' } })])
    expect(screen.queryByRole('checkbox', { name: 'Select Designer at Acme' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Dismiss Designer at Acme' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Frontend Engineer at Acme' }))
    expect(props.onToggleSelect).toHaveBeenCalledWith('j1')
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss Frontend Engineer at Acme' }))
    expect(props.onDismiss).toHaveBeenCalledWith(expect.objectContaining({ id: 'j1' }))
  })

  it('select-all is indeterminate when only some rows are selected', () => {
    setup([job(), job({ id: 'j2', job_title: 'Designer' })], { selectedIds: new Set(['j1']) })
    const all = screen.getByRole('checkbox', { name: 'Select all unapplied jobs on this page' }) as HTMLInputElement
    expect(all.indeterminate).toBe(true)
    expect(all).not.toBeChecked()
  })

  it('does not link unsafe job URLs', () => {
    setup([job({ job_url: 'javascript:alert(1)' })])
    expect(screen.getByText('Frontend Engineer').closest('a')).toBeNull()
  })

  it('links safe job URLs in a new tab', () => {
    setup([job()])
    expect(screen.getByRole('link', { name: /Frontend Engineer/ })).toHaveAttribute('href', 'https://jobs.example.com/1')
  })

  it('pagination controls', async () => {
    const jobs = Array.from({ length: 10 }, (_, i) => job({ id: `j${i}` }))
    const { props } = setup(jobs, { totalCount: 25, totalPages: 3 })
    expect(screen.getByText('1–10 of 25')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(props.onPageChange).toHaveBeenCalledWith(2)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Saved jobs per page' }), '20')
    expect(props.onPageSizeChange).toHaveBeenCalledWith(20)
  })

  it('has no axe violations', async () => {
    const { container } = setup([job(), job({ id: 'j2', application_id: 'a1', application: { id: 'a1', current_status: 'FIRST_ROUND' } })])
    expect(await axe(container)).toHaveNoViolations()
  })
})
