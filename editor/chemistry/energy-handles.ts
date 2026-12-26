import { t as tr } from '../../src/i18n/index'
import { dragAngle } from '../canvas/gizmo-alignment'
import type { EnergyLevelsMark } from '../../src/chemistry/energy-types'
import type { DiagramPoint } from '../../src/graphics/diagram-types'
import { arcPosition, energyLayout, energyState, levelRange, nearestLevel } from '../../src/chemistry/energy-geometry'
import { connectTransition, reverseTransition } from '../../src/chemistry/energy-edit'
import { labelBox } from '../../src/graphics/diagram-label'
import { directionOf, offsetPoint } from '../../src/graphics/diagram-vector'
import { degrees, rad } from '../../src/earth/orbit-geometry'
import { round, type Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'
import { offsetGrip } from '../properties/label-handles'

const shift = (pt: DiagramPoint, x: number, y: number) => ({ x: pt.x + x, y: pt.y + y })
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export function energyHandles(m: EnergyLevelsMark, base: Path): Handle[] {
  const fs = m.fontSize ?? 26
  const layout = energyLayout(m),
    { start, sweep, center: c } = layout
  const rows: Handle[] = [],
    bands: Handle[] = [],
    stems: Handle[] = [],
    labels: Handle[] = [],
    tips: Handle[] = []
  layout.rows.forEach(({ a, b, radius, y }, i) => {
    const l = m.levels[i],
      p = [...base, 'levels', i],
      focus = 'levels:' + l.id
    const bounds = levelRange(m, i)
    const set = (v: number) => clamp(round(v), bounds.min, bounds.max)
    const drag: Drag = (_, v) => [[[...p, 'y'], set(y + v)]]
    const name = tr('준위 {0}', l.id)
    const state = energyState(l)
    if (m.radial) {
      const theta = start + sweep / 2,
        pt = offsetPoint(c, theta, radius)
      const from =
        (dx: number, dy: number): Drag =>
        (u, v) => {
          const a = shift(pt, dx, dy)
          const distance = (x: number, y: number) => Math.hypot(a.x + x - c.x, a.y + y - c.y)
          return [[[...p, 'y'], set(y + distance(0, 0) - distance(u, v))]]
        }
      rows.push({
        ...pt,
        focus,
        cursor: 'grab',
        label: tr('{0} 반지름', name),
        visual: { kind: 'radialLevel', start, sweep, radius, angle: theta },
        grab: from,
        drag: from(0, 0),
        nudge: (u, v) => drag(0, v - u),
      })
      if (l.electron) {
        const e = l.electron,
          point = offsetPoint(c, e.angle, radius)
        tips.push({
          ...point,
          focus,
          label: tr('{0} 전자', name),
          cursor: 'grab',
          visual: { kind: 'body', radius: e.radius ?? fs * 0.21, angle: e.angle, tangent: 90 - e.angle },
          drag: (u, v, snap) => [
            [
              [...p, 'electron', 'angle'],
              round(arcPosition(dragAngle(directionOf(c, shift(point, u, v)), snap), start, sweep)),
            ],
          ],
          nudge: (u, v) => [[[...p, 'electron', 'angle'], round(arcPosition(e.angle + u - v, start, sweep))]],
        })
      }
    } else {
      const x = l.step?.x ?? a.x,
        span = b.x - x
      const tag = state && labelBox(state, b, fs, fs * 1.18)
      const extra = tag ? Math.max(0, tag.dx + tag.width / 2) : 0
      rows.push({
        x: (x + b.x) / 2,
        y,
        label: tr('{0} 높이', name),
        focus,
        cursor: 'ns-resize',
        drag,
        visual: { kind: 'level', length: span, extra, hidden: l.pattern === 'hidden', value: y },
      })
    }
    if (l.energy) labels.push(offsetGrip(l.energy, a, fs, [...p, 'energy'], focus, tr('{0} 에너지 표기', name), -fs))
    if (state) {
      const h = offsetGrip(state, b, fs, [...p, 'state'], focus, tr('{0} 기호', name), fs * 1.18)
      if (!l.state) {
        const drag = h.drag
        h.drag = (u, v) => [[[...p, 'state', 'text'], state.text], ...drag(u, v)]
      }
      labels.push(h)
    }
  })
  layout.bands.forEach(({ center, at, carriers, radius }, i) => {
    const b = m.bands![i],
      p = [...base, 'bands', i],
      focus = 'bands:' + b.id,
      showFor = [focus]
    const dir = b.side === 'above' ? -1 : 1
    bands.push({
      ...center,
      label: tr('에너지띠 {0}', b.id),
      focus,
      cursor: 'ew-resize',
      visual: { kind: 'band', width: b.width, height: b.height },
      drag: (u) => [[[...p, 'x'], round(b.x + u)]],
    })
    tips.push({
      x: center.x,
      y: at + dir * b.height,
      label: tr('{0} 띠 높이', b.id),
      focus,
      showFor,
      cursor: 'ns-resize',
      visual: { kind: 'bandEdge', angle: 90, length: b.width },
      drag: (_, v) => [[[...p, 'height'], Math.max(1, round(b.height + v * dir))]],
    })
    tips.push({
      x: b.x + b.width,
      y: center.y,
      label: tr('{0} 띠 너비', b.id),
      focus,
      showFor,
      cursor: 'ew-resize',
      visual: { kind: 'bandEdge', angle: 0, length: b.height },
      drag: (u) => [[[...p, 'width'], Math.max(1, round(b.width + u))]],
    })
    carriers.forEach((at, j) =>
      tips.push({
        ...at,
        focus,
        showFor,
        label: b.id + ' ' + (dir < 0 ? tr('전자') : tr('양공')) + ' ' + (j + 1),
        cursor: 'ew-resize',
        visual: { kind: 'body', radius, tangent: 0 },
        drag: (u) => [[[...p, 'carriers', j], clamp(round(b.carriers![j] + u / b.width), 0, 1)]],
      }),
    )
    if (b.label) labels.push(offsetGrip(b.label, center, fs * 0.85, [...p, 'label'], focus, tr('{0} 띠 이름', b.id)))
  })
  layout.transitions.forEach(({ from, to, mid, length, direction, angle, photon, labelDy }, i) => {
    const t = m.transitions![i],
      p = [...base, 'transitions', i],
      focus = 'transitions:' + t.id,
      showFor = [focus]
    const name = tr('전이 {0}', t.id)
    const set = (v: number) => [[[...p, 'angle'], round(arcPosition(v, start, sweep))]] satisfies ReturnType<Drag>
    const drag: Drag = m.radial
      ? (u, v, snap) => set(dragAngle(directionOf(c, shift(mid, u, v)), snap))
      : (u) => {
          const changes: ReturnType<Drag> = []
          if (!t.fromCarrier || !t.toCarrier)
            changes.push([[...p, 'x'], clamp(round((t.x ?? m.width / 2) + u), 0, m.width)])
          for (const ref of [t.fromCarrier, t.toCarrier]) {
            if (!ref) continue
            const j = m.bands!.findIndex((b) => b.id === ref.band)
            const b = m.bands![j]
            changes.push([
              [...base, 'bands', j, 'carriers', ref.index],
              clamp(round(b.carriers![ref.index] + u / b.width), 0, 1),
            ])
          }
          return changes
        }
    stems.push({
      ...mid,
      focus,
      cursor: m.radial ? 'grab' : 'ew-resize',
      label: name + (m.radial ? tr(' 각도') : tr(' 위치')),
      visual: {
        kind: 'transition',
        angle: -direction,
        length,
        from: t.from,
        to: t.to,
        double: !!t.double,
        radial: !!m.radial,
      },
      drag,
      nudge: m.radial ? (u, v) => set(angle + u - v) : drag,
    })
    for (const end of ['from', 'to'] as const) {
      const pos = end === 'from' ? from : to,
        other = end === 'from' ? t.to : t.from
      const retarget = (id: string) => [[p, connectTransition(t, end, id)]] satisfies ReturnType<Drag>
      const options = m.levels.filter((l) => l.id !== other)
      const index = options.findIndex((l) => l.id === t[end])
      tips.push({
        ...pos,
        focus,
        showFor,
        cursor: 'grab',
        label: name + (end === 'from' ? tr(' 출발 준위') : tr(' 도착 준위')),
        visual: {
          kind: 'transitionEnd',
          tip: end === 'to' || !!t.double,
          angle: -direction + (end === 'from' ? 180 : 0),
          level: t[end],
        },
        drag: (u, v) => retarget(nearestLevel(m, shift(pos, u, v), other)!.id),
        nudge: (u, v) => retarget(options[clamp(index + v + u, 0, options.length - 1)].id),
        click: end === 'to' ? [[p, reverseTransition(t)]] : undefined,
      })
    }
    if (t.label)
      labels.push(offsetGrip(t.label, mid, fs, [...p, 'label'], focus, tr('{0} 이름', name), fs * 0.51, labelDy))
    if (t.endLabel)
      labels.push(offsetGrip(t.endLabel, to, fs, [...p, 'endLabel'], focus, tr('{0} 도착 표기', name), 0, fs))
    if (t.photon) {
      const q = t.photon,
        tail = q.incoming ? photon.tip : photon.tail,
        tip = q.incoming ? photon.tail : photon.tip
      const a = q.angle ?? 0,
        k = [...p, 'photon']
      const along = (dx: number, dy: number) => dx * Math.cos(direction * rad) - dy * Math.sin(direction * rad)
      tips.push({
        ...tip,
        focus,
        showFor,
        cursor: 'grab',
        label: tr('{0} 빛의 방향', name),
        visual: { kind: 'photon', angle: -a, incoming: !!q.incoming, length: q.length ?? fs * 1.4 },
        click: [[[...k, 'incoming'], !q.incoming]],
        drag: (u, v) => [
          [[...k, 'angle'], round(degrees(directionOf(tail, shift(tip, u, v))))],
          [[...k, 'length'], Math.max(2, round(Math.hypot(tip.x + u - tail.x, tip.y + v - tail.y)))],
        ],
        nudge: (u, v) => [[[...k, 'angle'], round(degrees(a + u - v))]],
      })
      tips.push({
        ...tail,
        focus,
        showFor,
        cursor: 'grab',
        label: tr('{0} 광자 위치', name),
        visual: { kind: 'body', radius: 3, tangent: -direction },
        drag: (u, v) => [[[...k, 'at'], clamp(round((q.at ?? 0.5) + along(u, v) / length), 0, 1)]],
      })
      if (q.label)
        labels.push(offsetGrip(q.label, photon.tip, fs, [...k, 'label'], focus, tr('{0} 광자 표기', name), fs * 0.69))
    }
  })
  m.breaks?.forEach((b, i) => {
    const p = [...base, 'breaks', i]
    bands.push({
      x: b.x + b.width / 2,
      y: b.y,
      focus: 'breaks:' + i,
      label: tr('생략선 {0}', (i + 1)),
      cursor: 'move',
      visual: { kind: 'energyBreak', length: b.width },
      drag: (u, v) => [
        [[...p, 'x'], round(b.x + u)],
        [[...p, 'y'], round(b.y + v)],
      ],
    })
  })
  return [...rows, ...bands, ...stems, ...labels, ...tips]
}
