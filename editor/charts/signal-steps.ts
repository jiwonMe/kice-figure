import { t as tr } from '../../src/i18n/index'
import type { SignalPlotMark, StepTrace } from '../../src/charts/signal-types'
import type { signalLayout } from '../../src/charts/signal-geometry'
import { precise } from './signal-wave'
import type { Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'
import { offsetGrip } from '../properties/label-handles'

function snap(v: number, unit: number, targets: number[], radius: number) {
  let nearest = v,
    dist = radius
  for (const t of targets) {
    const d = Math.abs((v - t) * unit)
    if (d < dist) {
      dist = d
      nearest = t
    }
  }
  return nearest
}
export function stepControls(
  m: SignalPlotMark,
  s: StepTrace,
  layout: ReturnType<typeof signalLayout>,
  i: number,
  p: Path,
  base: string[],
) {
  const { ux, uy, fs, project, origin, traces } = layout
  const { intervals } = traces[i].steps!
  const id = (n: number) => 'steps:' + s.id + ':' + n
  const showFor = [...base, ...intervals.map((q) => id(q.i))]
  const paths: Handle[] = [],
    nodes: Handle[] = [],
    labels: Handle[] = []
  const xs = [0, ...(m.xAxis.ticks?.map((q) => q.at) ?? []), ...(m.grid?.columns ?? [])]
  const ys = [0, ...(m.yAxis.ticks?.map((q) => q.at) ?? []), ...(m.grid?.rows ?? [])]
  if (m.grid) {
    const g = m.grid
    if (!g.rows) for (let v = Math.ceil(g.bottom); v <= g.top; v++) ys.push(v)
    if (!g.columns) for (let v = Math.ceil(g.left); v <= g.right; v++) xs.push(v)
  }
  const parent = 'series:' + s.id
  const edges = [...p, 'intervals']
  function seam(j: number) {
    const prev = intervals[j - 1],
      next = intervals[j]
    const v = prev?.end ?? s.start,
      last = !next
    const a = prev?.item.value ?? next.a.y,
      b = next?.a.y ?? a
    const point = project(v, (a + b) * 0.5)
    const key = prev ? [...edges, j - 1, 'end'] : [...p, 'start']
    const left = prev ? prev.start + Math.min(1 / Math.abs(ux), (prev.end - prev.start) * 0.5) : -Infinity
    const right = next ? next.end - Math.min(1 / Math.abs(ux), (next.end - next.start) * 0.5) : Infinity
    const update = (dx: number, radius: number): ReturnType<Drag> => {
      const n = snap(v + dx / ux, ux, xs, radius)
      return [[key, Math.max(left, Math.min(right, precise(n)))]]
    }
    nodes.push({
      ...point,
      focus: prev ? id(j - 1) : parent,
      showFor,
      label: s.id + (j === 0 ? tr(' 시작점') : last ? tr(' 끝점') : tr(' 경계 {0}', j)),
      cursor: 'ew-resize',
      visual: {
        kind: 'stepSeam',
        low: Math.abs((a - b) * uy * 0.5),
        high: -Math.abs((a - b) * uy * 0.5),
        axis: origin.y - point.y,
        at: !prev ? 'start' : last ? 'end' : 'middle',
        value: v,
      },
      drag: (x, _, shift) => update(x, shift ? 0 : 5),
      nudge: (x) => update(x, 0),
    })
  }
  seam(0)
  for (const { i: j, item, mid, a, b, start, end } of intervals) {
    const q = project(mid.x, mid.y),
      focus = id(j),
      name = tr('{0} 구간 {1}', s.id, (j + 1)),
      path = [...edges, j]
    const tick = project(end, layout.y0),
      u = project(a.x, a.y),
      v = project(b.x, b.y)
    const targets = [...ys, ...intervals.filter((t) => t.i !== j).map((t) => t.item.value)]
    const adjust = (dy: number, left: boolean, radius: number): ReturnType<Drag> => {
      const val = (left ? a.y : b.y) + dy / uy
      return [[[...path, left ? 'startValue' : 'value'], precise(snap(val, uy, targets, radius))]]
    }
    paths.push({
      ...q,
      label: tr('{0} 높이', name),
      focus,
      cursor: 'ns-resize',
      visual: {
        kind: 'stepPlateau',
        width: v.x - u.x,
        rise: v.y - u.y,
        axis: origin.y - q.y,
        value: item.value,
        from: start,
        to: end,
      },
      drag: (_, y, shift) => adjust(y, false, shift ? 0 : 5),
      nudge: (_, y) => adjust(y, false, 0),
    })
    if (item.startValue !== undefined)
      nodes.push({
        ...u,
        focus,
        showFor: [focus],
        label: tr('{0} 시작 높이', name),
        cursor: 'ns-resize',
        visual: { kind: 'stepRamp', value: a.y, dx: v.x - u.x, dy: v.y - u.y },
        drag: (_, y, shift) => adjust(y, true, shift ? 0 : 5),
        nudge: (_, y) => adjust(y, true, 0),
      })
    if (item.label)
      labels.push(offsetGrip(item.label, q, fs, [...path, 'label'], focus, tr('{0} 표기', name), 0, -fs * 0.74))
    if (item.tick)
      labels.push(offsetGrip(item.tick, tick, fs, [...path, 'tick'], focus, tr('{0} 끝 눈금', name), 0, fs * 0.71))
    seam(j + 1)
  }
  return { paths, nodes, labels }
}
