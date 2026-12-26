import { t as tr } from '../../../src/i18n/index'
import type { RailCircuitMark, RailProbe } from '../../../src/physics/electricity/rail-types'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { between, directionOf, offsetPoint } from '../../../src/graphics/diagram-vector'
import { degrees } from '../../../src/earth/orbit-geometry'
import { railLayout } from '../../../src/physics/electricity/rail-geometry'
import { moveOnRail } from '../../../src/physics/electricity/rail-edit'
import { polyline } from '../../../src/graphics/projected'
import { rotationGrips } from './induction-handles'
import { offsetGrip } from '../../properties/label-handles'
import { dragAngle } from '../../canvas/gizmo-alignment'
import type { Handle, Drag } from '../../canvas/gizmo'
import { round, type Path } from '../../model'

const moved = (p: Point, x: number, y: number) => ({ x: p.x + x, y: p.y + y })
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const positive = (n: number) => Math.max(1, round(n))
const axis = (a: number) => offsetPoint({ x: 0, y: 0 }, a, 1)
const delta = (a: number, x: number, y: number) => axis(a).x * x + axis(a).y * y

export function railHandles(m: RailCircuitMark, base: Path) {
  const t = m.track,
    s = m.step
  const { fs, point, angle, spacing, segment, step, bars, measures, resistor, radial } = railLayout(m)
  const rails: Handle[] = [],
    sliders: Handle[] = [],
    pins: Handle[] = [],
    labels: Handle[] = [],
    arrows: Handle[] = []
  const shared = { showFor: ['', 'track'], focus: 'track' }
  function slide(
    at: number,
    atPoint: Point,
    focus: string,
    path: Path,
    label: string,
    d: string,
    contacts: number[],
    inset = 0,
  ) {
    const a = angle(at)
    const drag =
      (p: Point): Drag =>
      (x, y, shift) => [[path, moveOnRail(t, at, p, x, y, shift, inset)]]
    sliders.push({
      ...atPoint,
      label,
      focus,
      cursor: radial ? 'grab' : 'ew-resize',
      visual: {
        ...atPoint,
        kind: 'railSlide',
        at,
        d,
        angle: 90 - a,
        track: segment(0, 1, 0),
        contacts,
        sweep: t.kind === 'radial' ? t.sweep : undefined,
      },
      drag: drag(atPoint),
      grab: (x, y) => drag(moved(atPoint, x, y)),
      nudge: (x, y) => [[path, Math.max(inset, Math.min(1 - inset, round(at + (x - y) * 0.001)))]],
    })
  }
  function probe(q: Point & { spec: RailProbe }, a: Point, b: Point, focus: string, path: Path, label: string) {
    const len = dist(a, b),
      axis = directionOf(a, b)
    if (len > 0)
      pins.push({
        x: q.x,
        y: q.y,
        label,
        focus,
        showFor: [focus],
        cursor: 'grab',
        visual: { kind: 'loopPin', edge: tr('기준점'), angle: -axis, value: q.spec.at },
        drag: (x, y, shift) => {
          const f = q.spec.at + delta(axis, x, y) / len
          return [[[...path, 'at'], Math.max(0, Math.min(1, shift ? Math.round(f * 10) / 10 : round(f)))]]
        },
      })
    if (q.spec.label)
      labels.push(offsetGrip(q.spec.label, q, fs, [...path, 'label'], focus, tr('{0} 표기', label), fs * 0.58))
  }
  function gap(from: number, to: number, g: number, p: Path, name: string) {
    const at = from + (to - from) * 0.54,
      a = angle(at),
      q = point(at, g)
    const drag =
      (origin: Point): Drag =>
      (x, y) => [
        [
          p,
          positive(g + (radial ? dist({ x: 0, y: 0 }, moved(origin, x, y)) - Math.hypot(origin.x, origin.y) : -y)),
        ],
      ]
    rails.push({
      ...q,
      ...shared,
      cursor: radial ? 'crosshair' : 'ns-resize',
      label: name,
      visual: { ...q, kind: 'railGap', angle: 90 - a, gap: g, d: segment(from, to, g) },
      drag: drag(q),
      grab: (x, y) => drag(moved(q, x, y)),
    })
  }
  gap(0, s?.at ?? 1, m.gap, [...base, 'gap'], s ? tr('첫 구간 간격') : tr('레일 간격'))
  if (step && s) {
    gap(s.at, 1, s.gap, [...base, 'step', 'gap'], tr('둘째 구간 간격'))
    const u = step.probe?.spec.at === 0.5 ? 0.77 : 0.5,
      q = between(step.a, step.b, u)
    slide(
      s.at,
      q,
      'track',
      [...base, 'step', 'at'],
      tr('단차 위치'),
      polyline(step.a, step.b),
      [(s.gap - m.gap) * u, (s.gap - m.gap) * (u - 1)],
      0.001,
    )
    if (step.probe) probe(step.probe, step.a, step.b, 'track', [...base, 'step', 'probe'], tr('단차 기준점'))
  }
  const tp = [...base, 'track'],
    center = { x: 0, y: 0 }
  if (t.kind === 'linear') {
    rails.push({
      ...point(1, 0),
      ...shared,
      label: tr('레일 길이'),
      cursor: 'ew-resize',
      visual: { kind: 'deviceEdge', angle: 0, value: t.length },
      drag: (x) => [[[...tp, 'length'], positive(t.length + x)]],
    })
  } else {
    const start = point(0, m.gap),
      end = point(1, spacing(1)),
      p = point(0.63, 0)
    const turn =
      (u: number, v: number): Drag =>
      (x, y, shift) => {
        const origin = moved(start, u, v)
        const a = angle(0) + directionOf(center, moved(origin, x, y)) - directionOf(center, origin)
        return [[[...tp, 'start'], degrees(round(dragAngle(a, shift)))]]
      }
    rails.push(
      {
        ...p,
        ...shared,
        cursor: 'crosshair',
        label: tr('안쪽 반지름'),
        visual: { kind: 'radius', angle: -angle(0.63), radius: t.innerRadius },
        drag: (x, y) => [[[...tp, 'innerRadius'], positive(dist(center, moved(p, x, y)))]],
      },
      {
        ...start,
        ...shared,
        cursor: 'grab',
        label: tr('레일 회전'),
        visual: { kind: 'rotate', angle: -angle(0), value: angle(0) },
        drag: turn(0, 0),
        grab: turn,
      },
      {
        ...end,
        ...shared,
        cursor: 'crosshair',
        label: tr('레일 중심각'),
        visual: { kind: 'sector', angle: 180 - angle(1), span: t.innerRadius + spacing(1), value: t.sweep },
        drag: (x, y, shift) => [
          [
            [...tp, 'sweep'],
            Math.min(
              359.9,
              Math.max(0.1, round(dragAngle(degrees(directionOf(center, moved(end, x, y)) - angle(0)), shift))),
            ),
          ],
        ],
      },
    )
  }
  for (const [i, d] of measures.entries()) {
    const focus = 'measures:' + i,
      p = [...base, 'measures', i],
      label = tr('치수 {0}', (i + 1))
    const anchor = between(d.a, d.b, 0.23)
    slide(d.spec.at, anchor, focus, [...p, 'at'], tr('{0} 위치', label), polyline(d.a, d.b), [
      0.23 * d.length,
      -0.77 * d.length,
    ])
    if (d.spec.label) labels.push(offsetGrip(d.spec.label, d.mid, fs, [...p, 'label'], focus, tr('{0} 표기', label)))
  }
  if (resistor) {
    const { mid, d, spec: r, at, length, angle: a } = resistor,
      p = [...base, 'resistor'],
      focus = 'resistor'
    const offset = r.offset ?? (radial ? fs * 0.87 : 0)
    const inset = t.kind === 'linear' ? length / (t.length * 2) : 0
    sliders.push({
      ...mid,
      focus,
      label: tr('저항 위치'),
      cursor: radial ? 'grab' : 'ew-resize',
      visual: { ...mid, kind: 'railResistor', length, d, radial, offset, at, angle: -a },
      drag: (x, y, shift) =>
        radial
          ? [[[...p, 'offset'], round(offset + delta(a - 90, x, y))]]
          : [[[...p, 'at'], moveOnRail(t, at, mid, x, y, shift, inset)]],
    })
    if (r.label) labels.push(offsetGrip(r.label, mid, fs, [...p, 'label'], focus, tr('저항 표기'), 0, fs * 0.99))
    pins.push({
      ...offsetPoint(mid, a, length / 2),
      focus,
      showFor: [focus],
      cursor: 'ew-resize',
      label: tr('저항 길이'),
      visual: { kind: 'deviceEdge', angle: -a, value: length },
      drag: (x, y) => [
        [
          [...p, 'length'],
          Math.min(t.kind === 'linear' ? t.length : m.gap, positive(length + 2 * delta(a, x, y))),
        ],
      ],
    })
  }
  for (const [i, b] of bars.entries()) {
    const { spec: r, velocity, turn, bearing: a, indicator } = b,
      path = [...base, 'rods', i],
      focus = 'rods:' + r.id,
      name = r.id + ' '
    const span = spacing(r.at)
    const showFor = [focus]
    const u = r.probe && Math.abs(r.probe.at - 0.5) < 0.12 ? 0.29 : 0.5
    const pos = between(b.lo, b.hi, u)
    slide(r.at, pos, focus, [...path, 'at'], tr('{0}막대 위치', name), polyline(b.start, b.end), [
      span * u,
      span * (u - 1),
    ])
    const over = r.overhang ?? fs * 0.36
    pins.push({
      ...b.end,
      focus,
      showFor,
      label: tr('{0}막대 여분', name),
      cursor: 'grab',
      visual: { kind: 'deviceEdge', angle: -a, value: over },
      drag: (x, y) => [[[...path, 'overhang'], Math.max(0, round(over + delta(a, x, y)))]],
    })
    if (r.label)
      labels.push(offsetGrip(r.label, b.label, fs, [...path, 'label'], focus, tr('{0}이름', name), 0, -fs * 0.71))
    if (b.probe) probe(b.probe, b.lo, b.hi, focus, [...path, 'probe'], tr('{0}기준점', name))
    if (velocity) {
      const { end, spec: v, mid, dir } = velocity,
        p = [...path, 'velocity']
      arrows.push({
        ...end,
        focus,
        cursor: 'grab',
        label: tr('{0}속도', name),
        visual: {
          kind: 'vector',
          value: v.length,
          angle: -degrees(dir),
          length: v.length,
          head: v.headSize ?? fs * 0.46,
        },
        click: () => [[[...p, 'reverse'], !v.reverse]],
        drag: (x, y) => {
          const along = delta(dir, x, y) + v.length + velocity.gap
          return [
            [[...p, 'length'], positive(Math.abs(along) - velocity.gap)],
            [[...p, 'reverse'], along < 0 ? !v.reverse : !!v.reverse],
          ]
        },
      })
      if (v.label)
        labels.push(offsetGrip(v.label, mid, fs, [...p, 'label'], focus, tr('{0}속도 표기', name), 0, -fs * 0.6))
    }
    if (turn) {
      const g = rotationGrips(turn, turn.c, [...path, 'turn'], name, focus, ['', 'track', focus], fs, a, 0.59)
      pins.push(g.arc)
      arrows.push(g.arrow)
      if (g.label) labels.push(g.label)
    }
    if (indicator?.d) {
      const { spec: v, mid, d } = indicator,
        p = [...path, 'angle']
      pins.push({
        ...mid,
        focus,
        showFor,
        cursor: 'grab',
        label: tr('{0}각도 표시 반지름', name),
        visual: {
          kind: 'angleArc',
          ...mid,
          d,
          radius: v.radius,
          angle: -directionOf(center, mid),
          sweep: a - angle(0),
        },
        drag: (x, y) => [[[...p, 'radius'], positive(dist(center, moved(mid, x, y)))]],
      })
      if (v.label) labels.push(offsetGrip(v.label, mid, fs, [...p, 'label'], focus, tr('{0}각도 표기', name), fs * 0.5))
    }
  }
  return [...rails, ...sliders, ...labels, ...pins, ...arrows]
}
