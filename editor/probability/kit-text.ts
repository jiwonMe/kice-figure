import { markPath, node, type Document } from '../model'
import type { TextHit } from '../print/InlineText'
import { textOfLayer } from '../print/InlineText'
import type { LabelMap } from '../print/text-bindings'
import type { Kit } from '../../src/probability/types'
import { kitLayout } from '../../src/probability/layout'
import { chairGeometry } from '../../src/probability/chair-geometry'
import { insideHull } from '../../src/graphics/hull'
import { itemIndex } from '../../src/probability/edit'
import type { Handle } from '../canvas/gizmo'

export function kitCellText(
  svg: SVGSVGElement,
  doc: Document,
  labels: LabelMap | undefined,
  id: string,
  index: number,
  z: number,
): TextHit | undefined {
  const m = node(doc, id) as Kit
  if (m?.type !== 'probabilityKit' || m.kind === 'die' || !m.items[index]) return
  const path = [...markPath(id), 'items', index, 'text']
  const printed = textOfLayer(svg, labels, id, undefined, JSON.stringify(path))
  if (printed) return printed
  const target = svg.querySelector<SVGGElement>('[data-layer="' + id + '"]')
  const matrix = target?.getScreenCTM()
  if (!target || !matrix || target.closest('[data-locked]')) return
  const rect = svg.getBoundingClientRect(),
    l = kitLayout(m),
    c = l.cells[index]
  const anchor = m.kind === 'chair' ? chairGeometry(m, l, c).label : c
  const fs = Math.max(12, Math.min(c.width * 0.7, c.item.fontSize ?? l.fs) * z)
  return {
    key: -index - 1,
    source: svg,
    target,
    binding: { path, id, value: c.item.text ?? '' },
    cell: {
      x: matrix.e - rect.left + (m.x + anchor.x) * z,
      y: matrix.f - rect.top + (m.y + anchor.y) * z,
      fs,
      ratio: 0.5,
      width: c.width * 0.82 * z,
      lineHeight: fs * 1.2,
    },
  }
}
export function kitAt(
  svg: SVGSVGElement,
  doc: Document,
  labels: LabelMap | undefined,
  id: string,
  z: number,
  key: string | null,
  handles: Handle[],
  x: number,
  y: number,
) {
  if (!id || node(doc, id)?.type !== 'probabilityKit') return
  const box = svg.getBoundingClientRect()
  const h =
    key === null
      ? handles.findLast((g) => {
          const q = g.visual
          if (q?.kind !== 'kitGrip' || q.part !== 'cell') return false
          const dx = (x - box.left) / z - g.x,
            dy = (y - box.top) / z - g.y
          if (q.outline) return insideHull(q.outline, { x: dx, y: dy })
          const a = ((q.angle ?? 0) * Math.PI) / 180,
            co = Math.cos(a),
            si = Math.sin(a)
          return q.round
            ? Math.hypot(dx, dy) < (q.width ?? 0) / 2
            : Math.abs(dx * co + dy * si) < (q.width ?? 0) / 2 && Math.abs(dy * co - dx * si) < (q.height ?? 0) / 2
        })
      : handles[+key]
  if (h?.visual?.kind !== 'kitGrip' || h.visual.part !== 'cell') return
  return kitCellText(svg, doc, labels, id, itemIndex(h.focus), z)
}
