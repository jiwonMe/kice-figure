import { useEffect, useMemo, useRef, useState } from 'react'
import type { MathDiagramMark as Sheet } from '../../src/math/types'
import { tracingStyles } from '../../src/math/tracing'
import { clearOrigin } from '../../src/math/origin'
import { readSource } from '../../src/math/source'
import type { Edit } from '../../src/math/edit'
import { DiagramError, loadMath, peekMath, type Output } from './math-runtime'

type Step = { dsl: string; ids: string[]; baseline: string }
type Pending = {
  origin?: boolean
  arrange?: boolean
  intersection?: { x: number; y: number; tolerance?: number }
  refresh?: boolean
  load?: boolean
  restore?: 'undo' | 'redo'
  merge?: string
}
export const message = (e: unknown) => (e instanceof Error ? e.message : String(e))
export function useMathDraft(initial: Sheet, focus?: string, trace = false) {
  const [snapshot, set] = useState<Step>({ dsl: initial.dsl, ids: focus ? [focus] : [], baseline: initial.dsl })
  const [result, draw] = useState<Output | undefined>(() => peekMath(initial))
  const [error, warn] = useState<DiagramError>()
  const [busy, wait] = useState(!result)
  const [renaming, rename] = useState<string>()
  const history = useRef<{ back: Step[]; forward: Step[]; key?: string; when: number }>({
    back: [],
    forward: [],
    when: 0,
  }).current
  const seq = useRef(0)
  const mark = { ...initial, dsl: snapshot.dsl }
  const source = useMemo(() => readSource(snapshot.dsl), [snapshot.dsl])
  const selected = snapshot.ids
  function select(ids: string[]) {
    set((s) => ({ ...s, ids }))
    history.key = undefined
  }
  const report = (e: unknown) => warn(e instanceof DiagramError ? e : new DiagramError(message(e)))
  function cancel() {
    seq.current++
    wait(false)
    warn(undefined)
  }
  async function edit(next: Edit | (() => Edit), options: Pending = {}) {
    const id = ++seq.current
    wait(true)
    warn(undefined)
    try {
      const proposed = typeof next === 'function' ? next() : next
      const at = options.intersection
      const meeting = at && { intersection: proposed.ids[0], at: { x: at.x, y: at.y }, tolerance: at.tolerance }
      const dsl = trace && (options.arrange || options.origin)
        ? tracingStyles(source, proposed.dsl) : proposed.dsl
      let ready = await loadMath({ ...initial, dsl }, options.refresh, options.arrange, meeting)
      if (id !== seq.current) return
      if (options.arrange || options.origin) {
        const clean = clearOrigin(ready)
        if (clean) ready = await loadMath({ ...initial, dsl: clean })
      }
      if (id !== seq.current) return
      if (options.restore === 'undo') {
        history.forward.push(snapshot)
        history.back.pop()
      } else if (options.restore === 'redo') {
        history.back.push(snapshot)
        history.forward.pop()
      } else if (snapshot.dsl !== ready.dsl) {
        if (!options.merge || history.key !== options.merge || performance.now() - history.when > 620) {
          history.back.push(snapshot)
          if (history.back.length > 100) history.back.shift()
        }
        history.forward = []
      }
      history.key = options.merge
      history.when = performance.now()
      const available = readSource(ready.dsl).byId
      const ids = proposed.ids.filter((key) => available.has(key))
      // A newly loaded example has its own reset values. Undo also restores
      // the baseline, even when both documents use the same variable names.
      const baseline = options.load ? ready.dsl :
        'baseline' in proposed && typeof proposed.baseline === 'string' ? proposed.baseline : snapshot.baseline
      // A blur can start an edit while the user is already selecting the next
      // object. Keep that newer selection for edits that don't change it.
      const keepSelection = !options.restore && !options.load && !proposed.rename &&
        proposed.ids.length === selected.length && proposed.ids.every((key, i) => key === selected[i])
      set((current) => ({
        dsl: ready.dsl,
        ids: keepSelection && current.ids !== selected ? current.ids.filter((key) => available.has(key)) : ids,
        baseline,
      }))
      draw(ready)
      if (proposed.rename) rename(proposed.rename)
      return ready
    } catch (e) {
      if (id === seq.current) report(e)
    } finally {
      if (id === seq.current) wait(false)
    }
  }
  useEffect(() => {
    if (!peekMath(initial)) void edit({ dsl: initial.dsl, ids: selected })
    return () => {
      seq.current++
    }
  }, [])
  function undo() {
    const target = history.back.at(-1)
    if (target) return edit(target, { restore: 'undo' })
  }
  function redo() {
    const target = history.forward.at(-1)
    if (target) return edit(target, { restore: 'redo' })
  }
  return {
    mark,
    source,
    selected,
    result,
    busy,
    error,
    select,
    edit,
    cancel,
    report,
    warn,
    undo,
    redo,
    canUndo: !!history.back.length,
    canRedo: !!history.forward.length,
    baseline: snapshot.baseline,
    dirty: mark.dsl !== initial.dsl,
    renaming,
    rename,
  }
}
export type MathDraft = ReturnType<typeof useMathDraft>
