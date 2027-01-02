'use client'

import { useId } from 'react'
import { useDialog } from '@/app/hooks/useDialog'
import { X } from 'lucide-react'

interface ModalProps {
  title: string
  onClose: () => void
  children: React.ReactNode
  footer?: React.ReactNode
  maxWidth?: string
  scrollable?: boolean
  zIndex?: string
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  maxWidth = 'max-w-sm',
  scrollable = false,
  zIndex = 'z-50',
}: ModalProps) {
  const id = useId()
  // Focus goes to the caller's [data-autofocus] element, else the first focusable (the close button).
  const dialogRef = useDialog<HTMLDivElement>(true, onClose)

  return (
    <div className={`fixed inset-0 ${zIndex} flex items-center justify-center bg-black/25 backdrop-blur-sm p-4`}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        tabIndex={-1}
        className={`bg-white rounded-2xl shadow-2xl w-full ${maxWidth}${scrollable ? ' flex flex-col max-h-[90vh]' : ''}`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-6 py-4 border-b border-line${scrollable ? ' flex-shrink-0' : ''}`}>
          <h2 id={`${id}-title`} className="text-sm font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 flex items-center justify-center rounded-lg text-ink-faint hover:text-ink hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className={`px-6 py-5${scrollable ? ' overflow-y-auto flex-1' : ''}`}>
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className={`flex items-center justify-end gap-3 px-6 pt-4 pb-5 border-t border-line${scrollable ? ' flex-shrink-0' : ''}`}>
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
