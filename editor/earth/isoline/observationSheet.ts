import { t } from '../../../src/i18n/index'
import { address, columnName, type Sheet } from '../../../src/workspace/sheet'
import type { ObservationGrid } from '../../../src/earth/isoline/types'
import { observationNumber, readGrid } from '../../../src/earth/isoline/grid'

export const samples: Record<string, ObservationGrid> = {
  기온: {
    step: 2,
    smooth: true,
    unit: '',
    values: [
      [8, 7, 7, 7, 8, 9, 9, 10, 11],
      [10, 9, 9, 8, 8, 10, 10, 11, 12],
      [11, 11, 10, 9, 8, 9, 11, 12, 13],
      [13, 13, 12, 11, 10, 10, 11, 13, 14],
      [14, 15, 14, 13, 12, 12, 13, 14, 15],
      [15, 16, 16, 15, 14, 14, 14, 15, 16],
      [17, 18, 18, 17, 16, 16, 16, 17, 18],
    ],
  },
  산지: {
    step: 100,
    majorEvery: 5,
    smooth: true,
    values: [
      [260, 280, 320, 340, 300, 220, 170, 240, 310],
      [300, 380, 470, 450, 380, 310, 260, 380, 430],
      [390, 540, 670, 520, 440, 360, 340, 410, 540],
      [410, 570, 790, 680, 530, 410, 390, 350, 320],
      [330, 440, 560, 610, 470, 310, 280, 210, 190],
      [260, 320, 400, 520, 360, 230, 190, 160, 130],
      [170, 210, 260, 340, 220, 140, 120, 100, 80],
    ],
  },
  함몰지: {
    step: 20,
    majorEvery: 5,
    smooth: true,
    hollows: true,
    values: [
      [168, 182, 199, 202, 196, 182, 174, 164, 152],
      [191, 214, 241, 252, 250, 246, 230, 210, 193],
      [198, 223, 248, 233, 208, 204, 233, 238, 220],
      [198, 231, 256, 221, 187, 173, 216, 249, 224],
      [186, 226, 250, 232, 208, 210, 237, 242, 211],
      [168, 192, 216, 249, 258, 252, 236, 212, 186],
      [146, 171, 183, 202, 218, 214, 199, 179, 163],
    ],
  },
}

export type Draft = {
  survey?: Pick<ObservationGrid, 'geo' | 'minSpan' | 'tolerance' | 'majorWeight' | 'hatchLength' | 'hatchSpacing'>
  rows: string[][]
  raw?: string
  step: string
  start: string
  majorEvery: string
  unit: string
  smooth: boolean
  hollows: boolean
  labels: NonNullable<ObservationGrid['labels']>
}
export const maxCells = 65536
export const asText = (rows: string[][]) => rows.map((row) => row.join('\t')).join('\n')
export const asRows = (values: number[][]) => values.map((r) => r.map(String))
export function loadSheet(grid: ObservationGrid): Draft {
  const rows = asRows(grid.values)
  const { geo, minSpan, tolerance, majorWeight, hatchLength, hatchSpacing } = grid
  return {
    survey: { geo, minSpan, tolerance, majorWeight, hatchLength, hatchSpacing },
    rows,
    step: String(grid.step),
    start: String(grid.start ?? ''),
    majorEvery: String(grid.majorEvery ?? 5),
    unit: grid.unit ?? '',
    smooth: !!grid.smooth,
    hollows: !!grid.hollows,
    labels: grid.labels ?? 'auto',
  }
}

export function parseSheet(draft: Draft): ObservationGrid {
  const { step, start, majorEvery, unit, smooth, hollows, labels, raw, rows } = draft
  const values =
    raw != null
      ? readGrid(raw)
      : rows.map((r, i) =>
          r.map((v, j) => {
            const n = observationNumber(v)
            if (!Number.isFinite(n)) throw Error(t('{0}에 단위 없이 숫자만 입력하세요.', address(i, j)))
            return n
          }),
        )
  return {
    ...draft.survey,
    values,
    step: observationNumber(step),
    majorEvery: observationNumber(majorEvery),
    ...(start.trim() && { start: observationNumber(start) }),
    ...(unit && { unit }),
    smooth,
    hollows,
    labels,
  }
}

/** Keep cell drafts out of the document history until the author accepts the preview.
 * Pasting at a cell overwrites a range. Text mode replaces the whole sheet. */
export function observationSheet(matrix: string[][]): Sheet {
  const h = matrix.length,
    w = matrix[0].length
  const change = (rows: string[][]): ReturnType<Sheet['write']> => [[['rows'], rows]]
  const resize = (rows: number, cols: number) => {
    if (rows * cols > maxCells) throw Error(t('관측표는 65,536칸까지 사용할 수 있습니다.'))
    return Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => matrix[i]?.[j] ?? ''))
  }
  return {
    headers: matrix[0].map((_, i) => columnName(i)),
    rows: matrix.map((row) => row.map((value) => ({ value }))),
    write({ row, col }, v) {
      const rows = resize(Math.max(h, row + v.length), Math.max(w, ...v.map((r) => col + r.length)))
      v.forEach((r, i) =>
        r.forEach((s, j) => {
          rows[row + i][col + j] = s.trim()
        }),
      )
      return change(rows)
    },
    ...(w * (h + 1) <= maxCells && { append: () => change(resize(h + 1, w)) }),
    ...(h > 2 && { removeRow: (i: number) => change(matrix.filter((_, j) => i !== j)) }),
    resizeColumns: (index?: number) =>
      index == null
        ? h * (w + 1) <= maxCells
          ? change(resize(h, w + 1))
          : []
        : w > 2
          ? change(matrix.map((r) => r.filter((_, j) => j !== index)))
          : [],
  }
}
