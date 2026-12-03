'use client'

import { useEffect, useRef } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Open dialogs, innermost last, so nested dialogs (confirm-delete over a detail sheet) only
// let the top one react to Escape / Tab.
const stack: HTMLElement[] = []

/**
 * Modal dialog keyboard behaviour: moves focus into the dialog when it opens (to the element marked
 * `data-autofocus`, else the first focusable one), traps Tab inside it,
 * closes on Escape, and returns focus to whatever was focused before it opened.
 * Attach the returned ref to the element with role="dialog".
 */
export function useDialog<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const node = ref.current
    if (!open || !node) return

    const trigger = document.activeElement as HTMLElement | null
    const focusables = () => Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE))
    stack.push(node)
    ;(node.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0] ?? node).focus()

    function onKeyDown(e: KeyboardEvent) {
      if (stack[stack.length - 1] !== node) return
      if (e.key === 'Escape') {
        e.preventDefault()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = focusables()
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!first) {
        e.preventDefault()
      } else if (!node!.contains(active)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && active === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      stack.splice(stack.indexOf(node), 1)
      if (trigger?.isConnected) trigger.focus()
    }
  }, [open])

  return ref
}
