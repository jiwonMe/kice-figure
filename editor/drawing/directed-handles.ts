import { t as tr } from '../../src/i18n/index'
import { bendProcess, nearestCurveParameter, reverseCurve, type CurveLayout } from '../../src/drawing/directed-curve'
import type { DiagramPoint } from '../../src/graphics/diagram-types'
import { directionOf, offsetPoint } from '../../src/graphics/diagram-vector'
import { delta } from '../../src/graphics/geometry-clip'
import { offsetGrip } from '../properties/label-handles'
import { dragAngle } from '../canvas/gizmo-alignment'
import { round, type Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'

export function directedHandles(
  item: CurveLayout,
  p: Path,
  focus: string,
  name: string,
  fs: number,
  options?: { unproject?: (v: DiagramPoint) => DiagramPoint; reverse?: boolean; toggle?: () => ReturnType<Drag> },
) {
  const local = options?.unproject ?? ((p: DiagramPoint) => p)
  const { curve: c, pos, mid, path, angle, segment, at } = item
  const bend =
    (t: number): Drag =>
    (dx, dy, shift) => {
      if (shift) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0
        else dx = 0
      }
      const bent = bendProcess(item, t, dx, dy)
      if (options)
        return [
          [[...p, 'out'], local(bent.out)],
          [[...p, 'in'], local(bent.in)],
        ]
      return [[p, bent]]
    }
  const trace: Handle = {
    ...mid,
    focus,
    label: tr('{0} 곡선', name),
    cursor: 'grab',
    visual: { kind: 'curveTrace', d: path, ...mid, dense: !!options },
    drag: bend(0.5),
    grab: (u, v) => bend(nearestCurveParameter(item, { x: mid.x + u, y: mid.y + v })),
  }
  const tangents: Handle[] = [],
    arrow: Handle[] = [],
    labels: Handle[] = []
  if (c.arrow !== false)
    arrow.push({
      ...pos,
      focus,
      label: tr('{0} 화살촉', name),
      cursor: 'pointer',
      visual: { kind: 'pathArrow', angle: -angle + (options?.reverse ? 180 : 0), at },
      click: options?.toggle ?? (() => [[p, reverseCurve(c)]]),
      drag: (u, v, shift) => {
        const t = nearestCurveParameter(item, { x: pos.x + u, y: pos.y + v })
        return [[[...p, 'at'], Math.max(0.01, Math.min(0.99, shift ? Math.round(10 * t) / 10 : round(t)))]]
      },
    })
  for (const side of ['out', 'in'] as const) {
    const start = side === 'out',
      q = start ? segment.c : segment.d,
      point = start ? segment.a : segment.b
    const vec = delta(q, point)
    tangents.push({
      ...q,
      focus,
      showFor: [focus],
      cursor: 'crosshair',
      label: name + (start ? tr(' 시작 접선') : tr(' 끝 접선')),
      visual: { kind: 'curveTangent', dx: vec.x, dy: vec.y, angle: directionOf(point, q) },
      drag: (u, v, shift) => {
        const next = { x: round(vec.x + u), y: round(vec.y + v) }
        const o = { x: 0, y: 0 }
        return [
          [
            [...p, side],
            local(
              shift ? offsetPoint(o, dragAngle(directionOf(o, next), true), Math.hypot(next.x, next.y)) : next,
            ),
          ],
        ]
      },
    })
  }
  if (c.label)
    labels.push(offsetGrip(c.label, item.label, fs, [...p, 'label'], focus, tr('{0} 표기', name), 0, -fs * 0.82))
  return { trace, tangents, arrow, labels }
}
