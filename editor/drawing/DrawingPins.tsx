import { t } from '../../src/i18n/index'
import { drawingAnchors, type DrawingAnchor } from '../../src/workspace/drawing-anchors'
import type { DiagramPoint } from '../../src/graphics/diagram-types'
import type { FigureMark } from '../../src/types'
import { node, type Document, type Tool } from '../model'
import { Badge } from '../canvas/GripPrimitives'

export type PenStart = { layer: string; shape: number; start: boolean }
export type Pin = DrawingAnchor & { layer: string; end?: PenStart; local?: DOMMatrix }
export type PinPair = { from: Pin; to: Pin }
const tools: Tool[] = [
  'rule',
  'arrow',
  'doubleArrow',
  'curveArrow',
  'spring',
  'waveLine',
  'dashedLine',
  'dimension',
  'lengthArc',
  'angle',
  'leader',
  'pen',
  'circle',
  'rect',
  'slope',
  'motionArc',
  'roundArc',
  'strataBox',
  'swing',
  'ellipse',
  'triangle',
  'polygon',
  'star',
]
export function collectPins(svg: SVGSVGElement, doc: Document, tool: Tool) {
  const pins: Pin[] = []
  if (!tools.includes(tool)) return pins
  const root = svg.getScreenCTM()?.inverse()
  if (!root) return pins
  const seen = new Set<string>()
  for (const el of svg.querySelectorAll<SVGGElement>('[data-layer]')) {
    const layer = el.getAttribute('data-layer')!
    if (seen.has(layer) || el.closest('[display="none"]') || !el.getClientRects().length) continue
    seen.add(layer)
    const m = node(doc, layer)
    if (!m) continue
    const points = drawingAnchors(m as FigureMark)
    const c = points.length && el.getScreenCTM()
    if (!c) continue
    const matrix = root.multiply(c)
    const x = typeof m.x === 'number' ? m.x : 0,
      y = typeof m.y === 'number' ? m.y : 0
    for (const p of points) {
      const pt = new DOMPoint(x + p.x, y + p.y).matrixTransform(matrix)
      const key = tool === 'pen' && !el.closest('[data-locked]') && p.key?.match(/^path:(\d+):(first|last)$/)
      const end = key ? { layer, shape: Number(key[1]), start: key[2] === 'first' } : undefined
      pins.push({ ...p, x: pt.x, y: pt.y, layer, ...(end && { end, local: matrix.translate(x, y).inverse() }) })
    }
  }
  return pins
}
export function closestPin(pins: Pin[], q: DiagramPoint, z: number) {
  let best: Pin | undefined,
    distance = 8 / z
  for (const p of pins) {
    const d = Math.hypot(p.x - q.x, p.y - q.y)
    if (d < distance) {
      best = p
      distance = d
    }
  }
  return best
}
export function PinHint({
  pin: p,
  z,
  active = false,
  link = false,
}: {
  pin?: Pin
  z: number
  active?: boolean
  link?: boolean
}) {
  if (!p) return null
  const x = p.x * z,
    y = p.y * z
  return (
    <g pointerEvents="none" className="drawing-pin">
      <g transform={'translate(' + x + ' ' + y + ')'} fill="none" stroke="#0d99ff" strokeWidth={1.6}>
        <circle r={7} fill="#fff" fillOpacity={0.9} />
        <path d="M-4,0H4 M0,-4V4" />
      </g>
      {!active && <Badge x={x} y={y - 26} text={p.name + (link ? t(' · 함께 이동') : '')} kind="readout" />}
    </g>
  )
}
