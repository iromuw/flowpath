'use client'

import { useId } from 'react'
import { useDialog } from '@/app/hooks/useDialog'

interface Props {
  title: string
  subtitle?: string
  onConfirm: () => void
  onCancel: () => void
  loading?: boolean
}

export function ConfirmDeleteModal({ title, subtitle, onConfirm, onCancel, loading }: Props) {
  const id = useId()
  const dialogRef = useDialog<HTMLDivElement>(true, () => {
    if (!loading) onCancel()
  })

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40">
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-desc`}
        tabIndex={-1}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6"
      >
        {/* Warning icon */}
        <div className="flex justify-center mb-4">
          <div className="w-12 h-12 rounded-full bg-danger-subtle flex items-center justify-center">
            <svg aria-hidden="true" className="w-6 h-6 text-danger" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </div>
        </div>

        <h2 id={`${id}-title`} className="text-base font-semibold text-ink text-center">Delete application?</h2>

        <div id={`${id}-desc`}>
          <p className="mt-2 text-sm text-center text-ink-muted">
            <span className="font-medium text-ink">{title}</span>
            {subtitle && <><br />{subtitle}</>}
          </p>

          <p className="mt-3 text-xs text-center text-ink-faint">
            This action cannot be undone. All status history will also be deleted.
          </p>
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-2.5 text-sm font-medium text-brand-strong border border-line-strong rounded-xl hover:bg-subtle transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-2.5 text-sm font-medium text-white bg-danger rounded-xl hover:bg-danger-hover transition-colors disabled:opacity-60"
          >
            {loading ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}
