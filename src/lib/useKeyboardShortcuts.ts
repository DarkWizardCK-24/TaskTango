import { useEffect, useRef } from 'react'
import { useStore } from './store'
import { useUi } from './ui'

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}

export function useKeyboardShortcuts() {
  const { undo, canUndo } = useStore()
  const { focusQuickAdd, setHelpOpen, anyDialogOpen } = useUi()
  const ref = useRef({ undo, canUndo, focusQuickAdd, setHelpOpen, anyDialogOpen })
  useEffect(() => {
    ref.current = { undo, canUndo, focusQuickAdd, setHelpOpen, anyDialogOpen }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const r = ref.current
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        if (isTypingTarget(e.target) || !r.canUndo) return
        e.preventDefault()
        r.undo()
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target) || r.anyDialogOpen) return
      if (e.key === 'n' || e.key === 'N' || e.key === '/') {
        e.preventDefault()
        r.focusQuickAdd()
      } else if (e.key === '?') {
        e.preventDefault()
        r.setHelpOpen(true)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
}
