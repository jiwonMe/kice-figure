import { t } from '../../../src/i18n/index'
import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type MouseEvent } from 'react'
import type { CommitChanges } from '../../canvas/useDropPreview'
import { mirrorPairs } from '../../../src/charts/table/pair-edit'
import { pairLabel } from '../../../src/charts/table/pair-matrix'
import { pairColumn } from '../../../src/charts/table/pairs'
import { markPath, type Document } from '../../model'
import {
  cellGrid,
  cellValue,
  selectionRect,
  mergeCells,
  splitCells,
  styleCells,
  clearCells,
  fractionCells,
  diagonalCells,
  bendDividers,
  copyTableRange,
  type GridCell,
  type CellGrid,
} from '../../../src/charts/table-compose'
import { tearLayout, tearAddresses, setTearAddresses } from '../../../src/charts/table/tear'
import { address } from '../../../src/workspace/cell-address'
import type { TableBorder, TableMark, TableStyle, TableTear } from '../../../src/charts/table-types'
import { decorateCells, hasCellDecoration, type CellDecoration } from '../../../src/charts/table-decoration'
import { diagonalOf } from '../../../src/charts/table-diagonal'
import {
  autoDirection,
  fillCells,
  pasteCells,
  setCellValues,
  type FillDirection,
  type TableEdit,
} from '../../../src/charts/table/fill'
import { changeTracks, moveTracks, duplicateTracks, type TrackEdit } from '../../../src/charts/table/structure'
import { paintBorders, type BorderTarget } from '../../../src/charts/table/borders'
import { sizeTracks, trackIndices, type SizeEdit, type TableAxis } from '../../../src/charts/table/sizing'
import { divideCells, moveLocalEdge } from '../../../src/charts/table/subdivide'
import { moveChoices } from '../../../src/charts/choices/edit'
import { choiceStart } from '../../../src/charts/choices/layout'
import {
  isFraction,
  paired,
  linesOf,
  selectionAddress,
  parseAddress,
  type BlockMode,
  type Selection,
} from './selection'
import { useTableDraft } from './useTableDraft'

export type TableDialog = 'split' | 'insert' | 'delete' | 'shortcuts' | 'matrix'
export type TableProps = { doc: Document; id: string; update: CommitChanges; warn: (text: string) => void }
export type Editing = { id: string; half: 0 | 1; seed?: string; targets?: string[] }
type Point = { x: number; y: number }
type Modifiers = { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean }
type After = (grid: CellGrid) => void

export function useTableSession(props: TableProps) {
  const { doc, mark: m, update } = useTableDraft(props.doc, props.id, props.update)
  const { id, warn } = props
  const grid = useMemo(() => cellGrid(m), [m])
  const { cells, view, columns, rows } = grid
  const mask = useMemo(() => m.tear && tearLayout(m.tear, grid.xs, grid.ys), [grid, m.tear])
  const [selection, select] = useState<Selection>()
  const [mode, setMode] = useState<BlockMode>('cursor')
  const [editing, edit] = useState<Editing>()
  const [site, menu] = useState<Point>()
  const [dialog, open] = useState<TableDialog>()
  const [borders, borderPanel] = useState(false)
  const [message, note] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => note(''), 2400)
    return () => clearTimeout(timer)
  }, [message])
  const body = useRef<HTMLDivElement>(null),
    color = useRef<HTMLButtonElement>(null)
  const focus = () => body.current?.focus({ preventScroll: true })
  const selected = useMemo(() => {
    const keys = new Set(selection?.ids)
    return cells.filter((c) => keys.has(c.id))
  }, [selection, cells])
  const chosen = new Set(selected)
  const active = selected.find((c) => c.id === selection?.focus) ?? selected.at(-1)
  const anchor = selected.find((c) => c.id === selection?.anchor) ?? active
  const editingCell = editing && cells.find((c) => c.id === editing.id)
  const pairNames =
    m.pairs && active && selected.length === 1
      ? [...new Set([active.row, pairColumn(m.pairs, rows.length, active.col)])].map((i) => pairLabel(grid, i))
      : []
  const pairHint = pairNames
    .map((q) => cellValue(q.cell) || q.id)
    .reverse()
    .join(' ↔ ')
  const canMerge = !m.pairs && selected.length > 1 && selectionRect(selected).full
  const canSplit = selected.some((c) => c.rowSpan > 1 || c.colSpan > 1)
  const label = selectionAddress(selected)
  const tracks = selection?.tracks
  const indices = (axis: TableAxis) =>
    tracks?.axis === axis
      ? tracks.indices.filter((i) => i < (axis === 'row' ? rows.length : columns.length))
      : trackIndices(selected, axis)
  function choose(
    list: GridCell[],
    a = list[0],
    b = list.at(-1),
    kind: BlockMode = list.length > 1 ? 'block' : 'cursor',
    tracks?: Selection['tracks'],
  ) {
    select(a && b ? { anchor: a.id, focus: b.id, ids: [...new Set(list.map((q) => q.id))], tracks } : undefined)
    setMode(kind)
    note('')
  }
  function all() {
    choose(cells, cells[0], active ?? cells[0], 'all')
  }
  function block(extend = false) {
    if (!active) {
      choose([cells[0]], undefined, undefined, extend ? 'extend' : 'block')
      focus()
      return
    }
    if (extend || mode === 'block') {
      setMode('extend')
      focus()
      return
    }
    if (mode === 'extend') {
      all()
      focus()
      return
    }
    choose([active], active, active, 'block')
    focus()
  }
  function jump(text: string) {
    const target = parseAddress(grid, text)
    if (!target) return false
    choose(target.cells, target.a, target.b)
    focus()
    return true
  }
  function pick(q: GridCell, mods: Modifiers = {}) {
    const toggle = mods.ctrlKey || mods.metaKey
    if (toggle && !mods.shiftKey && chosen.has(q)) {
      choose(selected.filter((c) => c !== q))
      return
    }
    const start = mods.shiftKey && anchor ? anchor : q
    choose(
      [...(toggle ? selected : []), ...grid.range(start, q)],
      start,
      q,
      toggle || mods.shiftKey ? 'block' : 'cursor',
    )
  }
  function selectLines(g: CellGrid, axis: TableAxis, list: number[], start = list[0], at = list.at(-1)!) {
    const q = linesOf(g, axis, list)
    if (!q.length) {
      choose([])
      return
    }
    const atLine = (i: number) => {
      if (g.pairs) {
        const label = q.find((c) => c[axis] === i && g.pairs!.label(c.row, c.col))
        if (label) return label
      }
      return axis === 'col' ? g.view(active?.row ?? 0, i) : g.view(i, active?.col ?? 0)
    }
    choose(q, atLine(start), atLine(at), 'block', { axis, indices: list, start })
  }
  function pickLine(col: boolean, index: number, e: Modifiers, toCanvas = true) {
    const axis = col ? 'col' : 'row'
    const same = tracks?.axis === axis
    const start = e.shiftKey ? (same ? tracks.start : (anchor?.[axis] ?? index)) : index
    const list = Array.from({ length: Math.abs(index - start) + 1 }, (_, i) => i + Math.min(index, start))
    if (e.ctrlKey || e.metaKey) {
      const before = new Set(same ? tracks.indices : [])
      for (const n of list)
        if (before.has(n) && !e.shiftKey) before.delete(n)
        else before.add(n)
      const next = [...before].sort((a, b) => a - b)
      selectLines(
        grid,
        axis,
        next,
        next.includes(start) ? start : next[0],
        next.includes(index) ? index : next.at(-1),
      )
    } else selectLines(grid, axis, list, start, index)
    if (toCanvas) focus()
  }
  function begin(c: GridCell, half: 0 | 1 = 0, seed?: string) {
    const targets =
      chosen.has(c) && selected.length > 1 && selected.every((q) => !paired(q))
        ? selected.map((q) => q.id)
        : undefined
    if (!targets) choose([c])
    else setMode('block')
    edit({ id: c.id, half, seed, targets })
  }
  function next(c: GridCell, reverse: boolean) {
    return cells[(cells.indexOf(c) + (reverse ? -1 : 1) + cells.length) % cells.length]
  }
  function advance(reverse: boolean) {
    if (!editingCell || !editing) return
    const same = paired(editingCell) && (reverse ? editing.half === 1 : editing.half === 0)
    const to = same ? editingCell : next(editingCell, reverse)
    choose([to])
    edit({ id: to.id, half: paired(to) && (same ? !reverse : reverse) ? 1 : 0 })
  }
  function closeEdit() {
    edit(undefined)
    if (document.activeElement?.matches('textarea')) focus()
  }

  function change(action: () => TableMark, after?: After, key?: string) {
    try {
      const value = action()
      const result = cellGrid(value)
      if (m !== value) update([[markPath(id), value]], key && id + ':cell:' + key)
      after?.(result)
      if (
        !document.activeElement?.closest(
          '.table-tear-handle,.cell-answer-grip,.paint-picker,.number-entry,.table-outlet,.table-popover,.sheet-dialog',
        )
      )
        focus()
      return true
    } catch (error) {
      warn(error instanceof Error ? error.message : t('표를 수정할 수 없습니다.'))
      return false
    }
  }
  function mirror() {
    const swap = (g: CellGrid, c: GridCell) => g.view(c.row, g.columns.length - 1 - c.col)
    return change(
      () => mirrorPairs(m),
      (g) => {
        if (!active || !anchor) return
        const tracksAfter =
          tracks?.axis === 'col'
            ? {
                ...tracks,
                start: g.columns.length - 1 - tracks.start,
                indices: tracks.indices.map((i) => g.columns.length - 1 - i).reverse(),
              }
            : tracks
        choose(
          selected.map((q) => swap(g, q)),
          swap(g, anchor),
          swap(g, active),
          mode,
          tracksAfter,
        )
      },
    )
  }
  function tearAddress(side = m.tear?.side ?? 'right') {
    if (!selected.length) return address(rows.length - 1, side === 'left' ? 0 : columns.length - 1)
    const q = selectionRect(selected)
    return address(q.row, side === 'left' ? q.col + q.colSpan - 1 : q.col)
  }
  function setTear(tear?: TableTear, key?: string) {
    return change(
      () => {
        const next = { ...m }
        if (!tear) {
          delete next.tear
          return next
        }
        const edge = tearLayout(tear, grid.xs, grid.ys)
        if (cells.every((q) => edge.covered(q.row, q.col, q.colSpan)))
          throw Error(t('표 전체가 가려져요. 시작할 셀을 옮겨 주세요.'))
        next.tear = setTearAddresses(
          tear,
          edge.handles.map((q) => address(q.row, q.col)),
        )
        return next
      },
      undefined,
      key,
    )
  }
  function cut(side: 'left' | 'right', add = false) {
    const start = tearAddress(side)
    if (add && m.tear) {
      const keys = tearAddresses(m.tear)
      if (keys.length >= 16) {
        note(t('찢김은 16곳까지 지정할 수 있습니다.'))
        return
      }
      const next = setTearAddresses(m.tear, [...keys, start])
      if (tearLayout(next, grid.xs, grid.ys).handles.length <= keys.length) {
        note(t('기존 가림과 겹치지 않는 셀을 선택하세요.'))
        return
      }
      setTear(next)
    } else setTear({ start, side })
  }
  function selectResult(action: () => TableEdit, key?: string) {
    let ids: string[] = []
    return change(
      () => {
        const v = action()
        ids = v.ids
        return v.mark
      },
      (g) => {
        const keep = new Set(ids)
        const list = g.cells.filter((c) => keep.has(c.id))
        choose(list, list[0], list.at(-1), mode === 'cursor' && list.length < 2 ? 'cursor' : 'block')
      },
      key,
    )
  }
  function structure(axis: TableAxis, action: () => TrackEdit) {
    let result: number[] = []
    return change(
      () => {
        const r = action()
        result = r.indices
        return r.mark
      },
      (g) => selectLines(g, axis, result),
    )
  }
  function line(axis: TableAxis, side: 'before' | 'after' | 'delete', count = 1, which = indices(axis)) {
    return structure(axis, () => changeTracks(m, axis, which, side, count))
  }
  function add(axis: TableAxis) {
    const end = (axis === 'col' ? columns : rows).length - 1
    line(axis, 'after', 1, [end])
  }
  function move(axis: TableAxis, list: number[], at: number) {
    return structure(axis, () => moveTracks(m, axis, list, at))
  }
  function shift(axis: TableAxis, direction: 1 | -1) {
    const list = indices(axis)
    const n = axis === 'row' ? rows.length : columns.length
    const to = direction > 0 ? list.at(-1)! + 2 : list[0] - 1
    if (to >= 0 && to <= n) move(axis, list, to)
  }
  function duplicate(axis: TableAxis) {
    return structure(axis, () => duplicateTracks(m, axis, indices(axis)))
  }
  function size(axis: TableAxis, op: SizeEdit, key?: string, which = indices(axis)) {
    return change(() => sizeTracks(m, axis, which, op), undefined, key)
  }
  function local(axis: TableAxis, delta: number) {
    if (!active) return
    return selectResult(
      () => moveLocalEdge(m, selectionRect(selected).full ? selected : [active], axis, delta),
      'edge:' + axis,
    )
  }
  function merge() {
    if (m.pairs) return note(t('거리표에서는 항목마다 한 칸씩 사용합니다.'))
    if (!canMerge) {
      note(t('붙어 있는 셀을 직사각형으로 선택하세요.'))
      return
    }
    change(
      () => mergeCells(m, selected),
      (g) => {
        const cell = g.view(selected[0].row, selected[0].col)
        choose([cell], cell, cell, 'block')
      },
    )
  }
  function split() {
    if (!canSplit) return
    return change(
      () => splitCells(m, selected),
      (g) => {
        const ids = new Set(selected.map((c) => c.id))
        choose(g.cells.filter((c) => ids.has(view(c.row, c.col).id)))
      },
    )
  }
  const divide = (r: number, c: number) => selectResult(() => divideCells(m, selected, r, c))
  const decorate = (kind: CellDecoration) => change(() => decorateCells(m, selected, kind))
  const decorated = (kind: CellDecoration) =>
    selected.length > 0 && selected.every((c) => hasCellDecoration(c, kind))
  const paint = (style: TableStyle, key?: string) => change(() => styleCells(m, selected, style), undefined, key)
  const border = (target: BorderTarget, pen?: TableBorder) => change(() => paintBorders(m, selected, target, pen))
  const clear = () => change(() => clearCells(m, selected))
  const setValue = (text: string) => change(() => setCellValues(m, selected, text))
  const fill = (dir: FillDirection = autoDirection(selected), series = true) =>
    change(() => fillCells(m, selected, dir, series))
  function copy(e: ClipboardEvent, cut = false) {
    if (!selected.length) return
    e.preventDefault()
    e.stopPropagation()
    e.clipboardData.setData('text/plain', copyTableRange(grid, selected))
    if (cut) clear()
    note(t('{0} 셀 {1}개', (cut ? t('잘라낸') : t('복사한')), selected.length))
  }
  function paste(raw: string) {
    if (raw && selected.length) selectResult(() => pasteCells(m, selected, raw))
  }
  function context(e: MouseEvent, q: GridCell) {
    e.preventDefault()
    if (e.ctrlKey && e.button === 0) return
    focus()
    if (!chosen.has(q)) choose([q])
    else select((prev) => prev && { ...prev, focus: q.id })
    menu({ x: e.clientX, y: e.clientY })
  }
  const firstChoice = m.choices ? choiceStart(m.choices) : rows.length
  const choiceRows = m.choices
    ? grid.map.flatMap((row, i) => (i >= firstChoice && row.every((c) => chosen.has(c)) ? [i] : []))
    : []
  const optionRows = choiceRows.length ? choiceRows : active && active.row >= firstChoice ? [active.row] : []
  const canUp = optionRows.length > 0 && optionRows[0] > firstChoice
  const canDown = optionRows.length > 0 && optionRows.at(-1)! < rows.length - 1
  function reorder(indices: number[], destination: number) {
    try {
      const moved = moveChoices(m, indices, destination)
      if (moved) structure('row', () => moved)
    } catch (error) {
      warn(error instanceof Error ? error.message : t('선택지 순서를 바꿀 수 없습니다.'))
    }
  }
  const diagonal = active && diagonalOf(active.cell)
  const up = diagonal?.direction === 'up',
    folded = diagonal?.bend != null
  const toggleDivider = () => change(() => diagonalCells(m, selected, diagonal ? undefined : 'down'))
  const flipDivider = () => change(() => diagonalCells(m, selected, up ? 'down' : 'up'))
  const bend = (n: number | 'auto' | undefined) => change(() => bendDividers(m, selected, n))
  const toggleFold = () => bend(folded ? undefined : 'auto')
  const fraction = !!active && isFraction(active)
  const toggleFraction = () => change(() => fractionCells(m, selected, !fraction))
  const repeated = active ? cellValue(active.cell) : ''
  return {
    id,
    doc,
    m,
    update,
    grid,
    body,
    color,
    focus,
    chosen,
    selected,
    active,
    anchor,
    selection,
    mode,
    setMode,
    label,
    indices,
    tracks,
    choose,
    all,
    block,
    jump,
    pick,
    pickLine,
    selectLines,
    editing,
    editingCell,
    begin,
    next,
    advance,
    closeEdit,
    change,
    cut,
    mirror,
    pairNames,
    pairHint,
    tearAddress,
    setTear,
    mask,
    line,
    add,
    move,
    shift,
    duplicate,
    size,
    local,
    merge,
    split,
    divide,
    canMerge,
    canSplit,
    decorate,
    decorated,
    paint,
    border,
    borders,
    borderPanel,
    clear,
    setValue,
    fill,
    copy,
    paste,
    context,
    site,
    menu,
    choiceRows,
    optionRows,
    canUp,
    canDown,
    reorder,
    diagonal,
    up,
    folded,
    toggleDivider,
    flipDivider,
    bend,
    toggleFold,
    fraction,
    toggleFraction,
    repeated,
    dialog,
    open,
    message,
    note,
  }
}
export type TableSession = ReturnType<typeof useTableSession>
