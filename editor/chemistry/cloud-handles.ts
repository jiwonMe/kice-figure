import { t as tr } from '../../src/i18n/index'
import type { PointCloudMark } from '../../src/chemistry/cloud-types'
import { cloudLayout } from '../../src/chemistry/cloud-geometry'
import { directionOf } from '../../src/graphics/diagram-vector'
import { signedTurn } from '../../src/charts/radial-geometry'
import { dragAngle } from '../canvas/gizmo-alignment'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'

export function cloudHandles(m: PointCloudMark, base: Path) {
  const { fs, layers, axes, caption } = cloudLayout(m)
  const bodies: Handle[] = [],
    controls: Handle[] = [],
    notes: Handle[] = [],
    tips: Handle[] = []
  for (const [i, g] of layers.entries()) {
    const { q, at, angle, project, count } = g,
      { x, y, rx, ry } = q
    const focus = 'layer:' + i,
      title = tr('분포 {0}', (i + 1)),
      p = [...base, 'layers', i]
    const showFor = layers.length === 1 ? ['', 'diagram', focus] : [focus]
    const move: Drag = (dx, dy) => [
      [[...p, 'x'], round(x + dx)],
      [[...p, 'y'], round(y + dy)],
    ]
    bodies.push({
      x,
      y,
      focus,
      cursor: 'move',
      label: title,
      visual: { kind: 'cloudLayer', rx, ry, angle, count, pair: q.profile === 'pair' && !q.samples },
      drag: move,
    })
    if (q.label) notes.push(offsetGrip(q.label, g.label, fs, [...p, 'label'], focus, tr('{0} 표기', title), 0, fs * 0.8))
    for (const horizontal of [true, false]) {
      const value = horizontal ? rx : ry
      // Spread controls use the diagonals and avoid the three coordinate arrows.
      const a = horizontal ? at(-1, 0) : at(0, 1)
      const set = (d: number, shift?: boolean): ReturnType<Drag> => {
        const v = Math.max(0.1, value + d)
        const out: ReturnType<Drag> = [[[...p, horizontal ? 'rx' : 'ry'], round(v)]]
        if (shift)
          out.push([[...p, horizontal ? 'ry' : 'rx'], Math.max(0.1, round(((horizontal ? ry : rx) * v) / value))])
        return out
      }
      controls.push({
        ...a,
        label: title + (horizontal ? tr(' 가로 반경') : tr(' 세로 반경')),
        focus,
        showFor,
        cursor: 'grab',
        visual: { kind: 'cloudRadius', angle: (horizontal ? 180 : 90) - angle, length: value, value },
        drag: (dx, dy, lock) => {
          const v = project(dx, dy)
          return set(horizontal ? -v.x : v.y, lock)
        },
        nudge: (dx, dy) => set(horizontal ? -dx : dy),
      })
    }
    const t = at(Math.SQRT1_2, -Math.SQRT1_2),
      initial = directionOf(q, t)
    const turn =
      (u: number, v: number): Drag =>
      (dx, dy, lock) => {
        const a = { x: t.x + u, y: t.y + v }
        const next = angle + signedTurn(directionOf(q, a), directionOf(q, { x: a.x + dx, y: a.y + dy }))
        return [[[...p, 'angle'], round(dragAngle(signedTurn(0, next), lock))]]
      }
    controls.push({
      ...t,
      focus,
      showFor,
      cursor: 'grab',
      label: tr('{0} 회전', title),
      visual: { kind: 'rotate', angle: -initial, value: angle },
      grab: turn,
      drag: turn(0, 0),
      nudge: (dx, dy) => [[[...p, 'angle'], round(angle + dx - dy)]],
    })
    if (!q.samples && q.profile !== 'uniform') {
      const v = q.spread ?? 0.255,
        c = 1 / Math.SQRT2,
        a = at(c * v, c * v)
      const set = (d: number): ReturnType<Drag> => [
        [[...p, 'spread'], Math.max(0.005, Math.min(1, +(v + d).toFixed(4)))],
      ]
      controls.push({
        ...a,
        focus,
        showFor,
        label: tr('{0} 퍼짐', title),
        cursor: 'grab',
        visual: { kind: 'cloudSpread', x: x - a.x, y: y - a.y, rx: rx * v, ry: ry * v, angle, value: v },
        drag: (dx, dy) => {
          const t = project(dx, dy)
          return set((t.x / rx + t.y / ry) * c)
        },
        nudge: (dx, dy) => set((dx - dy) * 0.01),
      })
    }
  }
  for (const { q, i, b, normal } of axes) {
    const focus = 'axis:' + i,
      p = [...base, 'axes', i],
      title = tr('좌표축 {0}', (i + 1))
    tips.push({
      ...b,
      label: tr('{0} 끝점', title),
      focus,
      cursor: 'grab',
      visual: { kind: 'cloudAxis', angle: q.angle, length: q.length, back: q.back ?? 0 },
      drag: (dx, dy, shift) => {
        const v = { x: b.x + dx, y: b.y + dy }
        return [
          [[...p, 'angle'], round(dragAngle(directionOf({ x: 0, y: 0 }, v), shift))],
          [[...p, 'length'], Math.max(0.5, round(Math.hypot(v.x, v.y)))],
        ]
      },
    })
    if (q.label)
      notes.push(offsetGrip(q.label, b, fs, [...p, 'label'], focus, tr('{0} 표기', title), normal.x, normal.y))
  }
  if (m.caption)
    notes.push({
      ...offsetGrip(m.caption, caption, fs, [...base, 'caption'], 'caption', tr('점 분포 제목'), 0, fs * 0.89),
      showFor: undefined,
    })
  return [...bodies, ...controls, ...tips, ...notes]
}
