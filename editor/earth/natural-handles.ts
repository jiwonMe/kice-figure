import { t } from '../../src/i18n/index'
import type { NaturalSymbolsMark } from '../../src/earth/natural-types'
import { naturalLayout, naturalNames } from '../../src/earth/natural-geometry'
import { limitNatural } from '../../src/earth/natural-edit'
import { degrees, rad } from '../../src/earth/orbit-geometry'
import { directionOf } from '../../src/graphics/diagram-vector'
import { round, type Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'
import { dragAngle } from '../canvas/gizmo-alignment'
import { offsetGrip } from '../properties/label-handles'

const clamp = (a: number, l = 0, h = 1) => Math.max(l, Math.min(h, a))
const cursor = (angle: number) =>
  ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][((Math.round(angle / 45) % 4) + 4) % 4]
export function naturalHandles(m: NaturalSymbolsMark, base: Path) {
  const { items, fs } = naturalLayout(m)
  const bodies: Handle[] = [],
    controls: Handle[] = [],
    labels: Handle[] = []
  for (const { q, i, copies, first, last } of items) {
    const { at, project, width, height, angle, tree, crown, variation } = first
    const focus = 'items:' + i,
      showFor = [focus],
      p = [...base, 'items', i],
      name = t(naturalNames[q.kind]) + ' ' + (i + 1)
    const drag: Drag = (dx, dy, shift) =>
      items.flatMap(({ q: r, i: j }): ReturnType<Drag> => {
        if (i !== j && (shift || !q.group || r.group !== q.group)) return []
        return [
          [[...base, 'items', j, 'x'], round(r.x + dx)],
          [[...base, 'items', j, 'y'], round(r.y + dy)],
        ]
      })
    bodies.push({
      x: q.x,
      y: q.y,
      label: name,
      focus,
      cursor: 'move',
      drag,
      visual: {
        kind: 'naturalItem',
        x: q.x,
        y: q.y,
        d: copies.map((s) => s.path).join(''),
        copies: copies.length,
      },
    })
    if (q.label)
      labels.push(
        offsetGrip(q.label, first, fs, [...p, 'label'], focus, t('{0} 표기', name), 0, height * 0.5 + fs * 0.75),
      )
    for (const vertical of [false, true]) {
      const a = -angle - (vertical ? 90 : 0),
        size = vertical ? height : width,
        other = vertical ? width : height
      controls.push({
        ...at(vertical ? 0 : 1, vertical ? -1 : 0),
        focus,
        showFor,
        cursor: cursor(a),
        label: name + (vertical ? t(' 높이') : t(' 폭')),
        visual: { kind: 'naturalAxis', angle: a, size, other, vertical },
        drag: (dx, dy, shift) => {
          const r = project(dx, dy),
            v = Math.max(0.1, round(size + (vertical ? -r.y * (tree ? 1 : 2) : r.x * 2)))
          const h = vertical ? v : shift ? (height * v) / width : height
          const changes: ReturnType<Drag> = [[[...p, vertical ? 'height' : 'width'], v]]
          if (shift)
            changes.push([[...p, vertical ? 'width' : 'height'], Math.max(0.1, round((other * v) / size))])
          if (tree && h !== height) {
            // Hold the foot of the trunk in place even after rotation.
            const delta = (height - Math.max(0.1, round(h))) / 2
            changes.push(
              [[...p, 'x'], round(q.x + delta * Math.sin(angle * rad))],
              [[...p, 'y'], round(q.y + delta * Math.cos(angle * rad))],
            )
          }
          return changes
        },
      })
    }
    const corner = at(1, -1)
    const rotate =
      (u: number, v: number): Drag =>
      (dx, dy, shift) => {
        const a = { x: corner.x + u, y: corner.y + v }
        return [
          [
            [...p, 'angle'],
            round(
              degrees(dragAngle(angle + directionOf(q, { x: a.x + dx, y: a.y + dy }) - directionOf(q, a), shift)),
            ),
          ],
        ]
      }
    controls.push({
      ...corner,
      focus,
      showFor,
      label: t('{0} 회전', name),
      cursor: 'grab',
      visual: { kind: 'rotate', angle: -angle - 45, value: angle },
      drag: rotate(0, 0),
      grab: rotate,
      nudge: (dx, dy) => [[[...p, 'angle'], degrees(angle + dx - dy)]],
    })
    if (tree) {
      controls.push({
        ...at(-1, -1 + 2 * crown),
        focus,
        showFor,
        cursor: cursor(90 - angle),
        label: t('{0} 잎 높이', name),
        visual: { kind: 'treeCrown', width, angle: -angle, value: crown },
        drag: (dx, dy) => [[[...p, 'crown'], +clamp(crown + project(dx, dy).y / height, 0.08, 1).toFixed(4)]],
      })
    } else {
      controls.push({
        ...at(-1, 0),
        focus,
        showFor,
        label: t('{0} 굴곡', name),
        cursor: cursor(-angle),
        visual: { kind: 'grainDetail', angle: -angle, value: variation },
        drag: (dx, dy) => [
          [[...p, 'variation'], +clamp(variation - project(dx, dy).x / Math.max(30, width)).toFixed(3)],
        ],
      })
    }
    if (first.rock && q.outline) {
      const key = 'outline:' + i,
        vertices = q.outline
      vertices.forEach(([u, v], index) => {
        controls.push({
          ...at(u, v),
          focus: key,
          showFor: [key],
          cursor: 'move',
          label: t('{0} 윤곽점 {1}', name, (index + 1)),
          visual: { kind: 'naturalKnot', index, length: vertices.length },
          drag: (dx, dy, shift) => {
            const relative = project(dx, dy)
            const x = shift && Math.abs(relative.x) < Math.abs(relative.y) ? 0 : relative.x
            const y = shift && Math.abs(relative.y) <= Math.abs(relative.x) ? 0 : relative.y
            return [
              [
                [...p, 'outline', index],
                [+(u + (x * 2) / width).toFixed(5), +(v + (y * 2) / height).toFixed(5)],
              ],
            ]
          },
        })
      })
    }
    if (!q.repeat) continue
    const { dx, dy, count } = q.repeat
    const length = Math.hypot(dx, dy),
      az = length ? Math.atan2(dy, dx) : 0
    const ux = Math.cos(az),
      uy = Math.sin(az)
    const offset =
      (Math.abs(width * Math.cos(az + angle * rad)) + Math.abs(height * Math.sin(az + angle * rad))) * 0.5
    const step = (x: number, y: number) =>
      clamp(count + Math.round((x * ux + y * uy) / (length || width)), 1, limitNatural(m, i))
    controls.push({
      x: q.x + dx,
      y: q.y + dy,
      focus,
      showFor,
      label: t('{0} 배열 간격', name),
      cursor: 'move',
      visual: { kind: 'naturalSpread', dx, dy, count },
      drag: (x, y, shift) => {
        const ax = dx + x,
          ay = dy + y
        return [
          [
            [...p, 'repeat'],
            {
              count,
              dx: round(shift && Math.abs(ax) < Math.abs(ay) ? 0 : ax),
              dy: round(shift && Math.abs(ax) >= Math.abs(ay) ? 0 : ay),
            },
          ],
        ]
      },
    })
    controls.push({
      x: last.x + offset * ux,
      y: last.y + offset * uy,
      focus,
      showFor,
      label: t('{0} 반복 개수', name),
      cursor: cursor(az / rad),
      visual: { kind: 'naturalCount', angle: az / rad, offset, count },
      drag: (x, y) => [[[...p, 'repeat', 'count'], step(x, y)]],
      nudge: (x, y) => [
        [[...p, 'repeat', 'count'], clamp(count + Math.sign(x * ux + y * uy), 1, limitNatural(m, i))],
      ],
    })
  }
  return [...bodies, ...labels, ...controls]
}
