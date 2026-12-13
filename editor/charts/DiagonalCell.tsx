import type { TableDiagonal } from '../../src/charts/table-types'
import { diagonalOf, diagonalLayout } from '../../src/charts/table-diagonal'
import type { GridCell } from '../../src/charts/table-compose'

export function DiagonalGlyph({ up }: { up?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      stroke="currentColor"
      strokeWidth="1.15"
      fill="none"
    >
      <rect x="1" y="2" width="14" height="12" rx="1" />
      <path d={up ? 'M1 14L15 2M4 5h3m2 6h3' : 'M1 2L15 14M9 5h3M4 11h3'} />
    </svg>
  )
}
export function DiagonalTargets({ value }: { value: TableDiagonal }) {
  const direction = value.direction ?? 'down'
  return (
    <>
      <span
        aria-hidden="true"
        data-half="top"
        data-slope={direction}
        title="윗칸 더블클릭 · Tab으로 아랫칸 편집"
      />
      <span
        aria-hidden="true"
        data-half="bottom"
        data-slope={direction}
        title="아랫칸 더블클릭 · Shift+Tab으로 윗칸 편집"
      />
    </>
  )
}
export function diagonalEditor(cell: GridCell, half: 0 | 1, origin: { x: number; y: number }, z: number) {
  const d = diagonalOf(cell.cell)
  if (!d) return
  const { labels, size, lineHeight } = diagonalLayout({ ...cell.style, w: cell.w, h: cell.h }, d)
  const label = labels[half]
  const fs = Math.max(12, size * z)
  return {
    x: (origin.x + cell.x + label.x) * z,
    y: (origin.y + cell.y + label.center) * z,
    ratio: label.align === 'right' ? 1 : 0,
    fs,
    lineHeight: Math.max(fs, lineHeight * z),
    width: label.width * z,
  }
}
