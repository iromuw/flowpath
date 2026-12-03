import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { ConfirmDeleteModal } from './ConfirmDeleteModal'

function setup(props: Partial<React.ComponentProps<typeof ConfirmDeleteModal>> = {}) {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  const user = userEvent.setup()
  render(
    <ConfirmDeleteModal title="Frontend Engineer" subtitle="Acme" onConfirm={onConfirm} onCancel={onCancel} {...props} />,
  )
  return { user, onConfirm, onCancel }
}

describe('ConfirmDeleteModal', () => {
  it('is a modal alert dialog named by its heading and describing what will be deleted', () => {
    setup()
    const dialog = screen.getByRole('alertdialog', { name: 'Delete application?' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription(/Frontend Engineer\s*Acme.*cannot be undone/)
  })

  it('focuses the safe choice (Cancel) when it opens', () => {
    setup()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('calls onConfirm when Delete is clicked and onCancel when Cancel is clicked', async () => {
    const { user, onConfirm, onCancel } = setup()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('closes on Escape', async () => {
    const { user, onCancel } = setup()
    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('keeps Tab focus inside the dialog', async () => {
    const { user } = setup()
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    const del = screen.getByRole('button', { name: 'Delete' })
    await user.tab()
    expect(del).toHaveFocus()
    await user.tab()
    expect(cancel).toHaveFocus()
    await user.tab({ shift: true })
    expect(del).toHaveFocus()
  })

  it('disables both buttons and ignores Escape while deleting', async () => {
    const { user, onCancel } = setup({ loading: true })
    expect(screen.getByRole('button', { name: 'Deleting...' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('returns focus to the button that opened it', async () => {
    function Harness() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>Delete application</button>
          {open && <ConfirmDeleteModal title="Role" onConfirm={() => {}} onCancel={() => setOpen(false)} />}
        </>
      )
    }
    const user = userEvent.setup()
    render(<Harness />)
    const trigger = screen.getByRole('button', { name: 'Delete application' })
    await user.click(trigger)
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('has no axe violations', async () => {
    setup()
    expect(await axe(document.body)).toHaveNoViolations()
  })
})
