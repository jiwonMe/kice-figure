import { useCallback, useState } from 'react'

export type LabHistory<Lab> = { past: Lab[]; future: Lab[] }
type History<Lab> = LabHistory<Lab> & { current: Lab }
type Draft<Lab> = History<Lab> & {
  before?: History<Lab>
  merge?: string
  at?: number
}

// An experiment has scalar inputs or one flat settings object. Distinct
// settings objects can describe the exact same position of a slider.
export function sameInput(a: unknown, b: unknown) {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) || Array.isArray(b))
    return false
  const entries = Object.entries(a)
  return (
    entries.length === Object.keys(b).length &&
    entries.every(([k, v]) => Object.hasOwn(b, k) && Object.is(v, Reflect.get(b, k)))
  )
}

// One drag is one undo step. Playing, seeking and zooming are view actions.
export function useLabDraft<Lab extends object>(initial: Lab, saved?: LabHistory<Lab>) {
  const [draft, set] = useState<Draft<Lab>>(() => ({
    past: saved?.past ?? [],
    current: initial,
    future: saved?.future ?? [],
  }))
  const change = useCallback((patch: Partial<Lab>, merge?: string) => {
    const at = performance.now()
    set((d) => {
      if ((Object.keys(patch) as (keyof Lab)[]).every((k) => sameInput(d.current[k], patch[k]))) return d
      const combine = merge && merge === d.merge && (merge.startsWith('drag:') || at - (d.at ?? 0) < 600)
      const current = { ...d.current, ...patch }
      const before = combine
        ? d.before
        : merge
          ? { past: d.past, current: d.current, future: d.future }
          : undefined
      // Cancelling a drag, even after Undo, must leave both stacks intact.
      if (
        combine &&
        before &&
        (Object.keys(current) as (keyof Lab)[]).every((k) => sameInput(before.current[k], current[k]))
      )
        return before
      return {
        past: combine ? d.past : [...d.past.slice(-99), d.current],
        current,
        before,
        future: [],
        merge,
        at,
      }
    })
  }, [])
  function undo() {
    set((d) =>
      d.past.length ? { past: d.past.slice(0, -1), current: d.past.at(-1)!, future: [...d.future, d.current] } : d,
    )
  }
  function redo() {
    set((d) =>
      d.future.length
        ? { past: [...d.past, d.current], current: d.future.at(-1)!, future: d.future.slice(0, -1) }
        : d,
    )
  }
  return {
    m: draft.current,
    change,
    // Switching experiments commits the last gesture and starts a new one.
    history: { past: draft.past, future: draft.future },
    undo,
    redo,
    canUndo: !!draft.past.length,
    canRedo: !!draft.future.length,
  }
}
