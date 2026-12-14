import type { Handle } from '../canvas/gizmo'
import { round, type Path } from '../model'

export function seriesLegendHandle(
  k: { x: number; y: number; width: number; height: number },
  base: Path,
  label: string,
): Handle {
  return {
    x: k.x + k.width / 2,
    y: k.y + k.height / 2,
    focus: 'legend',
    label,
    cursor: 'move',
    visual: { kind: 'columnLegend', width: k.width, height: k.height },
    drag: (dx, dy) => [
      [[...base, 'legend', 'x'], round(k.x + dx)],
      [[...base, 'legend', 'y'], round(k.y + dy)],
    ],
  }
}
