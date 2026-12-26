import { t } from '../../../src/i18n/index'
import type { PendulumMark } from '../../../src/physics/mechanics/pendulum-types'
import { pendulumLayout, swingPoint } from '../../../src/physics/mechanics/pendulum-geometry'
import { directionOf, offsetPoint } from '../../../src/graphics/diagram-vector'
import { degrees } from '../../../src/earth/orbit-geometry'
import { round, type Path } from '../../model'
import type { Drag, Handle } from '../../canvas/gizmo'
import { offsetGrip } from '../../properties/label-handles'
import { moved } from '../../properties/measurement-handles'
import { dragAngle } from '../../canvas/gizmo-alignment'
import type { DiagramPoint } from '../../../src/graphics/diagram-types'

export function pendulumHandles(m: PendulumMark, base: Path) {
  const { positions, vertical, origin, arc, heights, fs } = pendulumLayout(m)
  const handles: Handle[] = [],
    tags: Handle[] = [],
    nodes: Handle[] = []
  const dist = (p: DiagramPoint) => Math.hypot(p.x, p.y)
  if (arc?.d) {
    const { mid, radius, sweep, d, spec: q } = arc,
      focus = 'arc',
      p = [...base, 'arc']
    const drag =
      (a: DiagramPoint): Drag =>
      (x, y) => [
        [[...p, 'offset'], Math.max(1 - m.length, round(radius - m.length + dist(moved(a, x, y)) - dist(a)))],
      ]
    handles.push({
      ...mid,
      focus,
      label: t('궤적 반경'),
      cursor: 'grab',
      showFor: [focus],
      visual: { kind: 'angleArc', ...mid, radius, sweep, d, angle: -directionOf(origin, mid) },
      drag: drag(mid),
      grab: (x, y) => drag(moved(mid, x, y)),
    })
    if (q.arrow) {
      const tip = arc.tip
      handles.push({
        ...tip,
        focus,
        label: t('궤적 방향'),
        cursor: 'grab',
        visual: { kind: 'direction', angle: 90 - arc.end - Math.sign(sweep) * 90, value: sweep },
        click: () => [[p, { ...q, from: q.to, to: q.from, trimStart: q.trimEnd ?? 0, trimEnd: q.trimStart ?? 0 }]],
        drag: (x, y) => {
          const v = directionOf(origin, moved(tip, x, y)) - directionOf(origin, tip)
          const total =
            positions.find((k) => k.spec.id === q.to)!.spec.angle -
            positions.find((k) => k.spec.id === q.from)!.spec.angle
          return [
            [
              [...p, 'trimEnd'],
              Math.max(
                0,
                Math.min(0.999 - (q.trimStart ?? 0), round((q.trimEnd ?? 0) - (degrees(v + 180) - 180) / total)),
              ),
            ],
          ]
        },
      })
    }
  }
  if (vertical)
    handles.push({
      ...vertical.tip,
      focus: 'pivot',
      showFor: ['pivot'],
      label: t('수직 기준선 길이'),
      cursor: 'ns-resize',
      visual: { kind: 'deviceEdge', angle: 90, value: vertical.tip.y },
      drag: (_, y) => [[[...base, 'vertical', 'length'], Math.max(1, round(vertical.tip.y + y))]],
    })
  for (const [i, h] of heights.entries()) {
    const focus = 'heights:' + i,
      p = [...base, 'heights', i],
      name = t('높이 {0}', (i + 1))
    handles.push({
      ...h.mid,
      focus,
      label: t('{0} 치수선', name),
      cursor: 'ew-resize',
      visual: { kind: 'transfer', angle: 90, length: Math.max(12, h.length) },
      drag: (x) => [[[...p, 'x'], round(h.spec.x + x)]],
    })
    if (typeof h.spec.to === 'number')
      handles.push({
        ...h.b,
        focus,
        showFor: [focus],
        label: t('{0} 기준면', name),
        cursor: 'ns-resize',
        visual: { kind: 'deviceEdge', angle: 90, value: h.b.y },
        drag: (_, y) => [[[...p, 'to'], round(h.b.y + y)]],
      })
    if (h.spec.label)
      tags.push(offsetGrip(h.spec.label, h.mid, fs, [...p, 'label'], focus, t('{0} 표기', name), fs * 0.62))
  }
  for (const [i, s] of positions.entries()) {
    const { spec: q, bob, half, r, measure, indicator } = s
    const p = [...base, 'positions', i],
      name = q.id + ' ',
      focus = 'positions:' + q.id,
      showFor = [focus]
    const u = swingPoint(1, q.angle),
      length = m.length
    const turn =
      (start: DiagramPoint): Drag =>
      (x, y, shift) => {
        const tip = moved(start, x, y)
        let v = q.angle + directionOf(origin, tip) - directionOf(origin, start)
        v = degrees(v + 180) - 180
        return [[[...p, 'angle'], round(dragAngle(v, shift))]]
      }
    handles.push({
      ...half,
      focus,
      label: t('{0}실 길이', name),
      cursor: 'grab',
      visual: { kind: 'tether', angle: 90 - q.angle, length },
      drag: (x, y) => [
        [[...base, 'length'], Math.max(1, 1 - (m.arc?.offset ?? 0), round(length + x * u.x + y * u.y))],
      ],
      nudge: (x, y) => [[[...base, 'length'], Math.max(1, 1 - (m.arc?.offset ?? 0), round(length + x + y))]],
    })
    nodes.push({
      ...bob,
      focus,
      cursor: 'grab',
      label: t('{0}추 각도', name),
      visual: { kind: 'bob', angle: q.angle, radius: r, length, ghost: !!q.ghost },
      drag: turn(bob),
      grab: (x, y) => turn(moved(bob, x, y)),
      nudge: (x, y) => [[[...p, 'angle'], Math.max(-180, Math.min(180, round(q.angle + x - y)))]],
    })
    const a = q.angle - 90,
      pos = offsetPoint(bob, a, r)
    nodes.push({
      ...pos,
      focus,
      showFor,
      label: t('{0}추 반지름', name),
      cursor: 'crosshair',
      visual: { kind: 'radius', radius: r, angle: -a },
      drag: (x, y) => [
        [[...(q.radius === undefined ? base : p), 'radius'], Math.max(0.1, round(r + x * u.x + y * u.y))],
      ],
    })
    if (q.label) tags.push(offsetGrip(q.label, bob, fs, [...p, 'label'], focus, t('{0}이름', name), 0, r + fs * 0.59))
    if (q.caption)
      tags.push(offsetGrip(q.caption, bob, fs, [...p, 'caption'], focus, t('{0}보조 표기', name), 0, -r - fs * 0.59))
    if (measure) {
      const { spec: d, mid, normal } = measure,
        u = offsetPoint(origin, normal, 1)
      const at = { x: mid.x * 0.5 + u.x * d.bend * 0.25, y: mid.y * 0.5 + u.y * d.bend * 0.25 }
      handles.push({
        ...at,
        focus,
        showFor,
        cursor: 'grab',
        label: t('{0}실 길이 치수선', name),
        visual: { kind: 'deviceEdge', angle: -normal, value: d.bend },
        drag: (x, y) => [[[...p, 'measure', 'bend'], round(d.bend + (x * u.x + y * u.y) / 0.75)]],
      })
      if (d.label) tags.push(offsetGrip(d.label, mid, fs, [...p, 'measure', 'label'], focus, t('{0}길이 표기', name)))
    }
    if (indicator) {
      const { mid, spec: v, d } = indicator
      handles.push({
        ...mid,
        focus,
        showFor,
        label: t('{0}각도 호', name),
        cursor: 'grab',
        visual: { kind: 'angleArc', ...mid, angle: 90 - q.angle / 2, radius: v.radius, d, sweep: q.angle },
        drag: (x, y) => [[[...p, 'angleMark', 'radius'], Math.max(1, round(dist(moved(mid, x, y))))]],
      })
      if (v.label)
        tags.push(
          offsetGrip(v.label, mid, fs, [...p, 'angleMark', 'label'], focus, t('{0}각도 표기', name), 0, fs * 0.72),
        )
    }
  }
  nodes.push({
    ...origin,
    focus: 'pivot',
    label: t('진자 회전축'),
    cursor: 'move',
    visual: { kind: 'pivot' },
    drag: (x, y) => [
      [[...base, 'x'], round(m.x + x)],
      [[...base, 'y'], round(m.y + y)],
    ],
  })
  return [...handles, ...tags, ...nodes]
}
