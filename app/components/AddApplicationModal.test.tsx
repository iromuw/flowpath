import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
vi.mock('@/app/contexts/CampaignContext', () => ({ useCampaign: () => ({ activeCampaign: { id: 'c1' } }) }))

import { AddApplicationModal } from './AddApplicationModal'

const PLATFORMS = [
  { id: 'p1', name: 'LinkedIn', is_active: true, user_id: 'u', created_at: '' },
  { id: 'p2', name: 'Old board', is_active: false, user_id: 'u', created_at: '' },
]

let postResponse: () => Promise<Response>
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  if (url === '/api/platforms') return Response.json(PLATFORMS)
  if (url === '/api/applications' && init?.method === 'POST') return postResponse()
  throw new Error(`unexpected fetch ${url}`)
})
const posts = () => fetchMock.mock.calls.filter(([url]) => url === '/api/applications')

function setup() {
  const onClose = vi.fn()
  const onCreated = vi.fn()
  const user = userEvent.setup()
  render(<AddApplicationModal onClose={onClose} onCreated={onCreated} />)
  return { user, onClose, onCreated }
}

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Job Title *'), 'Frontend Engineer')
  await user.type(screen.getByLabelText('Company *'), 'Acme')
  await user.type(screen.getByLabelText('Location *'), 'Sydney')
}

beforeEach(() => {
  fetchMock.mockClear()
  postResponse = async () => Response.json({ id: 'a1' }, { status: 201 })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('AddApplicationModal', () => {
  it('is a modal dialog named "New Application" with focus on the first field', async () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'New Application' })).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByLabelText('Job Title *')).toHaveFocus()
    // Only active platforms are offered.
    expect(await screen.findByRole('option', { name: 'LinkedIn' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Old board' })).not.toBeInTheDocument()
  })

  it('labels every form field', () => {
    setup()
    for (const name of ['Job Title *', 'Company *', 'Location *', 'Date Applied *', 'Platform', 'Job Type *', 'Work Mode *', 'Job URL', 'Company URL', 'Salary Range', 'Notes']) {
      expect(screen.getByLabelText(name)).toBeInTheDocument()
    }
  })

  it('does not submit while required fields are empty', async () => {
    const { user, onCreated } = setup()
    await user.click(screen.getByRole('button', { name: 'Add Application' }))
    expect(posts()).toHaveLength(0)
    expect(onCreated).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Job Title *')).toBeInvalid()
  })

  it('posts the form, then calls onCreated and onClose', async () => {
    const { user, onClose, onCreated } = setup()
    await screen.findByRole('option', { name: 'LinkedIn' })
    await fillRequired(user)
    await user.selectOptions(screen.getByLabelText('Platform'), 'LinkedIn')
    await user.selectOptions(screen.getByLabelText('Work Mode *'), 'Remote')
    await user.click(screen.getByRole('button', { name: 'Add Application' }))

    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1))
    expect(onClose).toHaveBeenCalledTimes(1)
    const body = JSON.parse(posts()[0][1]!.body as string)
    expect(body).toMatchObject({
      job_title: 'Frontend Engineer',
      company: 'Acme',
      location: 'Sydney',
      platform_id: 'p1',
      job_type: 'FULL_TIME',
      work_mode: 'REMOTE',
      campaign_id: 'c1',
    })
  })

  it('announces a server validation error and stays open', async () => {
    postResponse = async () => Response.json({ error: 'Company is too long' }, { status: 400 })
    const { user, onClose, onCreated } = setup()
    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Add Application' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Company is too long')
    expect(onCreated).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('announces a network error', async () => {
    postResponse = async () => {
      throw new TypeError('offline')
    }
    const { user } = setup()
    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Add Application' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error. Please try again.')
  })

  it('closes from the Close button, the Cancel button and Escape', async () => {
    const { user, onClose } = setup()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(3)
  })

  it('has no axe violations', async () => {
    setup()
    await screen.findByRole('option', { name: 'LinkedIn' })
    expect(await axe(document.body)).toHaveNoViolations()
  })
})
