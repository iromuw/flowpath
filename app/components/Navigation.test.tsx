import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'

const nav = vi.hoisted(() => ({ pathname: '/' }))
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }))
vi.mock('next-auth/react', () => ({ signOut: vi.fn() }))
// CampaignSelector needs CampaignProvider + router; it has nothing to do with nav landmarks.
vi.mock('./CampaignSelector', () => ({ CampaignSelector: () => null }))

import { signOut } from 'next-auth/react'
import { Sidebar } from './Sidebar'
import { BottomNav } from './BottomNav'

beforeEach(() => {
  vi.mocked(signOut).mockClear()
})

describe('Sidebar', () => {
  it('is a "Main" navigation landmark whose icon links all have names', () => {
    render(<Sidebar />)
    const main = screen.getByRole('navigation', { name: 'Main' })
    const names = within(main).getAllByRole('link').map((l) => l.getAttribute('aria-label'))
    expect(names).toEqual(['Dashboard', 'All Applications', 'Analytics', 'Calendar', 'Saved Jobs', 'Settings'])
  })

  it.each([
    ['/', 'Dashboard'],
    ['/applications/abc', 'All Applications'],
    ['/settings/platforms', 'Settings'],
  ])('on %s marks only %s as the current page', (pathname, current) => {
    nav.pathname = pathname
    render(<Sidebar />)
    const links = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link')
    expect(links.filter((l) => l.getAttribute('aria-current') === 'page').map((l) => l.getAttribute('aria-label'))).toEqual([current])
  })

  it('signs out from the named Sign out button', async () => {
    nav.pathname = '/'
    render(<Sidebar />)
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: '/login' })
  })

  it('has no axe violations', async () => {
    nav.pathname = '/analytics'
    const { container } = render(<Sidebar />)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('BottomNav', () => {
  it('is a "Main" navigation landmark with aria-current on the active tab', () => {
    nav.pathname = '/saved'
    render(<BottomNav />)
    const main = screen.getByRole('navigation', { name: 'Main' })
    expect(within(main).getByRole('link', { name: 'Saved' })).toHaveAttribute('aria-current', 'page')
    expect(within(main).getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
  })

  it('has no axe violations', async () => {
    nav.pathname = '/'
    const { container } = render(<BottomNav />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
