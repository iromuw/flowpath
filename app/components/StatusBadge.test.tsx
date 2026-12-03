import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import { StatusBadge } from './StatusBadge'
import { ALL_STATUSES, STATUS_LABELS } from '@/lib/types'

describe('StatusBadge', () => {
  it.each(ALL_STATUSES)('shows a text label for %s, so status never relies on colour alone', (status) => {
    render(<StatusBadge status={status} />)
    expect(screen.getByText(STATUS_LABELS[status])).toBeVisible()
  })

  it('gives every status a distinct label', () => {
    const labels = ALL_STATUSES.map((s) => STATUS_LABELS[s])
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('has no axe violations', async () => {
    const { container } = render(<StatusBadge status="OFFER" />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
