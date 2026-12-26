import { t as tr } from '../../../src/i18n/index'
import type { Handle } from '../../canvas/gizmo'
import type { Path } from '../../model'
import type { SharedShape, SharedGeometry } from './SharedGrip'
import { address } from '../../../src/workspace/sheet'
import { observationInput } from '../../../src/authoring/custom/observations'
import { directState as ref } from '../../../src/authoring/custom/binding'
import { customTool } from '../../../src/authoring/custom/compile'
import { retune, type LinkedGroup } from '../../../src/authoring/custom/object'
import { isLaboratory, isRoadLab } from '../../../src/integrated/linked'
import { definition, experimentFor } from '../../../src/integrated/catalog'
import { object } from '../../../src/authoring/fields'
import { swingPoint } from '../../../src/physics/mechanics/pendulum-geometry'
import { factory } from '../../ai/sources'

const create = factory({ width: 540, height: 300 })
const rad = Math.PI / 180
const wrap = (v: number, n: number) => ((((v - 1) % n) + n) % n) + 1
type Motion = (dx: number, dy: number, shift: boolean) => number
/** Use the same parameter change as the inspector. Bind grips only for
 * known geometric relationships. An unrelated group never receives them. */
export function sharedHandles(m: LinkedGroup, path: Path, ox: number, oy: number, z: number) {
  const { spec } = m.parameters
  let tool
  try {
    tool = customTool(spec, 'user:object', create)
  } catch {
    return []
  }
  const fields = tool.fields,
    state = tool.spec.state,
    handles: Handle[] = []
  const x0 = ox + Number((m.encode?.update?.x as { value: number })?.value ?? 0)
  const y0 = oy + Number((m.encode?.update?.y as { value: number })?.value ?? 0)
  const active = tool.visible(state)
  function grip(
    key: string | undefined,
    label: string,
    x: number,
    y: number,
    shape: SharedGeometry,
    tip: string,
    motion: Motion,
    units = '',
    cycle?: number,
  ) {
    if (!key || !active.has(key) || !Number.isFinite(x + y)) return
    const field = fields[key],
      current = state[key]
    if (typeof current !== 'number' || field.min === undefined || field.max === undefined) return
    const min = field.min,
      max = field.max,
      step = field.slider ?? (field.kind === 'integer' ? 1 : 0.1)
    const value = current + units
    const visual: SharedShape = { ...shape, kind: 'sharedGrip', title: tip, value }
    function edit(raw: number): ReturnType<Handle['drag']> {
      if (!Number.isFinite(raw)) return []
      const snapped = Number((min + step * Math.round((raw - min) / step)).toFixed(6))
      const v = cycle ? wrap(snapped, cycle) : Math.max(min, Math.min(max, snapped))
      return [[path, v === current ? m : retune(m, { [key!]: v }, create).mark]]
    }
    handles.push({
      x: x + x0,
      y: y + y0,
      label,
      visual,
      keepSelection: true,
      cursor:
        shape.part === 'turn'
          ? 'grab'
          : shape.part === 'curve' || (visual.part === 'point' && !visual.horizontal)
            ? 'ns-resize'
            : 'ew-resize',
      drag: (dx, dy, shift, precise) =>
        edit(motion(dx * (precise ? 0.25 : 1), dy * (precise ? 0.25 : 1), !!shift)),
      nudge: (dx, dy) => edit(current + (dx - dy) * step),
      ...(cycle && { click: () => edit(current + 1) }),
    })
  }

  if (isLaboratory(m) || isRoadLab(m)) {
    const experiment = experimentFor(spec.elements.assembly.type)
    const key = experiment ? 'position' : 'time'
    const current = Number(state[key])
    const axis = experiment ? definition(experiment).axis : { label: tr('시간'), unit: 's' }
    for (const plot of m.marks) {
      if (plot.type !== 'signalPlot' || !plot.xAxis.ticks?.some(t => t.reading?.series === 'current')) continue
      const x = plot.x + current * plot.xAxis.unit
      const y = plot.y - (plot.yAxis.min ?? 0) * plot.yAxis.unit
      grip(key, tr('{0} 측정 지점', plot.name), x, y, { part: 'point', horizontal: true },
        tr('좌우로 끌어 {0} 조절', axis.label), dx => current + dx / plot.xAxis.unit, ' ' + axis.unit)
    }
    return handles
  }

  const disk = m.marks.find((q) => q.type === 'radialDiagram')
  if (disk && spec.elements.disk?.type === 'Radial' && typeof state.n === 'number') {
    const n = state.n,
      step = 360 / n
    const arrow = m.marks.find((q) => q.type === 'drawingGuide' && q.guides?.[0].kind === 'arrow')
    const guide = arrow?.type === 'drawingGuide' ? arrow.guides?.[0] : undefined
    if (guide && arrow?.type === 'drawingGuide' && typeof state.target === 'number') {
      const { x, y } = guide.to,
        radius = Math.hypot(x, y)
      const angle = Math.atan2(y, x) / rad
      const start = state.target
      if (radius > 1)
        grip(
          'target',
          tr('바늘 방향'),
          arrow.x + x,
          arrow.y + y,
          { part: 'turn', angle, radius, step, full: true },
          tr('바늘을 돌려 칸에 맞추기 · 클릭하면 한 칸씩 이동'),
          (dx, dy) =>
            Math.hypot(x + dx, y + dy) < radius * 0.13
              ? start
              : start + (Math.atan2(y + dy, x + dx) / rad - angle) / step,
          tr('번째 칸'),
          n,
        )
    }
    const angle = -39,
      radius = disk.radius + 6 / z
    grip(
      'n',
      tr('회전판 칸 수'),
      disk.x + radius * Math.cos(angle * rad),
      disk.y + radius * Math.sin(angle * rad),
      { part: 'sectors', angle, radius, step },
      tr('좌우로 드래그해 등분 수 조절 · Shift로 두 칸씩'),
      (dx, _dy, shift) => n + ((dx * z) / 17) * (shift ? 2 : 1),
      tr('칸'),
    )
  }
  const panels = spec.elements[spec.root].children!.map((k) => spec.elements[k])
  const plots = panels.filter((n) => n.type === 'motion' || n.type === 'market' || n.type === 'observations')
  const lenses = panels.filter((n) => n.type === 'thinLens')
  const swings = panels.filter((n) => n.type === 'swing')
  let plot = 0,
    lens = 0,
    pendulum = 0
  for (const mark of m.marks) {
    if (mark.type === 'opticalBench') {
      const p = lenses[lens++]?.props
      const key = ref(p?.distance)
      const L = mark.parts.find((p) => p.kind === 'lens'),
        P = mark.parts.find((p) => p.kind === 'object')
      if (!L || !P || !mark.construction || !key || typeof state[key] !== 'number') continue
      const u = state[key],
        span = L.at - P.at,
        F = mark.construction.focalLength
      if (span <= 0 || F <= 0) continue
      const f = (u * F) / span,
        convex = L.profile !== 'concave'
      if (convex && u <= f) continue
      // The fit includes the image. Invert its normalized position instead
      // of assuming that one centimetre always occupies the same pixel width.
      const fraction = convex ? 1 - f / u : u / (u + f)
      const available = span / fraction
      grip(
        key,
        tr('물체와 렌즈 사이 거리 {0}', lens),
        mark.x + L.at,
        mark.y + (L.height ?? 50) * 0.24,
        { part: 'lens', span },
        tr('렌즈를 좌우로 움직여 물체 거리 조절'),
        (dx) => {
          const r = Math.min(0.999, Math.max(0.001, fraction + dx / available))
          return ((convex ? 1 : r) * f) / (1 - r)
        },
        ' cm',
      )
    }
    if (mark.type === 'pendulum') {
      const key = ref(swings[pendulum++]?.props?.angle)
      if (!key) continue
      const b = mark.positions.find((q) => q.angle && !q.ghost) ?? mark.positions.find((q) => q.angle)
      if (!b) continue
      const tip = swingPoint(mark.length, b.angle)
      grip(
        key,
        tr('진자 최대각 {0}', pendulum),
        mark.x + tip.x,
        mark.y + tip.y,
        { part: 'turn', angle: 90 - b.angle, radius: mark.length, step: 15, full: false },
        tr('원호를 따라 움직여 양 끝의 각도 조절'),
        (dx, dy, shift) => {
          const a = Math.atan2(Math.abs(tip.x + dx), tip.y + dy) / rad
          return shift ? Math.round(a / 5) * 5 : a
        },
        '°',
      )
    }
    if (mark.type !== 'signalPlot') continue
    const panel = plots[plot++],
      p = panel?.props
    if (!p) continue
    const ux = mark.xAxis.unit,
      uy = mark.yAxis.unit
    if (panel.type === 'observations') {
      const input = observationInput(spec, panel)
      if (!input?.scale || !active.has(input.key) || fields[input.key]?.kind !== 'rows') continue
      const { scale, data } = input
      const quantum = Math.max(1e-6, 10 ** Math.floor(Math.log10((scale.max - scale.min) / 50)))
      for (const [row, r] of data.entries()) {
        for (let col = 1; col < r.length; col++) {
          const value = r[col],
            name = address(row, col)
          const near = r.slice(1).flatMap((v, i) => (Math.abs(v - value) * uy * z < 15 ? [i + 1] : []))
          const dx = (near.indexOf(col) - (near.length - 1) / 2) * 16
          function move(raw: number, shift?: boolean) {
            const step = shift ? scale.step : quantum
            const next = Math.max(scale.min, Math.min(scale.max, Math.round(raw / step) * step))
            if (!Number.isFinite(next)) return []
            return [
              [path, Math.abs(next - value) < 1e-8 ? m : retune(m, input!.moved(row, col, next), create).mark],
            ] as ReturnType<Handle['drag']>
          }
          handles.push({
            x: x0 + mark.x + ux * r[0] + dx / z,
            y: y0 + mark.y - uy * value,
            label: tr('측정값 {0}{1}', name, (plots.length > 1 ? ' · ' + plot : '')),
            keepSelection: true,
            cursor: 'ns-resize',
            visual: {
              kind: 'sharedGrip',
              part: 'datum',
              offset: dx,
              marker: col,
              title: tr('위아래로 끌어 표와 그래프 조절 · Shift 눈금에 맞추기'),
              value: String(value),
            },
            drag: (_x, y, shift, precise) => move(value - (y * (precise ? 0.25 : 1)) / uy, shift),
            nudge: (x, y, shift) => move(value + (x - y) * (shift ? scale.step : quantum), shift),
          })
        }
      }
      continue
    }
    if (panel.type === 'motion' && Array.isArray(p.data)) {
      const line = mark.series[0]
      if (line?.kind !== 'curve') continue
      const used = new Set<string>()
      for (const [i, row] of p.data.entries()) {
        const knot = line.knots[i]
        if (!knot || !Array.isArray(row)) continue
        const turn =
          object(row[0]) && typeof row[0].$calc === 'string'
            ? /^[0-9.]+\s*-\s*([a-zA-Z_]\w*)$/.exec(row[0].$calc)
            : undefined
        const xKey = ref(row[0]) ?? turn?.[1],
          yKey = ref(row[1])
        const key = xKey ?? yKey
        if (!key || used.has(key) || typeof state[key] !== 'number') continue
        const value = state[key]
        used.add(key)
        grip(
          key,
          (fields[key].label ?? key) + ' ' + plot,
          mark.x + ux * knot.x,
          mark.y - uy * knot.y,
          { part: 'point', horizontal: !!xKey },
          xKey ? tr('좌우로 끌어 시간 조절') : tr('위아래로 끌어 측정값 조절'),
          (dx, dy) => value + (xKey ? (turn ? -dx : dx) / ux : -dy / uy),
        )
      }
    }
    if (panel.type === 'market') {
      const moving = mark.series.at(-1)
      const demand = p.shift === 'demand'
      const from = mark.series[demand ? 0 : 1]
      if (!moving || moving.kind !== 'curve' || from?.kind !== 'curve') continue
      const negative =
        object(p.delta) && typeof p.delta.$calc === 'string'
          ? /^-\s*([a-zA-Z_]\w*)$/.exec(p.delta.$calc)
          : undefined
      const key = ref(p.delta) ?? negative?.[1]
      if (!key || typeof state[key] !== 'number') continue
      const value = state[key],
        s = value === 0 ? from : moving
      const [a, b] = [s.knots[0], s.knots.at(-1)!]
      if (!a || !b || a.x === b.x) continue
      const x = a.x * 0.28 + b.x * 0.72,
        y = a.y * 0.28 + b.y * 0.72
      grip(
        key,
        tr('{0} 곡선 이동 {1}', (demand ? tr('수요') : tr('공급')), plot),
        mark.x + x * ux,
        mark.y - y * uy,
        {
          part: 'curve',
          slope: Math.atan2((a.y - b.y) * uy, (b.x - a.x) * ux) / rad,
          dx: 0,
          dy: value * uy * (negative ? -1 : 1),
        },
        tr('곡선을 위아래로 평행 이동 · 초기 균형은 유지'),
        (_dx, dy) => value + ((negative ? 1 : -1) * dy) / uy,
      )
    }
  }
  return handles
}
