import { t } from '../../../src/i18n/index'
import { selectionRect, type CellGrid, type GridCell } from '../../../src/charts/table-compose'
import { address, columnName, readAddress } from '../../../src/workspace/cell-address'
import type { TableAxis } from '../../../src/charts/table/sizing'

export type BlockMode = 'cursor' | 'block' | 'extend' | 'all'
export type Selection = {
  anchor: string
  focus: string
  ids: string[]
  tracks?: { axis: TableAxis; indices: number[]; start: number }
}
export const modes = { cursor: t('셀 선택'), block: t('셀 블록'), extend: t('블록 확장'), all: t('표 전체') }
export const isFraction = (c: GridCell) => typeof c.cell === 'object' && 'fraction' in c.cell
export const paired = (c: GridCell) => typeof c.cell === 'object' && ('fraction' in c.cell || 'diagonal' in c.cell)

export function selectionAddress(cells: GridCell[]) {
  if (!cells.length) return ''
  const { row, col, rowSpan, colSpan, full } = selectionRect(cells)
  if (!full) return t('{0}셀', cells.length)
  const first = address(row, col)
  return rowSpan === 1 && colSpan === 1 ? first : first + ':' + address(row + rowSpan - 1, col + colSpan - 1)
}
export function trackLabel(axis: TableAxis, indices: number[]) {
  const label = (i: number) => (axis === 'row' ? String(i + 1) : columnName(i))
  const a = indices[0],
    b = indices.at(-1)!
  if (indices.length > 1 && b - a !== indices.length - 1)
    return t(axis === 'row' ? '{0}개 행' : '{0}개 열', indices.length)
  const part = indices.length === 1 ? label(a) : label(a) + '–' + label(b)
  return t(axis === 'row' ? '{0}행' : '{0}열', part)
}

export function linesOf(grid: CellGrid, axis: TableAxis, indices: number[]) {
  const picks = new Set<GridCell>()
  for (const index of indices) {
    if (axis === 'row')
      for (const q of grid.map[index] ?? []) {
        if (q) picks.add(q)
      }
    else for (const row of grid.map) if (row[index]) picks.add(row[index])
  }
  return grid.cells.filter((c) => picks.has(c))
}

export function navigate(g: CellGrid, c: GridCell, key: string, edge = false) {
  const { row, col, rowSpan, colSpan } = c
  const right = g.columns.length - 1,
    bottom = g.rows.length - 1
  if (g.pairs && (key === 'ArrowUp' || key === 'PageUp')) {
    const top = g.map.findIndex((r) => !!r[col])
    return g.view(edge || key === 'PageUp' ? top : Math.max(top, row - 1), col)
  }
  switch (key) {
    case 'ArrowUp':
      return g.view(edge ? 0 : row - 1, col)
    case 'ArrowDown':
      return g.view(edge ? bottom : row + rowSpan, col)
    case 'ArrowLeft':
      return g.view(row, edge ? 0 : col - 1)
    case 'ArrowRight':
      return g.view(row, edge ? right : col + colSpan)
    case 'PageUp':
      return g.view(0, col)
    case 'PageDown':
      return g.view(bottom, col)
    case 'End':
      return g.view(edge ? bottom : row, right)
    case 'Home':
      return g.view(edge ? 0 : row, 0)
    default:
      return c
  }
}

export function parseAddress(g: CellGrid, text: string) {
  const parts = text
    .toUpperCase()
    .trim()
    .split(/\s*:\s*/)
  if (parts.length > 2) return
  function cell(part: string) {
    const p = readAddress(part)
    if (p) return g.map[p.row]?.[p.col]
  }
  const a = cell(parts[0]),
    b = cell(parts.at(-1)!)
  if (a && b) return { a, b, cells: g.range(a, b) }
}
