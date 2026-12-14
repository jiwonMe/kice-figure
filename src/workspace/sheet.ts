import { diagonalText, readDiagonal } from '../charts/table-diagonal.js'
import { layoutColumns } from '../charts/table.js'
import type { TableMark } from '../charts/table-types.js'
import type { MapObject } from '../maps/map-places.js'
import type { FigureSpec as Document } from '../types.js'
import { at, type Change, type Path, type RecordNode } from './figure-path.js'

type Scalar = string | number | boolean | null | undefined
export type Cell = { value: Scalar; rowSpan?: number; colSpan?: number; locked?: boolean }
export type Point = { row: number; col: number }
export type Sheet = {
  headers: string[]
  rows: (Cell | undefined)[][]
  write: (start: Point, matrix: string[][]) => Change[]
  removeRow?: (index: number) => Change[]
  resizeColumns?: (remove?: number) => Change[]
  append?: () => Change[]
}
export function columnName(index: number): string {
  return (index >= 26 ? columnName(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26))
}
export const address = (row: number, col: number) => columnName(col) + (row + 1)
export function readAddress(key?: string): Point | undefined {
  const parts = key?.trim().toUpperCase().match(/^([A-Z]{1,5})([1-9]\d{0,6})$/)
  if (!parts) return
  let col = 0
  for (const char of parts[1]) col = col * 26 + char.charCodeAt(0) - 64
  return { row: Number(parts[2]) - 1, col: col - 1 }
}
export const display = (v: Scalar) => String(v ?? '')

// Excel and Sheets use tab-separated fields, with CSV-style quoting for multiline cells.
export function parseClipboard(text: string, delimiter = '\t') {
  const lines: string[][] = [[]]
  let field = '',
    quoted = false
  text = text.replace(/\r\n?/g, '\n').replace(/\n$/, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"' && quoted && text[i + 1] === '"') {
      field += c
      i++
    } else if (c === '"' && (quoted || !field)) quoted = !quoted
    else if (!quoted && (c === delimiter || c === '\n')) {
      lines.at(-1)!.push(field)
      field = ''
      if (c === '\n') lines.push([])
    } else field += c
  }
  lines.at(-1)!.push(field)
  return lines
}
export function clipboardField(v: Scalar) {
  const s = display(v)
  return /["\n\t\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}
function convert(text: string, sample: Scalar, position: string) {
  if (typeof sample === 'number') {
    const normalized = text
      .trim()
      .replace(/^(?=[+-]?\d{1,3}(,\d{3})+(\.\d+)?$).+$/, (s) => s.replaceAll(',', ''))
    if (!normalized || !Number.isFinite(Number(normalized))) throw Error(`${position}: 숫자를 입력하세요.`)
    return Number(normalized)
  }
  if (typeof sample === 'boolean') {
    if (!/^(true|false)$/i.test(text)) throw Error(`${position}: true 또는 false를 입력하세요.`)
    return text.toLowerCase() === 'true'
  }
  return text
}

const labels: Record<string, string> = {
  category: '범주',
  amount: '값',
  lon: '경도',
  lat: '위도',
  label: '라벨',
  id: '코드',
  value: '값',
  fill: '색상',
  radius: '반경',
  band: '구간',
  leader: '지시선',
}
// A route references the ordered pins. Both the grid and the inspector
// must drop incident edges and renumber the remaining endpoints together.
export function removeMapPin(map: MapObject, base: Path, index: number): Change[] {
  const edits: Change[] = [[[...base, 'pins'], map.pins?.filter((_, i) => i !== index) ?? []]]
  if (map.routes) {
    const routes = map.routes
      .filter((r) => r.from !== index && r.to !== index)
      .map((r) => ({ ...r, from: r.from > index ? r.from - 1 : r.from, to: r.to > index ? r.to - 1 : r.to }))
    edits.push([[...base, 'routes'], routes])
  }
  return edits
}
export type RecordMode = 'data' | 'pins' | 'regions'
export function recordSheet(doc: Document, path: Path, mode: RecordMode = 'data', pinCenter?: { lon:number; lat:number }): Sheet | undefined {
  const original = at(doc, path) ?? []
  if (!Array.isArray(original) || !original.every((v) => v && typeof v === 'object' && !Array.isArray(v)))
    return
  const records: RecordNode[] = original
  const owner = at(doc, path.slice(0, -1))
  const defaults: RecordNode =
    mode === 'pins'
      ? {
          label: '', lon: 0, lat: 0, dx: 0, dy: -18, leader: false, radius: 5, strokeWidth: 0,
          ...(owner.pinScale && { value: 0 }),
          ...(owner.pinScale?.mode === 'bands' && { band: 1 }),
        }
      : mode === 'regions'
        ? { id: '', ...(owner.classes && { value: 0 }), label: '', fill: '', dx: 0, dy: 0 }
        : {}
  const keys = Array.from(new Set([...Object.keys(defaults), ...records.flatMap((r) => Object.keys(r))]))
  if (!keys.length) return
  const samples = keys.map(
    (k) =>
      records.find((r) => Object.hasOwn(r, k) && r[k] != null)?.[k] ??
      (Object.hasOwn(defaults, k) ? defaults[k] : undefined),
  )
  const complex = keys.some((_, i) => typeof samples[i] === 'object' && samples[i] !== null)
  const rows = records.map((r) =>
    keys.map((key, index) => {
      const v = Object.hasOwn(r, key) ? r[key] : undefined
      return v && typeof v === 'object'
        ? { value: JSON.stringify(v), locked: true }
        : { value: v, locked: typeof samples[index] === 'object' && v == null }
    }),
  )
  const editableRows = (!complex || mode === 'pins') && mode !== 'regions'
  function empty(index: number) {
    if (mode === 'pins')
      return { label: String.fromCharCode(65 + (index % 26)), ...(pinCenter ?? (owner.type === 'koreaMap' ? {lon:127.5,lat:36} : {lon: owner.centralMeridian, lat: 0})) }
    if (mode === 'regions') return {}
    return Object.fromEntries(
      keys.map((k, i) => [
        k,
        typeof samples[i] === 'number'
          ? 0
          : typeof samples[i] === 'boolean'
            ? false
            : k === 'category'
              ? `항목 ${index + 1}`
              : '',
      ]),
    )
  }
  function write({ row, col }: Point, matrix: string[][]): Change[] {
    const next = structuredClone(records)
    matrix.forEach((line, dy) => {
      const y = row + dy
      if (!next[y]) {
        if (complex && mode === 'data') throw Error('복합 데이터에는 행을 추가할 수 없습니다.')
        next[y] = empty(y)
      }
      const record = next[y]
      if (mode === 'pins') {
        const value = line[keys.indexOf('value') - col]?.trim()
        const band = line[keys.indexOf('band') - col]?.trim()
        if (value && band) throw Error(`${y + 1}행에 값과 구간 중 하나만 입력하세요.`)
      }
      line.forEach((text, dx) => {
        const x = col + dx,
          key = keys[x],
          pos = address(y, x)
        if (key === undefined) throw Error(`${pos}: 데이터 열 수를 초과했습니다.`)
        if (rows[y] && text === display(rows[y]?.[x]?.value)) return
        if (rows[y]?.[x]?.locked) throw Error(`${pos}: 복합 값은 세부 설정에서 편집하세요.`)
        if (!text && mode !== 'data' && !(mode === 'pins' && ['lon', 'lat', 'label'].includes(key))) {
          delete record[key]
          return
        }
        const v =
          mode === 'data' && !text && typeof samples[x] === 'number'
            ? null
            : convert(text, records[y]?.[key] ?? samples[x], pos)
        Object.defineProperty(record, key, { value: v, enumerable: true, configurable: true, writable: true })
        if (mode === 'regions' && key === 'value') delete record.fill
        if (mode === 'pins' && key === 'value') delete record.band
        if (mode === 'pins' && key === 'band') delete record.value
      })
      if (mode === 'regions' && !record.id) throw Error('지역 코드를 입력하세요.')
    })
    return [[path, next]]
  }
  return {
    headers: keys.map((k) => (Object.hasOwn(labels, k) ? labels[k] : k)),
    rows,
    write,
    append: editableRows ? () => [[path, [...records, empty(records.length)]]] : undefined,
    removeRow:
      records.length > 1 || mode !== 'data'
        ? (index) =>
            mode === 'pins'
              ? removeMapPin(owner as MapObject, path.slice(0, -1), index)
              : [[path, records.filter((_, i) => i !== index)]]
        : undefined,
  }
}

// Mirror table.ts's span placement. The visible column need not equal the source cell index.
export function tableSheet(doc: Document, path: Path): Sheet | undefined {
  const mark = at(doc, path) as TableMark
  if (!mark.rows?.length) return
  const original = mark.rows
  const columns = layoutColumns(mark)
  const rows = original.map(() => Array<Cell | undefined>(columns.length).fill(undefined))
  const indices = original.map(() => Array<number | undefined>(columns.length))
  let merged = false
  original.forEach((r, y) => {
    let x = 0
    r.cells.forEach((cell, i) => {
      while (indices[y][x] !== undefined) x++
      const obj = typeof cell === 'object' ? cell : { text: cell }
      const rowSpan = obj.rowSpan ?? 1,
        colSpan = obj.colSpan ?? 1
      if (rowSpan > 1 || colSpan > 1) merged = true
      for (let j = y; j < y + rowSpan; j++) for (let k = x; k < x + colSpan; k++) indices[j][k] = -1
      indices[y][x] = i
      const value = 'diagonal' in obj ? diagonalText(obj.diagonal) : 'fraction' in obj ? obj.fraction.join('/') : obj.text
      rows[y][x] = { value, rowSpan, colSpan }
      x += colSpan
    })
  })
  const regular =
    !merged &&
    !mark.from &&
    !mark.doubleRules?.length &&
    original.every((r) => r.cells.length === columns.length)
  const canResize = regular && mark.width !== undefined && !mark.columns?.length
  const blank = (n: number) => ({ cells: Array<string>(n).fill('') })
  const rowsPath = [...path, 'rows']
  return {
    rows,
    headers: columns.map((_, i) => columnName(i)),
    append: regular ? () => [[rowsPath, [...original, blank(columns.length)]]] : undefined,
    removeRow:
      regular && rows.length > 1 ? (y) => [[rowsPath, original.filter((_, i) => i !== y)]] : undefined,
    resizeColumns: canResize
      ? (remove) => [
          [
            rowsPath,
            original.map((r) => ({
              ...r,
              cells: remove === undefined ? [...r.cells, ''] : r.cells.filter((_, x) => x !== remove),
            })),
          ],
        ]
      : undefined,
    write({ row, col }, matrix) {
      const next = structuredClone(original)
      const width = Math.max(columns.length, ...matrix.map((line) => line.length + col))
      if (width > columns.length && !canResize) throw Error('표의 열 범위를 초과했습니다.')
      if (row + matrix.length > rows.length && !regular) throw Error('표의 행 범위를 초과했습니다.')
      if (width > columns.length) for (const r of next) while (r.cells.length < width) r.cells.push('')
      matrix.forEach((line, dy) => {
        const y = row + dy
        next[y] ??= blank(width)
        line.forEach((text, dx) => {
          const x = col + dx,
            i = regular ? x : indices[y][x]
          if (i === undefined || i < 0) {
            if (text) throw Error(`${address(y, x)}: 병합된 셀입니다.`)
            return
          }
          const cell = next[y].cells[i]
          if (text === display(rows[y]?.[x]?.value)) return
          if (typeof cell === 'object' && 'diagonal' in cell) {
            cell.diagonal = readDiagonal(text,cell.diagonal)
          } else if (typeof cell === 'object' && 'fraction' in cell) {
            const parts = text.split('/')
            if (parts.length !== 2) throw Error(`${address(y, x)}: 분자/분모 형식으로 입력하세요.`)
            cell.fraction = [parts[0], parts[1]]
          } else {
            const prev = typeof cell === 'object' ? cell.text : cell
            const value =
              typeof prev === 'number' && text.trim() && Number.isFinite(Number(text)) ? Number(text) : text
            if (typeof cell === 'object') cell.text = value
            else next[y].cells[i] = value
          }
        })
      })
      return [[rowsPath, next]]
    },
  }
}
