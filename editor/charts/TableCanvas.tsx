import { t } from '../../src/i18n/index'
import { useRef, useEffect, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { Grip, Plus } from 'lucide-react'
import type { GridCell } from '../../src/charts/table-compose'
import { diagonalOf, diagonalHalf } from '../../src/charts/table-diagonal'
import { hasCellDecoration, sizeCellBlanks } from '../../src/charts/table-decoration'
import { cellValue, selectionRect } from '../../src/charts/table-compose'
import { markPath } from '../model'
import { InlineText, textOfLayer, type TextHit } from '../print/InlineText'
import type { LabelMap } from '../print/text-bindings'
import { ChoiceHandles } from './choices/ChoiceHandles'
import { TearGrip } from './table/TearGrip'
import { FillGrip } from './table/FillGrip'
import { AnswerGrip } from './AnswerGrip'
import { DividerGrip, DiagonalTargets, diagonalEditor } from './DiagonalCell'
import { useTableSession, type TableProps, type Editing } from './table/useTableSession'
import { isFraction } from './table/selection'
import { captionHeight } from './table/edges'
import { tableKey } from './table/keyboard'
import { useTableOutlet } from './table/TableScope'
import { TableTools } from './table/TableTools'
import { TablePanel } from './table/TablePanel'
import { TableDialog } from './table/TableDialog'
import { TableMenu } from './table/TableMenu'
import { TableHeaders } from './table/TableHeaders'
import './table-canvas.css'
import './table/controls.css'
import './table/inspector.css'
import './table/dialogs.css'

type Point = { x: number; y: number }
type Props = TableProps & {
  z: number
  svg: SVGSVGElement
  bindings: LabelMap | undefined
  pan: boolean
  origin: Point | undefined
}
function cellHit(p: Props, cell: GridCell, edit: Editing): TextHit | undefined {
  const { origin, id, bindings, svg, z } = p
  if (!origin) return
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
    key:
      actual?.key ??
      bindings?.labels.findIndex((q) => q.id === id && JSON.stringify(q.path) === JSON.stringify(path)) ??
      -1,
    binding: { id, path, value, textStyle: actual?.binding.textStyle },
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
  const { id, svg, z, pan } = props
  const s = useTableSession(props)
  const {
    grid,
    doc,
    update,
    m,
    body,
    active,
    selected,
    anchor,
    chosen,
    choose,
    focus,
    begin,
    editing,
    editingCell,
  } = s
  const { width, height, view, range, xs, ys, cells } = grid
  const lift = captionHeight(m) * z
  const outlet = useTableOutlet()
  // Vega builds the replacement SVG off the DOM. Anchor floating tools to
  // the persistent grid so a committed edit cannot remount an open popover.
  const host = body.current?.closest<HTMLElement>('.stage') ?? svg.closest<HTMLElement>('.stage')
  const hit = editing && editingCell && cellHit({ ...props, doc }, editingCell, editing)
  const origin = props.origin ?? m
  const gesture = useRef<{ anchor: GridCell; last: string; rest: GridCell[]; block: boolean } | undefined>(
    undefined,
  )
  function point(e: MouseEvent) {
    if (grid.pairs && e.target instanceof Element) {
      const id = e.target.closest<HTMLElement>('[data-pair-cell]')?.dataset.pairCell
      const cell = id && cells.find((q) => q.id === id)
      if (cell) return cell
    }
    const r = body.current!.getBoundingClientRect()
    function interval(ends: number[], n: number) {
      const i = ends.findIndex((a) => a > n)
      return i < 0 ? ends.length - 2 : Math.max(0, i - 1)
    }
    return view(interval(ys, (e.clientY - r.top) / z), interval(xs, (e.clientX - r.left) / z))
  }
  const style = (c: { x: number; y: number; w: number; h: number }) => ({
    left: c.x * z,
    top: c.y * z,
    width: c.w * z,
    height: c.h * z,
  })
  const rect = selected.length > 1 ? selectionRect(selected) : undefined
  const group =
    rect?.full && !m.pairs
      ? {
          x: xs[rect.col],
          y: ys[rect.row],
          w: xs[rect.col + rect.colSpan] - xs[rect.col],
          h: ys[rect.row + rect.rowSpan] - ys[rect.row],
        }
      : undefined
  useEffect(() => {
    function enter(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.key !== 'F5' ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        pan ||
        s.dialog ||
        editing ||
        e.isComposing
      )
        return
      const el = e.target as Element
      if (
        el.closest(
          'input,textarea,select,button,[role="dialog"],[role="menu"],[role="combobox"],[contenteditable=true],[data-table-selection]',
        )
      )
        return
      if (
        !body.current?.getClientRects().length ||
        document.querySelector('[role="dialog"]:not([data-state="closed"])')
      )
        return
      e.preventDefault()
      if (!e.repeat) s.block(e.shiftKey)
    }
    window.addEventListener('keydown', enter)
    return () => window.removeEventListener('keydown', enter)
  })
  return (
    <>
      <div
        className="table-host"
        data-editing={editing ? 'text' : active ? 'cells' : undefined}
        data-mode={s.mode}
        data-pair-table={m.pairs ? (pan ? 'pan' : 'edit') : undefined}
        style={{
          left: origin.x * z,
          top: origin.y * z,
          width: width * z,
          height: height * z,
          pointerEvents: pan ? 'none' : undefined,
        }}
      >
        <div
          className="table-body"
          data-slot="table-cells"
          data-table-selection=""
          tabIndex={0}
          ref={body}
          role="grid"
          aria-label={t('표 셀')}
          aria-multiselectable="true"
          aria-colcount={grid.columns.length}
          aria-rowcount={grid.rows.length}
          aria-activedescendant={active && 'grid-' + active.id}
          onPointerDown={(e) => {
            if (e.button !== 0 || !e.isPrimary) return
            e.preventDefault()
            focus()
            const q = point(e),
              mod = e.ctrlKey || e.metaKey
            const start = e.shiftKey && anchor ? anchor : q
            const rest = mod ? selected : []
            s.pick(q, e)
            if (mod && !e.shiftKey && chosen.has(q)) return
            gesture.current = { anchor: start, rest, last: q.id, block: mod || e.shiftKey }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            const drag = gesture.current
            if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return
            const q = point(e)
            if (drag.last === q.id) return
            drag.last = q.id
            choose(
              [...drag.rest, ...range(drag.anchor, q)],
              drag.anchor,
              q,
              drag.block || drag.anchor !== q ? 'block' : 'cursor',
            )
          }}
          onLostPointerCapture={() => {
            gesture.current = undefined
          }}
          onDoubleClick={(e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) return
            const q = point(e),
              rect = e.currentTarget.getBoundingClientRect()
            const v = ((e.clientY - rect.top) / z - q.y) / q.h,
              u = ((e.clientX - rect.left) / z - q.x) / q.w
            const d = diagonalOf(q.cell)
            begin(q, d ? diagonalHalf(d, u, v) : isFraction(q) && v > 0.5 ? 1 : 0)
          }}
          onContextMenu={(e) => s.context(e, point(e))}
          onKeyDown={(e) => tableKey(s, e)}
          onCopy={(e) => s.copy(e)}
          onCut={(e) => s.copy(e, true)}
          onPaste={(e) => {
            if (!active) return
            e.preventDefault()
            e.stopPropagation()
            s.paste(e.clipboardData.getData('text/plain'))
          }}
        >
          {cells.map((c) => (
            <div
              key={c.id}
              id={'grid-' + c.id}
              className="table-cell"
              role="gridcell"
              aria-label={c.id}
              aria-selected={chosen.has(c)}
              data-pair-cell={m.pairs ? c.id : undefined}
              data-related={(s.pairNames.length === 2 && s.pairNames.includes(c)) || undefined}
              data-masked={s.mask?.covered(c.row, c.col, c.colSpan) || undefined}
              aria-description={cellValue(c.cell) || t('빈 셀')}
              aria-colindex={c.col + 1}
              aria-rowindex={c.row + 1}
              aria-colspan={c.colSpan}
              aria-rowspan={c.rowSpan}
              style={style(c)}
              data-ui-hint={t('{0} · 더블클릭으로 입력', c.id)}
              data-hint-caption={t('F5 셀 블록 · 우클릭 편집')}
            >
              {typeof c.cell === 'object' && 'diagonal' in c.cell && <DiagonalTargets value={c.cell.diagonal} />}
            </div>
          ))}
          {group && <div className="table-pick table-range" style={style(group)} />}
          {selected.map((q) =>
            group && q !== active ? null : (
              <div className="table-pick" key={q.id} data-current={q === active} style={style(q)} />
            ),
          )}
        </div>
        {!editing && !pan && m.tear && s.mask && <TearGrip s={s} z={z} tear={m.tear} layout={s.mask} />}
        {!editing && !pan && active && !s.mask?.covered(active.row, active.col, active.colSpan) && !s.tracks && (
          <FillGrip s={s} z={z} />
        )}
        {!editing && !pan && active && hasCellDecoration(active, 'blank') && (
          <AnswerGrip
            key={active.id}
            cell={active}
            z={z}
            apply={(w) => s.change(() => sizeCellBlanks(m, selected, w))}
          />
        )}
        {!editing && !pan && s.diagonal && active && s.folded && (
          <DividerGrip key={active.id} cell={active} d={s.diagonal} z={z} apply={s.bend} />
        )}
        <span
          className="table-grab"
          style={{ top: -25 - lift }}
          data-layer={id}
          aria-label={t('표 이동')}
          data-ui-hint={t('표 전체 이동 · 우클릭으로 레이어 메뉴')}
        >
          <Grip />
        </span>
        {!pan && <TableHeaders s={s} z={z} lift={lift} />}
        {m.choices && !pan && !editing && (
          <ChoiceHandles
            mark={m}
            z={z}
            grid={grid}
            selected={s.choiceRows}
            change={(next) => s.change(() => next)}
            pick={(row, event) => s.pickLine(false, row, event)}
            move={s.reorder}
            context={(row, event) => {
              if (!s.choiceRows.includes(row)) s.pickLine(false, row, event)
              else focus()
              s.menu({ x: event.clientX, y: event.clientY })
            }}
          />
        )}
        {!m.pairs && (
          <button
            className="table-plus add-column"
            data-ui-hint=""
            aria-label={t('오른쪽에 열 추가')}
            onClick={() => s.add('col')}
          >
            <Plus />
          </button>
        )}
        <button
          className="table-plus add-row"
          data-ui-hint=""
          aria-label={m.pairs ? t('거리표 끝에 항목 추가') : t('아래에 행 추가')}
          onClick={() => s.add('row')}
        >
          <Plus />
        </button>
      </div>
      {host && active && !editing && createPortal(<TableTools s={s} />, host)}
      {s.site && host && active && createPortal(<TableMenu s={s} />, host)}
      {s.dialog && <TableDialog s={s} />}
      {outlet && createPortal(<TablePanel s={s} />, outlet)}
      {hit && editing && (
        <InlineText
          key={editing.id + '-' + editing.half}
          hit={hit}
          doc={doc}
          update={update}
          close={s.closeEdit}
          advance={s.advance}
          tableKeys={{
            host,
            block: (extend) => {
              s.setMode(extend ? 'extend' : 'block')
              focus()
            },
            fill: editing.targets ? s.setValue : undefined,
          }}
        />
      )}
    </>
  )
}
