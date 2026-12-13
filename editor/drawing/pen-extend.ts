import type { Pin, PenStart } from './DrawingPins'
import { extendStroke } from '../../src/drawing/path-edit'
import { node, round, type Document } from '../model'
import type { ContourDrawingMark } from '../../src/drawing/contour-types'
import type { CurveKnot } from '../../src/graphics/cubic'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'

/** Compute endpoints in stage coordinates after all group translations.
 * The preview touches no document data until the pen is committed. */
export function extension(pins: Pin[], request: PenStart, doc: Document) {
  const { layer, shape, start } = request
  const match = pins.filter((p) => p.layer === layer && p.end?.shape === shape)
  const a = match.find((p) => p.end?.start === start)
  const b = match.find((p) => p.end?.start !== start)
  const mark = node(doc, layer) as ContourDrawingMark
  if (!a?.local || !b || mark?.type !== 'contourDrawing') return
  const stroke = mark.shapes[shape],
    matrix = a.local
  if (!stroke || stroke.closed) return
  const local = (p: Point, w = 1) => {
    const q = new DOMPoint(p.x, p.y, 0, w).matrixTransform(matrix)
    return { x: round(q.x), y: round(q.y) }
  }
  function change(points: CurveKnot[], closed: boolean) {
    const knots = points.map((k) => ({
      ...k,
      ...local(k),
      ...(k.in && { in: local(k.in, 0) }),
      ...(k.out && { out: local(k.out, 0) }),
    }))
    const next = extendStroke(stroke, start, knots, closed)
    return { ...mark, shapes: mark.shapes.map((s, i) => (i === shape ? next : s)) }
  }
  return {
    doc,
    layer,
    stroke,
    focus: 'shapes:' + stroke.id,
    from: { x: a.x, y: a.y },
    to: { x: b.x, y: b.y },
    change,
  }
}
export type PenExtension = NonNullable<ReturnType<typeof extension>>
