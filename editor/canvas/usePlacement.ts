import { useEffect, useState } from 'react'

/** Shared lifecycle for the placement tools on a selected layer. */
export function usePlacement<Mode, Ghost>(id: string, enabled: boolean) {
  const [mode, choose] = useState<Mode>()
  const [ghost, preview] = useState<Ghost>()
  const leave = () => preview(undefined)
  const finish = () => {
    leave()
    choose(undefined)
  }
  const active = enabled && mode !== undefined
  useEffect(finish, [id])
  useEffect(() => {
    if (!active) return
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        (e.target as Element).closest(
          'textarea,input,select,[role=combobox],[contenteditable=true],[role=dialog],[role=menu]',
        )
      )
        return
      if (e.key === 'Escape' || e.key === 'Enter') {
        finish()
        e.preventDefault()
        e.stopImmediatePropagation()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [active])
  return { mode, choose, ghost, preview, leave, finish, active }
}
