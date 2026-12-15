import { PaintButton } from '../properties/PaintPicker'
import { useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowUp,
  ArrowDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Columns3,
  Rows3,
  TableCellsMerge,
  TableCellsSplit,
  Grip,
  Plus,
  Trash2,
  TextCursorInput,
  Divide,
  FlipHorizontal2,
  Eraser,
  Check,
  TextSelect,
  Underline,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuItem,
  DropdownMenuShortcut,
} from '../components/ui/dropdown-menu'
import { ChoiceHandles } from './choices/ChoiceHandles'
import { moveChoices } from '../../src/charts/choices/edit'
import { choiceStart } from '../../src/charts/choices/layout'
import type { TableMark, TableStyle } from '../../src/charts/table-types'
import { columnName } from '../../src/workspace/sheet'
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
  editTableLine,
  copyTableRange,
  pasteTableRange,
  type GridCell,
} from '../../src/charts/table-compose'
import { markPath, node, type Document, type Update } from '../model'
import { InlineText, textOfLayer, type TextHit } from '../print/InlineText'
import type { LabelMap } from '../print/text-bindings'
import {
  decorateCells,
  hasCellDecoration,
  sizeCellBlanks,
  type CellDecoration,
} from '../../src/charts/table-decoration'
import { AnswerGrip } from './AnswerGrip'
import { diagonalOf, diagonalHalf } from '../../src/charts/table-diagonal'
import { FoldGlyph, DividerGrip, DiagonalGlyph, DiagonalTargets, diagonalEditor } from './DiagonalCell'
import './table-canvas.css'

type Selection = { anchor: string; focus: string; ids: string[] }
type Editing = { id: string; half: 0 | 1; seed?: string; previous?: Document }
type Point = { x: number; y: number }
type Props = {
  doc: Document
  id: string
  z: number
  svg: SVGSVGElement
  bindings: LabelMap | undefined
  update: Update
  warn: (text: string) => void
  pan: boolean
  origin: Point | undefined
}
function isFraction(c: GridCell) {
  return typeof c.cell === 'object' && 'fraction' in c.cell
}

function paired(cell: GridCell) {
  return isFraction(cell) || !!diagonalOf(cell.cell)
}

function cellHit(p: Props, cell: GridCell, edit: Editing): TextHit | undefined {
  const { origin, id, bindings, svg, z } = p
  if (!origin || p.doc === edit.previous) return
  const data = cell.cell
  const path = [...markPath(id), 'rows', cell.row, 'cells', cell.index]
  let value = cellValue(data)
  if (typeof data === 'object') {
    if ('fraction' in data) {
      path.push('fraction', edit.half)
      value = String(data.fraction[edit.half])
    } else if ('diagonal' in data) {
      const key = edit.half ? 'bottom' : 'top'
      path.push('diagonal', key)
      value = String(data.diagonal[key])
    } else path.push('text')
  }
  const actual = textOfLayer(svg, bindings, id, undefined, JSON.stringify(path))
  const target = actual?.target ?? svg.querySelector<SVGGraphicsElement>('[data-layer="' + id + '"]')
  if (!target) return
  const s = cell.style
  const ratio = isFraction(cell) ? 0.5 : s.align === 'left' ? 0 : s.align === 'right' ? 1 : 0.5
  const padding = Math.min(cell.w / 2, s.padding ?? 4)
  const size = s.fontSize ?? 18,
    fs = Math.max(12, size * z)
  const halfOffset = isFraction(cell) ? (edit.half ? 1 : -1) * size * 0.64 : 0
  return {
    source: svg,
    key: actual?.key ?? -1,
    binding: { id, path, value },
    target,
    seed: edit.seed,
    cell: diagonalEditor(cell, edit.half, origin, z) ?? {
      x: (origin.x + cell.x + cell.w * ratio + (1 - 2 * ratio) * padding + (s.dx ?? 0)) * z,
      y: (origin.y + cell.y + cell.h / 2 + (s.dy ?? 0) + halfOffset) * z,
      ratio,
      fs,
      lineHeight: Math.max(fs, (s.lineHeight ?? size * 1.15) * z),
      width: (cell.w - 2 * padding) * z,
    },
  }
}

export function TableCanvas(props: Props) {
  const { doc, id, svg, z, update, warn, pan } = props,
    m = node(doc, id) as TableMark
  const grid = useMemo(() => cellGrid(m), [m])
  const { cells, columns, rows, xs, ys, width, height, view, range } = grid
  const [selection, select] = useState<Selection>()
  const [editing, edit] = useState<Editing>()
  const [site, menu] = useState<Point>()
  const body = useRef<HTMLDivElement>(null)
  const gesture = useRef<{ anchor: GridCell; last: string; rest: GridCell[] } | undefined>(undefined)
  const selected = useMemo(() => {
    const ids = new Set(selection?.ids)
    return cells.filter((c) => ids.has(c.id))
  }, [cells, selection])
  const chosen = new Set(selected)
  const active = selected.find((c) => c.id === selection?.focus) ?? selected.at(-1)
  const anchor = selected.find((c) => c.id === selection?.anchor) ?? active
  const editingCell = editing && cells.find((c) => c.id === editing.id)
  const hit = editing && editingCell && cellHit(props, editingCell, editing)
  const origin = props.origin ?? m
  const canMerge = selected.length > 1 && selectionRect(selected).full
  const canSplit = selected.some((c) => c.rowSpan > 1 || c.colSpan > 1)
  const focus = () => body.current?.focus({ preventScroll: true })
  function choose(list: GridCell[], a = list[0], b = list.at(-1)) {
    select(a && b ? { anchor: a.id, focus: b.id, ids: Array.from(new Set(list.map((q) => q.id))) } : undefined)
  }
  function point(e: MouseEvent) {
    const rect = body.current!.getBoundingClientRect(),
      x = (e.clientX - rect.left) / z,
      y = (e.clientY - rect.top) / z
    function interval(ends: number[], n: number) {
      const i = ends.findIndex((a) => a > n)
      return i < 0 ? ends.length - 2 : Math.max(0, i - 1)
    }
    return view(interval(ys, y), interval(xs, x))
  }
  function begin(c: GridCell, half: 0 | 1 = 0, seed?: string, previous?: Document) {
    choose([c])
    edit({ id: c.id, half, seed, previous })
  }
  function next(c: GridCell, reverse: boolean) {
    return cells[(cells.indexOf(c) + (reverse ? -1 : 1) + cells.length) % cells.length]
  }
  function advance(reverse: boolean, applying: boolean) {
    if (!editingCell || !editing) return
    const same = paired(editingCell) && (reverse ? editing.half === 1 : editing.half === 0)
    const to = same ? editingCell : next(editingCell, reverse)
    begin(to, paired(to) && (same ? !reverse : reverse) ? 1 : 0, undefined, applying ? doc : undefined)
  }
  function change(action: () => TableMark, after?: (q: ReturnType<typeof cellGrid>) => void, key?: string) {
    try {
      const value = action()
      const result = cellGrid(value)
      update([[markPath(id), value]], key && id + ':cell:' + key)
      if (after) after(result)
      if (!document.activeElement?.closest('.cell-answer-grip, .paint-picker')) focus()
    } catch (error) {
      warn(error instanceof Error ? error.message : '표를 수정할 수 없습니다.')
    }
  }
  function line(axis: 'col' | 'row', index: number, remove = false) {
    change(
      () => editTableLine(m, axis, index, remove),
      (g) => {
        const cell = g.view(
          axis === 'row' ? index : (active?.row ?? 0),
          axis === 'col' ? index : (active?.col ?? 0),
        )
        choose([cell])
      },
    )
  }
  function merge() {
    if (canMerge)
      change(
        () => mergeCells(m, selected),
        (g) => choose([g.view(selected[0].row, selected[0].col)]),
      )
  }
  function split() {
    if (canSplit)
      change(
        () => splitCells(m, selected),
        (g) => {
          const ids = new Set(selected.map((c) => c.id))
          choose(g.cells.filter((c) => ids.has(view(c.row, c.col).id)))
        },
      )
  }
  function decorate(kind: CellDecoration) {
    change(() => decorateCells(m, selected, kind))
  }
  function paint(style: TableStyle, key?: string) {
    change(() => styleCells(m, selected, style), undefined, key)
  }
  function clear() {
    change(() => clearCells(m, selected))
  }
  function copy(e: ClipboardEvent, cut = false) {
    if (!selected.length) return
    e.preventDefault()
    e.stopPropagation()
    e.clipboardData.setData('text/plain', copyTableRange(grid, selected))
    if (cut) clear()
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
      if (moved)
        change(
          () => moved.mark,
          (g) => choose(moved.indices.flatMap((i) => g.map[i])),
        )
    } catch (err) {
      warn(err instanceof Error ? err.message : '선택지 순서를 바꿀 수 없습니다.')
    }
  }
  function keyboard(e: KeyboardEvent<HTMLDivElement>) {
    if (!active || e.nativeEvent.isComposing) return
    const mod = e.ctrlKey || e.metaKey
    const stop = () => {
      e.preventDefault()
      e.stopPropagation()
    }
    if (mod) {
      if (e.code === 'KeyU' && !e.altKey && !paired(active)) {
        stop()
        decorate('underline')
      }
      if (e.code === 'KeyA') {
        stop()
        choose(cells)
      }
      if (['KeyC', 'KeyX', 'KeyV'].includes(e.code)) e.stopPropagation()
      return
    }
    if (e.altKey && m.choices && optionRows.length && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
      stop()
      reorder(optionRows, e.key === 'ArrowUp' ? optionRows[0] - 1 : optionRows.at(-1)! + 1)
      return
    }
    if (e.altKey) return
    if (e.key === 'Escape') {
      stop()
      select(undefined)
      e.currentTarget.blur()
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      stop()
      clear()
    } else if (e.key === 'Enter' || e.key === 'F2') {
      stop()
      begin(active)
    } else if (e.key === 'Tab') {
      stop()
      choose([next(active, e.shiftKey)])
    } else if (e.key.startsWith('Arrow')) {
      stop()
      const { row, col, rowSpan, colSpan } = active
      const b =
        e.key === 'ArrowRight'
          ? view(row, col + colSpan)
          : e.key === 'ArrowLeft'
            ? view(row, col - 1)
            : e.key === 'ArrowDown'
              ? view(row + rowSpan, col)
              : view(row - 1, col)
      if (e.shiftKey && anchor) choose(range(anchor, b), anchor, b)
      else choose([b])
    } else if (e.key.length === 1) {
      stop()
      begin(active, 0, e.key)
    }
  }
  function pickLine(col: boolean, index: number, e: MouseEvent) {
    const a = col ? view(0, index) : view(index, 0)
    const b = col ? view(rows.length - 1, index) : view(index, columns.length - 1)
    const group = Array.from(new Set(col ? grid.map.map((row) => row[index]) : grid.map[index]))
    const start = anchor && e.shiftKey ? (col ? view(0, anchor.col) : view(anchor.row, 0)) : a
    const picked =
      e.shiftKey && anchor
        ? col
          ? range(view(0, Math.min(anchor.col, index)), view(rows.length - 1, Math.max(anchor.col, index)))
          : range(view(Math.min(anchor.row, index), 0), view(Math.max(anchor.row, index), columns.length - 1))
        : group
    const toggle = e.ctrlKey || e.metaKey
    if (toggle && !e.shiftKey && picked.every((c) => chosen.has(c))) {
      const gone = new Set(picked)
      choose(selected.filter((c) => !gone.has(c)))
    } else choose(toggle ? [...selected, ...picked] : picked, start, b)
    focus()
  }
  const host = svg.closest<HTMLElement>('.stage')
  const gridStyle = {
    left: origin.x * z,
    top: origin.y * z,
    width: width * z,
    height: height * z,
    pointerEvents: pan ? ('none' as const) : undefined,
  }
  const cellStyle = (c: GridCell) => ({ left: c.x * z, top: c.y * z, width: c.w * z, height: c.h * z })
  const size = active?.style.fontSize ?? 18
  const align = active?.style.align ?? 'center'
  const diagonal = active && diagonalOf(active.cell)
  const up = diagonal?.direction === 'up'
  const toggleDivider = () => change(() => diagonalCells(m, selected, diagonal ? undefined : 'down'))
  const flipDivider = () => change(() => diagonalCells(m, selected, up ? 'down' : 'up'))
  const folded = diagonal?.bend != null
  const bend = (n: number | 'auto' | undefined) => change(() => bendDividers(m, selected, n))
  const toggleFold = () => bend(folded ? undefined : 'auto')
  const fraction = !!active && isFraction(active)
  const label = selected.length > 1 ? selected.length + '셀' : active?.id
  const cursor = site && active
  const decorated = (kind: CellDecoration) => selected.every((c) => hasCellDecoration(c, kind))
  return (
    <>
      <div className="table-host" style={gridStyle}>
        <div
          className="table-body"
          data-slot="table-cells"
          data-table-selection=""
          tabIndex={0}
          ref={body}
          role="grid"
          aria-label="표 셀"
          aria-multiselectable="true"
          aria-colcount={columns.length}
          aria-rowcount={rows.length}
          aria-activedescendant={active && 'grid-' + active.id}
          onPointerDown={(e) => {
            if (e.button !== 0 || !e.isPrimary) return
            e.preventDefault()
            focus()
            const q = point(e),
              mod = e.ctrlKey || e.metaKey
            const start = e.shiftKey && anchor ? anchor : q
            const rest = mod ? selected : []
            if (mod && !e.shiftKey && chosen.has(q)) {
              choose(selected.filter((c) => c !== q))
              return
            }
            choose([...rest, ...range(start, q)], start, q)
            gesture.current = { anchor: start, rest, last: q.id }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            const drag = gesture.current
            if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return
            const q = point(e)
            if (drag.last === q.id) return
            drag.last = q.id
            choose([...drag.rest, ...range(drag.anchor, q)], drag.anchor, q)
          }}
          onLostPointerCapture={() => {
            gesture.current = undefined
          }}
          onDoubleClick={(e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) return
            const q = point(e)
            const rect = e.currentTarget.getBoundingClientRect()
            const v = ((e.clientY - rect.top) / z - q.y) / q.h
            const d = diagonalOf(q.cell)
            const u = ((e.clientX - rect.left) / z - q.x) / q.w
            begin(q, d ? diagonalHalf(d, u, v) : isFraction(q) && v > 0.5 ? 1 : 0)
          }}
          onContextMenu={(e) => {
            e.preventDefault()
            if (e.ctrlKey && e.button === 0) return
            focus()
            const q = point(e)
            if (!chosen.has(q)) choose([q])
            else select((prev) => prev && { ...prev, focus: q.id })
            menu({ x: e.clientX, y: e.clientY })
          }}
          onKeyDown={keyboard}
          onCopy={(e) => copy(e)}
          onCut={(e) => copy(e, true)}
          onPaste={(e) => {
            if (!active) return
            e.preventDefault()
            e.stopPropagation()
            const raw = e.clipboardData.getData('text/plain')
            if (raw) change(() => pasteTableRange(m, selected[0], raw))
          }}
        >
          {cells.map((c) => (
            <div
              key={c.id}
              className="table-cell"
              id={'grid-' + c.id}
              role="gridcell"
              aria-label={c.id}
              aria-selected={chosen.has(c)}
              aria-colindex={c.col + 1}
              aria-rowindex={c.row + 1}
              aria-colspan={c.colSpan}
              aria-rowspan={c.rowSpan}
              style={cellStyle(c)}
              title={
                c.id + ' · 더블클릭으로 입력·답란·밑줄 · Shift 범위 선택 · Ctrl/⌘ 추가 선택 · 우클릭으로 표 편집'
              }
            >
              {typeof c.cell === 'object' && 'diagonal' in c.cell && <DiagonalTargets value={c.cell.diagonal} />}
            </div>
          ))}
          {selected.map((q) => (
            <div className="table-pick" key={'pick-' + q.id} data-current={q === active} style={cellStyle(q)} />
          ))}
        </div>
        {!editing && !pan && active && hasCellDecoration(active, 'blank') && (
          <AnswerGrip
            key={active.id}
            cell={active}
            z={z}
            apply={(width) => change(() => sizeCellBlanks(m, selected, width))}
          />
        )}
        {!editing && !pan && diagonal && active && folded && (
          <DividerGrip key={active.id} cell={active} d={diagonal} z={z} apply={bend} />
        )}
        <span
          className="table-grab"
          data-layer={id}
          aria-label="표 이동"
          title="표 전체 이동 · 우클릭으로 레이어 메뉴"
        >
          <Grip />
        </span>
        {[true, false].map((col) =>
          (col ? columns : rows).map((_, i) => {
            if (!col && m.choices) return null
            const name = col ? columnName(i) : String(i + 1),
              axis = col ? '열' : '행'
            const list = col ? grid.map.map((row) => row[i]) : grid.map[i]
            const len = col ? (xs[i + 1] - xs[i]) * z : (ys[i + 1] - ys[i]) * z
            if (len < 20) return null
            return (
              <button
                type="button"
                key={axis + i}
                className="table-caption"
                aria-label={name + axis + ' 선택'}
                title={name + axis + ' 선택 · Shift로 범위 선택'}
                aria-pressed={list.every((q) => chosen.has(q))}
                onClick={(e) => pickLine(col, i, e)}
                style={
                  col
                    ? { left: xs[i] * z + 6, top: -23, width: len - 12, height: 17 }
                    : { left: -23, top: ys[i] * z + 6, height: len - 12, width: 17 }
                }
              >
                {name}
              </button>
            )
          }),
        )}
        {m.choices && !pan && !editing && (
          <ChoiceHandles
            mark={m}
            z={z}
            grid={grid}
            selected={choiceRows}
            change={(next) => change(() => next)}
            pick={(row, event) => pickLine(false, row, event)}
            move={reorder}
            context={(row, event) => {
              if (!choiceRows.includes(row)) pickLine(false, row, event)
              else focus()
              menu({ x: event.clientX, y: event.clientY })
            }}
          />
        )}
        <button
          className="table-plus add-column"
          title="오른쪽에 열 추가"
          aria-label="오른쪽에 열 추가"
          onClick={() => line('col', columns.length)}
        >
          <Plus />
        </button>
        <button
          className="table-plus add-row"
          title="아래에 행 추가"
          aria-label="아래에 행 추가"
          onClick={() => line('row', rows.length)}
        >
          <Plus />
        </button>
      </div>
      {host &&
        active &&
        !editing &&
        createPortal(
          <div
            className="float plot-ink table-tools"
            data-slot="plot-ink"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="plot-ink-row">
              <b>{label}</b>
              <button onClick={() => begin(active)} title="셀 입력 (Enter)" aria-label="셀 입력">
                <TextCursorInput />
              </button>
              <button aria-label="셀 병합" title="선택한 셀 병합" disabled={!canMerge} onClick={merge}>
                <TableCellsMerge />
                <span>병합</span>
              </button>
              <button aria-label="병합 해제" title="병합 해제" disabled={!canSplit} onClick={split}>
                <TableCellsSplit />
              </button>
              <i />
              {diagonal ? (
                <>
                  <button
                    className="table-half"
                    aria-label="대각선 윗칸 편집"
                    title="윗칸 편집 · Tab으로 아랫칸으로 이동"
                    onClick={() => begin(active, 0)}
                  >
                    윗칸
                  </button>
                  <button
                    className="table-half"
                    aria-label="대각선 아랫칸 편집"
                    title="아랫칸 편집"
                    onClick={() => begin(active, 1)}
                  >
                    아랫칸
                  </button>
                  <button
                    aria-label="꺾은 머리글"
                    aria-pressed={folded}
                    data-current={folded}
                    title="양끝을 꺾어 넓은 셀의 두 제목을 위아래에 놓기"
                    onClick={toggleFold}
                  >
                    <FoldGlyph up={up} />
                  </button>
                  <button aria-label="대각선 방향 바꾸기" title="대각선 방향 바꾸기" onClick={flipDivider}>
                    <FlipHorizontal2 />
                  </button>
                </>
              ) : (
                (
                  [
                    ['left', '왼쪽', AlignLeft],
                    ['center', '가운데', AlignCenter],
                    ['right', '오른쪽', AlignRight],
                  ] as const
                ).map(([a, name, I]) => (
                  <button
                    key={a}
                    aria-label={'셀 ' + name + ' 정렬'}
                    title={name + ' 정렬'}
                    data-current={a === align}
                    onClick={() => paint({ align: a })}
                  >
                    <I />
                  </button>
                ))
              )}
              <input
                type="number"
                aria-label="셀 글자 크기"
                key={active.id + '-' + size}
                defaultValue={size}
                min={1}
                max={512}
                onBlur={(e) => {
                  const n = e.target.valueAsNumber
                  if (n > 0 && n <= 512 && n !== size) paint({ fontSize: n })
                  else e.target.value = String(size)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur()
                  if (e.key === 'Escape') {
                    e.currentTarget.value = String(size)
                    e.currentTarget.blur()
                  }
                }}
              />
              <button
                aria-label="대각선 머리글"
                aria-pressed={!!diagonal}
                data-current={!!diagonal}
                title="셀에 대각선 머리글 넣기 · 두 칸을 각각 더블클릭하여 편집"
                onClick={toggleDivider}
              >
                <DiagonalGlyph up={up} />
                <span>대각선</span>
              </button>
              <button
                aria-label="분수 셀"
                title="분수와 일반 텍스트 전환"
                aria-pressed={fraction}
                onClick={() => change(() => fractionCells(m, selected, !fraction))}
              >
                <Divide />
                <span>분수</span>
              </button>
              <i />
              {['#ffffff', '#e6e6e6', '#b2b2b2', '#cce6ff'].map((fill, i) => (
                <button
                  key={fill}
                  aria-label={['흰색', '연회색', '회색', '하늘색'][i] + ' 셀 배경'}
                  title={fill}
                  onClick={() => paint({ fill })}
                >
                  <span className="table-swatch" style={{ background: fill }} />
                </button>
              ))}
              <PaintButton
                label="셀 배경색"
                className="table-ink"
                value={active.style.fill ?? '#ffffff'}
                change={(fill, key) => paint({ fill }, key)}
              >
                <span className="table-swatch" style={{ background: active.style.fill ?? '#ffffff' }} />
              </PaintButton>
              <i />
              <button aria-label="셀 선택 해제" title="셀 선택 해제 (Esc)" onClick={() => select(undefined)}>
                <Check />
              </button>
            </div>
          </div>,
          host,
        )}
      {site &&
        cursor &&
        host &&
        createPortal(
          <DropdownMenu
            open
            modal={false}
            onOpenChange={(open) => {
              if (!open) menu(undefined)
            }}
          >
            <DropdownMenuTrigger
              style={{
                position: 'fixed',
                left: site.x,
                top: site.y,
                width: 0,
                height: 0,
                padding: 0,
                pointerEvents: 'none',
              }}
              aria-hidden
              tabIndex={-1}
            />
            <DropdownMenuContent
              aria-label="표 편집"
              align="start"
              className="selection-menu"
              sideOffset={1}
              collisionPadding={8}
              onContextMenu={(e) => e.preventDefault()}
              onCloseAutoFocus={(e) => {
                e.preventDefault()
                if (!document.querySelector('.inline-anchor')) focus()
              }}
            >
              <DropdownMenuLabel>{label}</DropdownMenuLabel>
              {m.choices && optionRows.length > 0 && (
                <>
                  <DropdownMenuItem disabled={!canUp} onSelect={() => reorder(optionRows, optionRows[0] - 1)}>
                    <ArrowUp />
                    선택지 위로<DropdownMenuShortcut>Alt ↑</DropdownMenuShortcut>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!canDown}
                    onSelect={() => reorder(optionRows, optionRows.at(-1)! + 1)}
                  >
                    <ArrowDown />
                    선택지 아래로<DropdownMenuShortcut>Alt ↓</DropdownMenuShortcut>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem onSelect={() => begin(cursor)}>
                <TextCursorInput />셀 입력<DropdownMenuShortcut>Enter</DropdownMenuShortcut>
              </DropdownMenuItem>
              {!paired(cursor) && (
                <>
                  <DropdownMenuItem onSelect={() => decorate('blank')}>
                    <TextSelect />
                    {decorated('blank') ? '답란 해제' : '답란 만들기'}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => decorate('underline')}>
                    <Underline />
                    {decorated('underline') ? '밑줄 해제' : '밑줄 넣기'}
                    <DropdownMenuShortcut>Ctrl U</DropdownMenuShortcut>
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuItem onSelect={toggleDivider}>
                <DiagonalGlyph up={up} />
                {diagonal ? '대각선 해제' : '대각선 머리글'}
              </DropdownMenuItem>
              {diagonal && (
                <DropdownMenuItem onSelect={toggleFold}>
                  <FoldGlyph up={up} />
                  {folded ? '직선 머리글' : '꺾은 머리글'}
                </DropdownMenuItem>
              )}
              {diagonal && (
                <DropdownMenuItem onSelect={flipDivider}>
                  <FlipHorizontal2 />
                  대각선 방향 바꾸기
                </DropdownMenuItem>
              )}
              <DropdownMenuItem disabled={!canMerge} onSelect={merge}>
                <TableCellsMerge />셀 병합
              </DropdownMenuItem>
              <DropdownMenuItem disabled={!canSplit} onSelect={split}>
                <TableCellsSplit />
                병합 해제
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => line('row', cursor.row)}>
                <Rows3 />
                위에 행 삽입
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => line('row', cursor.row + cursor.rowSpan)}>
                <Rows3 />
                아래에 행 삽입
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => line('col', cursor.col)}>
                <Columns3 />
                왼쪽에 열 삽입
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => line('col', cursor.col + cursor.colSpan)}>
                <Columns3 />
                오른쪽에 열 삽입
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => choose(cells)}>
                모든 셀 선택<DropdownMenuShortcut>⌘/Ctrl A</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={clear}>
                <Eraser />
                내용 지우기<DropdownMenuShortcut>⌫</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={rows.length < 2}
                variant="destructive"
                onSelect={() => line('row', cursor.row, true)}
              >
                <Trash2 />
                {cursor.row + 1}행 삭제
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={columns.length < 2}
                variant="destructive"
                onSelect={() => line('col', cursor.col, true)}
              >
                <Trash2 />
                {columnName(cursor.col)}열 삭제
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>,
          host,
        )}
      {hit && editing && (
        <InlineText
          key={editing.id + '-' + editing.half}
          hit={hit}
          doc={doc}
          update={update}
          close={() => {
            edit(undefined)
            if (document.activeElement?.matches('textarea')) focus()
          }}
          advance={advance}
        />
      )}
    </>
  )
}
