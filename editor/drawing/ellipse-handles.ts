import { t } from '../../src/i18n/index'
import { dragAngle } from '../canvas/gizmo-alignment'
import type { Orbit } from '../../src/earth/orbit-types'
import { degrees, orbitCenter, orbitPoint, rad } from '../../src/earth/orbit-geometry'
import type { DiagramPoint } from '../../src/graphics/diagram-types'
import { round, type Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'

export const screenAngle = (a: DiagramPoint, b: DiagramPoint) => Math.atan2(b.y - a.y, b.x - a.x) / rad

/** Use the printed ellipse for the handles, even when the document stores grid units. */
export function ellipseHandles(
  o: Orbit,
  p: Path,
  focus: string,
  showFor: string[],
  options: {
    unit?: number
    keys?: [string, string]
    minimum?: number
    rotationLabel: string
  },
): Handle[] {
  const c = orbitCenter(o),
    a = o.rx,
    b = o.ry ?? a,
    rotation = o.rotation ?? 0
  const { unit = 1, keys = ['rx', 'ry'], minimum = 1, rotationLabel } = options
  const result: Handle[] = []
  for (const axis of ['x', 'y'] as const) {
    const theta = axis === 'x' ? 0 : 90,
      angle = -rotation - theta,
      length = axis === 'x' ? a : b
    const value = (d: number) => Math.max(0.001, round(Math.max(minimum, length + d) / unit))
    const path = [...p, keys[axis === 'x' ? 0 : 1]]
    const drag: Drag = (u, v) => [[path, value(u * Math.cos(angle * rad) + v * Math.sin(angle * rad))]]
    result.push({
      ...orbitPoint(o, theta),
      focus,
      showFor,
      label: o.id + (axis === 'x' ? t(' 가로 반지름') : t(' 세로 반지름')),
      visual: { kind: 'semiaxis', axis, length, angle },
      cursor: Math.abs(Math.cos(angle * rad)) > 0.7 ? 'ew-resize' : 'ns-resize',
      drag,
      nudge: (u, v) => [[path, value(u - v)]],
    })
  }
  const a0 = orbitPoint(o, 135),
    angle = screenAngle(c, a0)
  result.push({
    ...a0,
    focus,
    showFor,
    label: rotationLabel,
    visual: { kind: 'rotate', angle, value: rotation },
    cursor: 'grab',
    drag: (u, v, shift) => [
      [
        [...p, 'rotation'],
        round(degrees(dragAngle(rotation + angle - screenAngle(c, { x: a0.x + u, y: a0.y + v }), shift))),
      ],
    ],
    nudge: (u, v) => [[[...p, 'rotation'], round(degrees(rotation + u - v))]],
  })
  return result
}
