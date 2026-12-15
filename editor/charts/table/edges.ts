import { tearLayout } from '../../../src/charts/table/tear'
import { cellGrid } from '../../../src/charts/table-compose'
import type { TableMark } from '../../../src/charts/table-types'

export function captionHeight(table: TableMark) {
  if (!table.caption) return 0
  const size = table.caption.fontSize ?? table.fontSize ?? 18
  return size * 1.12 + (table.caption.gap ?? size * 0.3)
}

// A track boundary can disappear and reappear along its length in an
// examination table with grouped headers. Both ink and hit targets use
// only the runs on which two *different* cells actually meet.
export function tableEdges(mark: TableMark) {
  const grid = mark.rows?.length && !mark.from ? cellGrid(mark) : undefined
  const mask = mark.tear && grid ? tearLayout(mark.tear, grid.xs, grid.ys) : undefined
  function runs(col: boolean, i: number) {
    if (!grid) return
    const { xs, ys, map } = grid
    const positions = col ? ys : xs
    const out: [number, number][] = []
    for (let j = 0; j < positions.length - 1; j++) {
      const before = col ? map[j][i] : map[i][j]
      const after = col ? map[j][i + 1] : map[i + 1]?.[j]
      if (before === after) continue
      if (
        mask &&
        mask.covered(before.row, before.col, before.colSpan) &&
        (!after || mask.covered(after.row, after.col, after.colSpan))
      )
        continue
      const previous = out.at(-1)
      if (previous?.[1] === positions[j]) previous[1] = positions[j + 1]
      else out.push([positions[j], positions[j + 1]])
    }
    return out
  }
  return { grid, runs }
}
