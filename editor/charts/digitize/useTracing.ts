import { t as tr } from '../../../src/i18n/index'
import { useState } from 'react'
import { findAxes, type Ink, type PlotBox } from '../../../src/charts/digitize/ink'
import type { PickedTrace, TraceMethod, AxisMode } from '../../../src/charts/digitize/chart'
import { fitStroke, joinKnots } from '../../../src/charts/digitize/fit'
import { followStroke } from '../../../src/charts/digitize/stroke'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import type { CurveKnot } from '../../../src/graphics/cubic'

type Step = {
  box: PlotBox
  mode: AxisMode
  traces: PickedTrace[]
  partial: CurveKnot[]
  method?: TraceTool
}
export type TraceTool = TraceMethod | 'axes'
type History = { back: Step[]; step: Step; next: Step[] }

function fresh(ink: Ink, axes: ReturnType<typeof findAxes>): Step {
  const { width: w, height: h } = ink
  return {
    box: axes?.box ?? { left: w * 0.15, top: h * 0.12, bottom: h * 0.82, right: w * 0.9 },
    mode: axes?.frame ? 'frame' : 'arrows',
    traces: [],
    partial: [],
  }
}
export function useTracing(ink: Ink) {
  const [axes] = useState(() => findAxes(ink))
  const [tool, choose] = useState<TraceTool>(axes ? 'curve' : 'axes')
  const [notice, tell] = useState('')
  const [history, set] = useState<History>(() => ({ back: [], step: fresh(ink, axes), next: [] }))
  const { step, back, next } = history
  const { traces, partial } = step
  const [more, via] = useState(false)
  const [focused, focus] = useState('')
  function record(change: Partial<Step>) {
    const result = { ...step, ...change }
    result.method = result.partial.length ? tool : undefined
    set({ back: [...back.slice(-59), step], step: result, next: [] })
    tell('')
  }
  function undo(redo = false) {
    const restored = redo ? next[0] : back.at(-1)
    if (!restored) return
    if (restored.method) choose(restored.method)
    if (!restored.traces.some((q) => q.id === focused)) focus('')
    if (redo && next.length) set({ step: next[0], next: next.slice(1), back: [...back, step] })
    else if (!redo && back.length) set({ step: back.at(-1)!, back: back.slice(0, -1), next: [step, ...next] })
    tell('')
  }
  function select(method: TraceTool) {
    if (method !== tool && partial.length) record({ partial: [] })
    if (method !== tool) focus('')
    choose(method)
    via(false)
    tell('')
  }
  function resetBox() {
    const { box, mode } = fresh(ink, axes)
    record({ box, mode })
    if (!axes) tell(tr('축을 찾지 못했습니다. 모서리를 끌어 범위를 지정하세요.'))
  }
  function patch(id: string, values?: Partial<PickedTrace>) {
    record({
      traces: values
        ? traces.map((t) => (t.id === id ? { ...t, ...values } : t))
        : traces.filter((t) => t.id !== id),
    })
  }
  function finish(knots = partial) {
    if (tool === 'axes' || knots.length < (tool === 'points' ? 1 : 2)) return
    let n = traces.length + 1
    const prefix = { points: '점 ', line: '직선 ', curve: '곡선 ' }[tool]
    while (traces.some((t) => t.id === prefix + n)) n++
    const id = prefix + n
    record({ traces: [...traces, { id, method: tool, knots }], partial: [] })
    focus(id)
    via(false)
  }
  function pick(p: Point, shift = false, from?: Point) {
    if (tool === 'axes') return
    if (tool === 'points') {
      const target = traces.find((t) => t.id === focused && t.method === 'points')
      if (target) patch(target.id, { knots: [...target.knots, p] })
      else finish([p])
      return
    }
    const pending = from ? [from] : partial
    const last = pending.at(-1)
    if (!last) {
      record({ partial: [p] })
      return
    }
    if (Math.hypot(last.x - p.x, last.y - p.y) < 2) {
      tell(tr('조금 더 떨어진 지점을 찍어 주세요.'))
      return
    }
    let knots = [...pending, p]
    if (tool === 'curve') {
      const path = followStroke(ink, last, p, step.box)
      if (!path) {
        tell(tr('선이 끊겨 있어요. 선 위의 가까운 점을 찍거나 직선 도구를 선택하세요.'))
        return
      }
      const segment = fitStroke(path, Math.max(1.2, Math.max(ink.width, ink.height) * 0.0017))
      knots = joinKnots(pending, segment)
    }
    if (shift || more) record({ partial: knots })
    else finish(knots)
  }
  const cancel = () => {
    if (partial.length) record({ partial: [] })
    via(false)
    tell('')
  }
  return {
    step,
    record,
    tool,
    select,
    undo,
    canUndo: !!back.length,
    canRedo: !!next.length,
    pick,
    finish,
    resetBox,
    notice,
    tell,
    more,
    via,
    cancel,
    patch,
    focused,
    focus,
  }
}
export type Tracing = ReturnType<typeof useTracing>
