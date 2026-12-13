import type { DiagramPoint } from '../../src/graphics/diagram-types'
import { labelBox, type OffsetLabel } from '../../src/graphics/diagram-label'
import { round, type Path } from '../model'
import type { Handle } from '../canvas/gizmo'

export function offsetGrip(
  text: OffsetLabel,
  at: DiagramPoint,
  size: number,
  path: Path,
  focus: string,
  label: string,
  dx = 0,
  dy = 0,
): Handle {
  const b = labelBox(text, at, size, dx, dy)
  return {
    x: b.x,
    y: b.y,
    label,
    focus,
    showFor: [focus],
    cursor: 'move',
    visual: {
      kind: 'annotation',
      width: b.width,
      height: b.height,
      circle: text.circle,
      anchor: { x: -b.dx, y: -b.dy },
    },
    drag: (u, v) => [
      [[...path, 'dx'], round(b.dx + u)],
      [[...path, 'dy'], round(b.dy + v)],
    ],
  }
}
