import { dragAngle } from './gizmo-alignment'
import type { Orbit, OrbitSystemMark } from '../src/orbit-types'
import { ellipseHandles, screenAngle as direction } from './ellipse-handles'
import {
  bodyOffset,
  bodyRadius,
  degrees,
  orbitAngle,
  orbitCenter,
  orbitLayout,
  orbitPoint,
} from '../src/orbit-geometry'
import { printLabelWidth } from '../src/typography'
import { round, type Path } from './model'
import type { Drag, Handle } from './gizmo'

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
      label: '궤도 ' + o.id + ' 이동',
      cursor: 'move',
      visual: { kind: 'orbit', rx: a, ry: b, rotation },
      drag: (u, v) => [
        [[...p, 'cx'], round(c.x + u)],
        [[...p, 'cy'], round(c.y + v)],
      ],
    })
    grips.push(...ellipseHandles(o, p, focus, showFor, { minimum: smallest, rotationLabel: '궤도 기울기' }))
    o.arrows?.forEach((arrow, j) => {
      const { x, y, drag, nudge, tangent } = along(o, arrow.angle, [...p, 'arrows', j, 'angle'], arrow.offset)
      grips.push({
        x,
        y,
        drag,
        nudge,
        focus: 'arrow:' + j + ':' + o.id,
        cursor: 'grab',
        label: '공전 방향 ' + o.id + ' ' + (j + 1),
        click: [[[...p, 'clockwise'], !o.clockwise]],
        visual: { kind: 'direction', angle: tangent + (o.clockwise ? 180 : 0), value: arrow.angle },
      })
    })
  })
  layout.guides.forEach(({ from, to }, i) => {
    const g = m.guides![i]
    if (g.kind !== 'dimension') return
    const vertical = g.axis === 'y'
    const baseAt = g.baseline ?? (vertical ? Math.min(from.x, to.x) - fs * 2 : Math.max(from.y, to.y) + fs * 2)
    grips.push({
      x: vertical ? baseAt : (from.x + to.x) / 2,
      y: vertical ? (from.y + to.y) / 2 : baseAt,
      label: '거리 표시 ' + (i + 1),
      focus: 'guides:' + i,
      cursor: vertical ? 'ew-resize' : 'ns-resize',
      visual: {
        kind: 'transfer',
        angle: vertical ? 90 : 0,
        length: vertical ? Math.abs(from.y - to.y) : Math.abs(from.x - to.x),
      },
      drag: (dx, dy) => [[[...base, 'guides', i, 'baseline'], round(baseAt + (vertical ? dx : dy))]],
    })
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
        label: '부채꼴 ' + (i + 1) + (side === 'from' ? ' 시작' : ' 끝'),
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
        label: '천체 ' + name,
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
        label: '천체 ' + name,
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
        label: '천체 이름 이동',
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
