import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StatCard } from './StatCard'

describe('StatCard', () => {
  it('shows the label and value', () => {
    render(<StatCard label="Offers" value={3} />)
    expect(screen.getByText('Offers')).toBeVisible()
    expect(screen.getByText('3')).toBeVisible()
  })

  it('renders zero rather than hiding the value', () => {
    render(<StatCard label="No reply" value={0} />)
    expect(screen.getByText('0')).toBeVisible()
  })

  it('shows the optional sub line only when given', () => {
    const { rerender } = render(<StatCard label="Total applications" value={12} />)
    expect(screen.queryByText(/this week/)).not.toBeInTheDocument()

    rerender(<StatCard label="Total applications" value={12} sub={<>+2 this week</>} />)
    expect(screen.getByText('+2 this week')).toBeVisible()
  })
})
