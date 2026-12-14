import type { GridMapMark as Grid } from '../../../src/maps/grid/types'
import { gridLayout } from '../../../src/maps/grid/layout'
import { cellKey, gridPart, type Cell } from '../../../src/maps/grid/edit'
import { markPath, node, type Document, type Path } from '../../model'
import type { TextHit } from '../../print/InlineText'
import { textOfLayer } from '../../print/InlineText'
import type { LabelMap } from '../../print/text-bindings'

export function gridTextPath(path: Path) {
  return path.at(-5) === 'panels' && path.at(-3) === 'values'
    ? { i: Number(path.at(-4)), r: Number(path.at(-2)), c: Number(path.at(-1)) }
    : undefined
}
export function nextCell(m: Grid, p: Cell, back: boolean) {
  const n = m.columns * m.rows
  const index = (p.r * m.columns + p.c + (back ? -1 : 1) + n) % n
  return { i: p.i, r: Math.floor(index / m.columns), c: index % m.columns }
}
/** Empty cells deliberately have no SVG text. Start the same inline editor at their printed centres. */
export function gridCellText(
  svg: SVGSVGElement,
  doc: Document,
  labels: LabelMap | undefined,
  id: string,
  cell: Cell,
  z: number,
): TextHit | undefined {
  const m = node(doc, id) as Grid
  if (m?.type !== 'gridMap' || !gridPart(m, cellKey(cell))) return
  const { i, r, c } = cell
  const path = [...markPath(id), 'panels', i, 'values', r, c]
  const printed = textOfLayer(svg, labels, id, undefined, JSON.stringify(path))
  if (printed) return printed
  const target = svg.querySelector<SVGGElement>('[data-layer="' + id + '"]')
  const matrix = target?.getScreenCTM()
  if (!target || !matrix || target.closest('[data-locked]')) return
  const rect = svg.getBoundingClientRect(),
    g = gridLayout(m),
    p = g.cell(c, r),
    fs = Math.max(12, g.fs * z)
  return {
    key: -1 - (i * m.rows + r) * m.columns - c,
    source: svg,
    target,
    binding: { id, path, value: String(m.panels[i].values?.[r]?.[c] ?? '') },
    cell: {
      x: matrix.e - rect.left + (m.x + g.panels[i].x + p.x) * z,
      y: matrix.f - rect.top + (m.y + p.y) * z,
      fs,
      ratio: 0.5,
      lineHeight: fs * 1.2,
      width: g.w * 0.83 * z,
    },
  }
}
