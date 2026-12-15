import { useCallback, useState } from 'react'
import type { SuspensionLabMark as Lab } from '../../../src/physics/suspension/types'

type Draft = {
  past: Lab[]
  current: Lab
  future: Lab[]
  merge?: string
  at?: number
}

// One drag is one undo step. Playing, seeking and zooming are view actions.
export function useLabDraft(initial: Lab) {
  const [draft, set] = useState<Draft>({past: [], current: initial, future: []})
  const change = useCallback((patch: Partial<Lab>, merge?: string) => {
    const at = performance.now()
    set(d => {
      if ((Object.keys(patch) as (keyof Lab)[]).every(k => d.current[k] === patch[k])) return d
      const combine = merge && merge === d.merge && (merge.startsWith('drag:') || at - (d.at ?? 0) < 600)
      return {
        past: combine ? d.past : [...d.past.slice(-99), d.current],
        current: {...d.current, ...patch},
        future: [], merge, at,
      }
    })
  }, [])
  const reset = useCallback(() => change(initial), [initial, change])
  function undo() {
    set(d => d.past.length ?
      {past: d.past.slice(0, -1), current: d.past.at(-1)!, future: [...d.future, d.current]} : d)
  }
  function redo() {
    set(d => d.future.length ?
      {past: [...d.past, d.current], current: d.future.at(-1)!, future: d.future.slice(0, -1)} : d)
  }
  return {m: draft.current, change, reset, undo, redo, canUndo: !!draft.past.length, canRedo: !!draft.future.length}
}
