import { parentsOf } from '../../src/math/dependencies'
import { centerOf } from '../../src/math/manipulate'
import { pointKinds, type Declaration, type Source } from '../../src/math/source'
import type { MathInspection } from '../../src/math/types'

export function canEditLabel(q?: Declaration) {
  return !!q && (pointKinds.has(q.kind) || ['Text', 'AngleAnnotation', 'Segment', 'Vector'].includes(q.kind))
}

/** Place a new inline label over the same geometry the user just selected.
 * Both rendered labels and inspected points are in drawing coordinates. */
export function labelPosition(src: Source, ins: MathInspection, row: Declaration) {
  const box = ins.labels[row.id]
  if (box) return centerOf(box)
  if (ins.points[row.id]) return ins.points[row.id]
  const [a, b] = parentsOf(src, row).map((id) => ins.points[id])
  if (row.kind === 'AngleAnnotation') return b
  if (a && b && (row.kind === 'Segment' || row.kind === 'Vector'))
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}
