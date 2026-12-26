import { t as tr } from '../../src/i18n/index'
import { dimensionHandle } from '../properties/measurement-handles'
import { dragAngle } from '../canvas/gizmo-alignment'
import type { Orbit, OrbitSystemMark } from '../../src/earth/orbit-types'
import { ellipseHandles, screenAngle as direction } from '../drawing/ellipse-handles'
import {
  bodyOffset,
  bodyRadius,
  degrees,
  orbitAngle,
  orbitCenter,
  orbitLayout,
  orbitPoint,
} from '../../src/earth/orbit-geometry'
import { printLabelWidth } from '../../src/print/typography'
import { round, type Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'

function along(o: Orbit, angle: number, path: Path, offset = 0) {
  const p = orbitPoint(o, angle, offset)
  const tangent = direction(p, orbitPoint(o, angle + 0.01, offset))
  const nudge: Drag = (dx, dy) => [[path, round(degrees(angle + dx - dy))]]
  const drag: Drag = (dx, dy, shift) => [
    [path, round(degrees(dragAngle(orbitAngle(o, { x: p.x + dx, y: p.y + dy }, offset), shift)))],
  ]
  return { ...p, nudge, drag, tangent }
}

export function orbitHandles(m: OrbitSystemMark, base: Path): Handle[] {
  const fs = m.fontSize ?? 24,
    layout = orbitLayout(m)
  const tracks: Handle[] = [],
    grips: Handle[] = [],
    markers: Handle[] = [],
    labels: Handle[] = []
  m.orbits.forEach((o, i) => {
    const p = [...base, 'orbits', i],
      focus = 'path:' + o.id,
      showFor = i ? [focus] : [focus, '']
    const c = orbitCenter(o),
      a = o.rx,
      b = o.ry ?? a,
      rotation = o.rotation ?? 0
    const smallest = 1 + Math.max(0, ...(o.arrows ?? []).map((q) => -(q.offset ?? 0)))
    tracks.push({
      ...c,
      focus,
      label: tr('궤도 {0} 이동', o.id),
      cursor: 'move',
      visual: { kind: 'orbit', rx: a, ry: b, rotation },
      drag: (u, v) => [
        [[...p, 'cx'], round(c.x + u)],
        [[...p, 'cy'], round(c.y + v)],
      ],
    })
    grips.push(...ellipseHandles(o, p, focus, showFor, { minimum: smallest, rotationLabel: tr('궤도 기울기') }))
    o.arrows?.forEach((arrow, j) => {
      const { x, y, drag, nudge, tangent } = along(o, arrow.angle, [...p, 'arrows', j, 'angle'], arrow.offset)
      grips.push({
        x,
        y,
        drag,
        nudge,
        focus: 'arrow:' + j + ':' + o.id,
        cursor: 'grab',
        label: tr('공전 방향 {0} {1}', o.id, (j + 1)),
        click: [[[...p, 'clockwise'], !o.clockwise]],
        visual: { kind: 'direction', angle: tangent + (o.clockwise ? 180 : 0), value: arrow.angle },
      })
    })
  })
  layout.guides.forEach(({ from, to }, i) => {
    const g = m.guides![i]
    if (g.kind !== 'dimension') return
    grips.push(dimensionHandle(base, i, fs, g, from, to, tr('거리 표시')))
  })
  layout.sectors.forEach(({ orbit: o, origin, from, to }, i) => {
    for (const side of ['from', 'to'] as const) {
      if (typeof m.sectors![i][side] === 'string') continue
      const value = side === 'from' ? from : to
      const { x, y, nudge, drag } = along(o, value, [...base, 'sectors', i, side])
      grips.push({
        x,
        y,
        nudge,
        drag,
        label: tr('부채꼴 {0}{1}', (i + 1), (side === 'from' ? tr(' 시작') : tr(' 끝'))),
        cursor: 'grab',
        focus: 'sectors:' + i,
        visual: {
          kind: 'sector',
          angle: direction({ x, y }, origin),
          span: Math.hypot(x - origin.x, y - origin.y),
          value,
        },
      })
    }
  })
  m.bodies.forEach((b, i) => {
    if (b.kind === 'hidden') return
    const p = [...base, 'bodies', i],
      { x, y } = layout.positions[i],
      focus = 'body:' + b.id
    const radius = bodyRadius(b, fs),
      a = b.at
    const name = (b.label || b.id).replaceAll('\n', ' ')
    if ('orbit' in a && typeof a.angle === 'number') {
      const { drag, nudge, tangent } = along(layout.path(a.orbit), a.angle, [...p, 'at', 'angle'])
      markers.push({
        x,
        y,
        focus,
        label: tr('천체 {0}', name),
        cursor: 'grab',
        drag,
        nudge,
        visual: { kind: 'body', radius, tangent, angle: a.angle },
      })
    } else {
      const k = 'orbit' in a ? m.orbits.findIndex((o) => o.id === a.orbit) : -1
      const pos = k < 0 ? { x, y } : orbitCenter(m.orbits[k])
      const loc = k < 0 ? [...p, 'at'] : [...base, 'orbits', k]
      markers.push({
        x,
        y,
        focus,
        label: tr('천체 {0}', name),
        cursor: 'move',
        visual: { kind: 'body', radius },
        drag: (u, v) => [
          [[...loc, k < 0 ? 'x' : 'cx'], round(pos.x + u)],
          [[...loc, k < 0 ? 'y' : 'cy'], round(pos.y + v)],
        ],
      })
    }
    if (b.label) {
      const { dx, dy } = bodyOffset(b, fs),
        size = b.fontSize ?? fs,
        lines = b.label.split('\n')
      labels.push({
        x: x + dx,
        y: y + dy,
        focus,
        showFor: [focus],
        label: tr('천체 이름 이동'),
        cursor: 'move',
        visual: {
          kind: 'annotation',
          width: Math.max(...lines.map((t) => printLabelWidth(t, size))),
          height: size * lines.length * 1.15,
        },
        drag: (u, v) => [
          [[...p, 'dx'], round(dx + u)],
          [[...p, 'dy'], round(dy + v)],
        ],
      })
    }
  })
  return [...tracks, ...grips, ...labels, ...markers]
}
