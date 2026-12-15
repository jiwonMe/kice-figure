import { useEffect, useMemo, useRef, useState } from 'react'
import { compose, maxPanels } from '../../../src/authoring/compose'
import { authorTool, catalog } from '../../../src/authoring/catalog'
import { exampleCall, type Plan, type Call, type Tool } from '../../../src/authoring/model'
import { draw } from '../../render'
import { inspectRender, mathWarnings } from '../proof'
import type { Assistant, Option } from '../useAssistant'

type State = { plan: Plan; index: number }
export type CompositionDraft = { source?: Plan; state: State; brief?: string }
type History = { prior: State[]; state: State; later: State[]; key?: string }
const symbols = ['(가)', '(나)', '(다)', '(라)', '(마)', '(바)']
function initial(ai: Assistant): State {
  const last = ai.current?.work?.plan
  const draft = ai.creationDraft.current
  if (
    draft &&
    draft.source === last &&
    (!ai.creation?.tools.length ||
      ai.creation.tools.some((id) => draft.state.plan.panels.some((p) => p.tool === id)))
  )
    return draft.state
  if (last) return { plan: structuredClone(last), index: 0 }
  const t =
    authorTool(ai.creation?.tools[0] ?? '') ?? catalog.find((t) => ai.design?.subject === t.subject) ?? catalog[0]
  return { plan: { panels: [exampleCall(t)], columns: 1 }, index: 0 }
}
type Proof = { plan: Plan; ready?: Option; error?: string }
export function useComposition(ai: Assistant) {
  const [history, write] = useState<History>(() => ({ state: initial(ai), prior: [], later: [] }))
  const { prior, state, later } = history
  const { plan, index } = state
  const { columns, panels } = plan
  function remember(brief?: string) {
    ai.creationDraft.current = {
      source: ai.current?.work?.plan,
      state,
      brief: brief ?? ai.creationDraft.current?.brief,
    }
  }
  const entry = panels[index],
    tool = authorTool(entry.tool)!
  const [rendered, record] = useState<Proof>()
  const lastChange = useRef(0)
  function change(plan: Plan, at = index, key?: string) {
    const now = performance.now()
    const merge = !!key && key === history.key && now - lastChange.current < 720
    lastChange.current = now
    write({ state: { plan, index: at }, prior: merge ? prior : [...prior.slice(-39), state], later: [], key })
  }
  function undo() {
    if (prior.length) write({ prior: prior.slice(0, -1), state: prior.at(-1)!, later: [state, ...later] })
  }
  function redo() {
    if (later.length) write({ prior: [...prior, state], state: later[0], later: later.slice(1) })
  }
  function fill(c: Call, k?: string) {
    change({ ...plan, panels: panels.map((p, i) => (i === index ? c : p)) }, index, k)
  }
  function replace(t: Tool) {
    fill({ ...exampleCall(t), caption: entry.caption })
  }
  function pick(i: number) {
    write({ ...history, key: undefined, state: { ...state, index: i } })
  }
  function append(t?: Tool) {
    if (panels.length >= maxPanels) return
    const next = panels.slice()
    const auto = next.every((c, i) => !c.caption || c.caption === symbols[i])
    const fresh = t ? exampleCall(t) : structuredClone(entry)
    if (!t) delete fresh.caption
    next.splice(index + 1, 0, fresh)
    change(
      {
        columns: panels.length === 1 ? 2 : columns,
        panels: auto ? next.map((p, i) => ({ ...p, caption: symbols[i] })) : next,
      },
      index + 1,
    )
  }
  function remove() {
    if (panels.length < 2) return
    const next = panels.filter((_, i) => i !== index)
    const auto = panels.every((p, i) => p.caption === symbols[i])
    change(
      {
        columns: Math.min(columns, next.length),
        panels: auto ? next.map((p, i) => ({ ...p, caption: next.length < 2 ? '' : symbols[i] })) : next,
      },
      Math.min(index, next.length - 1),
    )
  }
  function move(dir: number) {
    const at = index + dir
    if (at < 0 || at >= panels.length) return
    const next = panels.slice()
    next.splice(at, 0, next.splice(index, 1)[0])
    const auto = panels.every((p, i) => p.caption === symbols[i])
    change({ ...plan, panels: auto ? next.map((p, i) => ({ ...p, caption: symbols[i] })) : next }, at)
  }
  const result = useMemo(() => {
    try {
      return { value: compose(plan) }
    } catch (e) {
      return { error: e instanceof Error ? e.message : '입력값을 확인하세요.' }
    }
  }, [plan])
  useEffect(() => {
    const valid = result.value
    if (!valid) return
    const cancel = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const drawing = await draw(valid.doc)
        cancel.signal.throwIfAborted()
        const proof = await inspectRender(drawing, new Set(), cancel.signal)
        cancel.signal.throwIfAborted()
        proof.notes.push(...valid.work.warnings, ...mathWarnings(valid.doc, {}))
        const summary = valid.work.names.join(' · ')
        record({ plan, ready: { ...valid, ...proof, review: 0, changes: [], summary } })
      } catch (e) {
        if (!cancel.signal.aborted)
          record({ plan, error: e instanceof Error ? e.message : '인쇄 미리보기를 만들지 못했습니다.' })
      }
    }, 100)
    return () => {
      clearTimeout(timer)
      cancel.abort()
    }
  }, [plan, result])
  const active = plan === rendered?.plan ? rendered : undefined
  const error = result.error ?? active?.error
  const ready = active?.ready
  return {
    plan,
    remember,
    index,
    entry,
    tool,
    columns,
    panels,
    fill,
    replace,
    append,
    pick,
    remove,
    move,
    undo,
    redo,
    canUndo: !!prior.length,
    canRedo: !!later.length,
    layout: (n: number) => change({ ...plan, columns: n }),
    error,
    ready,
    preview: ready ?? rendered?.ready,
  }
}
