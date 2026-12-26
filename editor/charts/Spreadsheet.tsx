import { t } from '../../src/i18n/index'
import { useLayoutEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { ChevronDown, Maximize2, Plus, Trash2, Table2 } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import {
  address,
  clipboardField,
  display,
  parseClipboard,
  type Point,
  type Sheet,
} from '../../src/workspace/sheet'
import type { Update } from '../model'
import { useSection } from '../properties/PropertyNavigation'
import { useSheetWindow } from './useSheetWindow'
import './sheet.css'

export type GridLink = {
  anchor?: Point
  focus?: Point
  selected: ReadonlySet<string>
  masked?: ReadonlySet<string>
  related?: ReadonlySet<string>
  tracks: { col: ReadonlySet<number>; row: ReadonlySet<number> }
  label: string
  pick: (p: Point, modifiers?: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }) => void
  line: (axis: 'row' | 'col', index: number, event: MouseEvent) => void
  context: (e: MouseEvent, p: Point) => void
  paste: (text: string) => void
  copy: (e: ClipboardEvent, cut?: boolean) => void
  clear: () => void
  all: () => void
  command: (e: KeyboardEvent) => void
}
type Props = { sheet: Sheet; update: Update; title: string; link?: GridLink }
const origin = { row: 0, col: 0 }
function useCellRange(saved?: { anchor: Point; focus: Point }) {
  const [anchor, start] = useState(saved?.anchor ?? origin)
  const [focus, move] = useState(saved?.focus ?? origin)
  const restoring = useRef(false)
  return { anchor, start, focus, move, restoring }
}

export function Spreadsheet(props: Props) {
  const [large, enlarge] = useState(false)
  const { title, sheet } = props
  const { section, expand, trigger, inspector, page, key } = useSection(true, title)
  const dialog = useRef<HTMLDivElement>(null)
  const cursor = useCellRange(page?.sheets.get(key))
  const { anchor, focus } = cursor
  useLayoutEffect(() => {
    if (!props.link) page?.sheets.set(key, {anchor, focus})
  }, [page, key, anchor, focus, props.link])
  const caption = (
    <>
      <Table2 />
      <strong>{title}</strong>
      <span aria-label={t('{0}행 {1}열', sheet.rows.length, sheet.headers.length)}>
        {sheet.rows.length} × {sheet.headers.length}
      </span>
    </>
  )
  return (
    <section
      ref={section}
      className="spreadsheet"
      data-property-section={title}
      data-property-kind="sheet"
      data-property-value={sheet.rows.length + ' × ' + sheet.headers.length}
    >
      <div className="sheet-title">
        {inspector ? (
          <button type="button" className="sheet-toggle" aria-label={title} {...trigger}>
            {caption}
            <ChevronDown />
          </button>
        ) : (
          caption
        )}
        <button
          type="button"
          className="sheet-expand"
          data-ui-hint={t('{0} 크게 보기', title)}
          aria-label={t('시트 확대')}
          aria-description={title}
          onClick={() => enlarge(true)}
        >
          <Maximize2 />
        </button>
      </div>
      {/* Hiding the grid preserves the selected range, scroll and IME state. */}
      <div hidden={!expand}>
        <Grid {...props} cursor={cursor} />
      </div>
      {large && (
        <Dialog open onOpenChange={enlarge}>
          <DialogContent
            ref={dialog}
            className="sheet-dialog sm:max-w-4xl"
            onOpenAutoFocus={(e) => {
              const cell = props.link?.anchor ?? anchor
              const input = dialog.current?.querySelector<HTMLInputElement>(
                '[data-cell="' + address(cell.row, cell.col) + '"]',
              )
              if (!input) return
              e.preventDefault()
              // Focus the active input without reducing a range to a single cell.
              cursor.restoring.current = true
              input.focus()
              cursor.restoring.current = false
            }}
          >
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {t('Enter로 아래로, Tab으로 오른쪽으로 이동합니다. Shift와 방향키로 범위를 선택한 후 복사하거나 붙여넣으세요.')}
            </DialogDescription>
            <Grid {...props} cursor={cursor} />
          </DialogContent>
        </Dialog>
      )}
    </section>
  )
}
export function Grid({
  sheet,
  update,
  title,
  minColumns = 1,
  maxCells = Infinity,
  windowed = false,
  jump,
  link,
  cursor,
}: Props & { minColumns?: number; maxCells?: number; windowed?: boolean; jump?: Point; cursor?: ReturnType<typeof useCellRange> }) {
  const { rows, headers } = sheet
  const root = useRef<HTMLDivElement>(null)
  const local = useCellRange()
  const { start, move, restoring, anchor: localAnchor, focus: localFocus } = cursor ?? local
  const anchor = link?.anchor ?? localAnchor,
    focus = link?.focus ?? localFocus
  function end(p: Point) {
    move(p)
    link?.pick(p, { shiftKey: true })
  }
  const viewport = useSheetWindow(rows.length, headers.length, anchor, jump, windowed)
  const [error, report] = useState('')
  const drag = useRef(false),
    editing = useRef(false)
  // Keep text synchronous during composition, independent of the async Vega render.
  const [draft, edit] = useState<{ pos: string; text: string } | null>(null)
  const clamp = ({ row, col }: Point) => ({
    row: Math.max(0, Math.min(rows.length - 1, row)),
    col: Math.max(0, Math.min(headers.length - 1, col)),
  })
  const a = clamp(anchor),
    b = clamp(focus)
  const lo = { row: Math.min(a.row, b.row), col: Math.min(a.col, b.col) },
    hi = { row: Math.max(a.row, b.row), col: Math.max(a.col, b.col) }
  const range = link ? link.selected.size > 1 : lo.row !== hi.row || lo.col !== hi.col
  useLayoutEffect(() => {
    if (!link?.focus && !cursor) return
    const host = viewport.scroll.current
    const q = host?.querySelector<HTMLInputElement>('[data-cell="' + address(focus.row, focus.col) + '"]')
    if (!host?.clientHeight || !q) return
    const rect = host.getBoundingClientRect(),
      cell = q.getBoundingClientRect()
    // Keep only this sheet in view. scrollIntoView would also move the rail.
    if (cell.top < rect.top + 30) host.scrollTop += cell.top - rect.top - 30
    else if (cell.bottom > rect.bottom - 2) host.scrollTop += cell.bottom - rect.bottom + 2
    if (cell.left < rect.left + 30) host.scrollLeft += cell.left - rect.left - 30
    else if (cell.right > rect.right - 2) host.scrollLeft += cell.right - rect.right + 2
  }, [focus.row, focus.col, !!link?.focus, !!cursor])
  const selected = (p: Point) =>
    link
      ? link.selected.has(address(p.row, p.col))
      : p.row >= lo.row && p.row <= hi.row && p.col >= lo.col && p.col <= hi.col
  function select(p: Point) {
    start(p)
    move(p)
    link?.pick(p)
    editing.current = false
  }
  function go(p: Point, extend = false) {
    const target = root.current?.querySelector<HTMLInputElement>(`[data-cell="${address(p.row, p.col)}"]`)
    if (!target && viewport.live) {
      if (extend) end(p)
      else {
        root.current?.querySelector<HTMLInputElement>('input:focus')?.blur()
        select(p)
        requestAnimationFrame(() => {
          const input = root.current?.querySelector<HTMLInputElement>(`[data-cell="${address(p.row, p.col)}"]`)
          input?.focus({ preventScroll: true })
          input?.select()
        })
      }
      viewport.reveal(p)
      return
    }
    if (!target) return
    if (extend) {
      end(p)
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    } else {
      target.focus()
      target.select()
      select(p)
    }
  }
  function write(p: Point, values: string[][]) {
    try {
      if (
        (lo.row + values.length) *
          Math.max(1, headers.length, ...values.slice(0, 5000).map((line) => lo.col + line.length)) >
          100000 ||
        values.some((line) => line.length > 1000) ||
        values.length > 5000
      )
        throw Error(t('붙여넣을 범위가 너무 큽니다.'))
      const changes = sheet.write(p, values)
      update(changes)
      report('')
    } catch (e) {
      report(e instanceof Error ? e.message : String(e))
    }
  }
  function commit(p: Point) {
    const pending = draft
    if (pending?.pos === address(p.row, p.col)) {
      if (pending.text !== display(rows[p.row]?.[p.col]?.value)) write(p, [[pending.text]])
      edit(null)
    }
    editing.current = false
  }
  function key(e: KeyboardEvent<HTMLInputElement>, p: Point) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    const input = e.currentTarget
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && draft) {
      e.stopPropagation()
      return
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' && !editing.current) {
      e.preventDefault()
      if (link) link.all()
      else {
        start(origin)
        end({ row: rows.length - 1, col: headers.length - 1 })
      }
      return
    }
    if (link && !editing.current && !draft) {
      link.command(e)
      if (e.defaultPrevented) return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      edit(null)
      input.select()
      select(p)
      report('')
      return
    }
    if (e.key === 'F2') {
      editing.current = true
      input.setSelectionRange(input.value.length, input.value.length)
      return
    }
    if (e.key === 'Delete' && !editing.current) {
      e.preventDefault()
      if (link) {
        link.clear()
        return
      }
      write(
        lo,
        Array.from({ length: hi.row - lo.row + 1 }, () => Array(hi.col - lo.col + 1).fill('')),
      )
      return
    }
    const arrow = e.key.startsWith('Arrow')
    if (arrow && editing.current && ['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    if (!arrow && e.key !== 'Enter' && e.key !== 'Tab') return
    const extend = arrow && e.shiftKey
    let { row, col } = extend ? b : p
    const delta = e.shiftKey ? -1 : 1
    const dx = e.key === 'Tab' ? delta : e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    const dy = e.key === 'Enter' ? delta : e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    do {
      row += dy
      col += dx
      if (e.key === 'Tab' && (col < 0 || col >= headers.length)) {
        row += delta
        col = delta === 1 ? 0 : headers.length - 1
      }
    } while (row >= 0 && row < rows.length && col >= 0 && col < headers.length && !rows[row][col])
    if (e.key === 'Tab' && !rows[row]?.[col]) return
    e.preventDefault()
    if (rows[row]?.[col]) go({ row, col }, extend)
    else {
      commit(p)
      input.select()
    }
  }
  const active = link ? link.label || '—' : address(lo.row, lo.col) + (range ? ':' + address(hi.row, hi.col) : '')
  return (
    <div
      className="sheet"
      ref={root}
      onCut={(e) => {
        if (link && (!editing.current || range)) link.copy(e, true)
      }}
      onCopy={(e) => {
        if (!rows.length || (editing.current && !range)) return
        if (link) {
          link.copy(e)
          return
        }
        const text = rows
          .slice(lo.row, hi.row + 1)
          .map((row) =>
            row
              .slice(lo.col, hi.col + 1)
              .map((c) => clipboardField(c?.value))
              .join('\t'),
          )
          .join('\n')
        e.preventDefault()
        e.clipboardData.setData('text/plain', text)
      }}
      onPaste={(e) => {
        const text = e.clipboardData.getData('text/plain')
        if (editing.current && !range && !/[\t\r\n]/.test(text)) return
        e.preventDefault()
        edit(null)
        editing.current = false
        if (link) {
          link.paste(text)
          return
        }
        const matrix = parseClipboard(text)
        write(
          lo,
          range && matrix.length === 1 && matrix[0].length === 1
            ? Array.from({ length: hi.row - lo.row + 1 }, () => Array(hi.col - lo.col + 1).fill(matrix[0][0]))
            : matrix,
        )
      }}
    >
      <div ref={viewport.scroll} className={'sheet-scroll' + (viewport.live ? ' sheet-window' : '')}>
        <table
          aria-label={title}
          role="grid"
          aria-rowcount={viewport.live ? rows.length + 1 : undefined}
          aria-colcount={viewport.live ? headers.length + 1 : undefined}
          style={viewport.live ? { width: viewport.header + viewport.dx * headers.length } : undefined}
        >
          {viewport.live && (
            <colgroup>
              <col style={{ width: viewport.header }} />
              {viewport.across.map(({ start, skip }) => (
                <col key={start} style={{ width: (skip ?? 1) * viewport.dx }} />
              ))}
            </colgroup>
          )}
          <thead>
            <tr>
              <th aria-label={t('행 번호')}>
                {link ? (
                  <button type="button" aria-label={t('표 전체 선택')} onClick={link.all}>
                    #
                  </button>
                ) : (
                  '#'
                )}
              </th>
              {viewport.across.map(({ start: i, skip }) =>
                skip ? (
                  <th key={'gap' + i} className="sheet-spacer" aria-hidden />
                ) : (
                  <th
                    key={i}
                    data-ui-hint={headers[i]}
                    className={(link ? link.tracks.col.has(i) : i >= lo.col && i <= hi.col) ? 'in-range' : ''}
                  >
                    {link ? (
                      <button
                        type="button"
                        aria-label={t('시트 {0}열 선택', headers[i])}
                        onClick={(e) => link.line('col', i, e)}
                      >
                        {headers[i]}
                      </button>
                    ) : (
                      headers[i]
                    )}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {!rows.length && (
              <tr>
                <td colSpan={headers.length + 1}>
                  <button className="sheet-paste" onFocus={() => select(origin)}>
                    {t('여기에 데이터 붙여넣기')}
                  </button>
                </td>
              </tr>
            )}
            {viewport.down.map(({ start: row, skip }) =>
              skip ? (
                <tr key={'gap' + row} aria-hidden style={{ height: skip * viewport.dy }}>
                  <td className="sheet-spacer" colSpan={viewport.across.length + 1} />
                </tr>
              ) : (
                <tr key={row} aria-rowindex={viewport.live ? row + 2 : undefined}>
                  <th
                    className={
                      (link ? link.tracks.row.has(row) : row >= lo.row && row <= hi.row) ? 'in-range' : ''
                    }
                  >
                    {link ? (
                      <button
                        type="button"
                        aria-label={t('시트 {0}행 선택', (row + 1))}
                        onClick={(e) => link.line('row', row, e)}
                      >
                        {row + 1}
                      </button>
                    ) : (
                      row + 1
                    )}
                  </th>
                  {viewport.across.map(({ start: col, skip }) => {
                    if (skip) return <td aria-hidden key={'gap' + col} className="sheet-spacer" />
                    const cell = rows[row][col]
                    if (!cell) return sheet.triangular ? <td className="sheet-void" aria-hidden key={col} /> : null
                    const p = { row, col },
                      pos = address(row, col),
                      value = display(cell.value)
                    return (
                      <td
                        key={col}
                        aria-colindex={viewport.live ? col + 2 : undefined}
                        rowSpan={cell.rowSpan}
                        colSpan={cell.colSpan}
                        aria-selected={selected(p)}
                        data-masked={link?.masked?.has(pos) || undefined}
                        data-related={link?.related?.has(pos) || undefined}
                        onContextMenu={
                          link
                            ? (e) => {
                                // On macOS Control-click also opens a native menu and
                                // moves input focus, undoing the multi-selection.
                                if (e.ctrlKey && e.button === 0) {
                                  e.preventDefault()
                                  return
                                }
                                if (!editing.current && !e.currentTarget.closest('.sheet-dialog'))
                                  link.context(e, p)
                              }
                            : undefined
                        }
                        data-active={(link?.focus && row === focus.row && col === focus.col) || undefined}
                        onMouseEnter={(e) => {
                          if (drag.current && e.buttons === 1) end(p)
                        }}
                      >
                        <input
                          data-cell={pos}
                          aria-label={pos + ' ' + headers[col]}
                          aria-description={
                            link?.masked?.has(pos) ? t('가려진 셀입니다. 인쇄할 때 표시되지 않습니다.') : undefined
                          }
                          data-ui-hint={cell.locked ? t('복합 값 · 세부 설정에서 편집') : value}
                          className={typeof cell.value === 'number' ? 'numeric' : ''}
                          readOnly={cell.locked}
                          value={draft?.pos === pos ? draft.text : value}
                          onFocus={(e) => {
                            if (!restoring.current) select(p)
                            e.target.select()
                          }}
                          onMouseDown={(e) => {
                            if (e.button !== 0) return
                            if (link && (e.shiftKey || e.ctrlKey || e.metaKey)) {
                              e.preventDefault()
                              link.pick(p, e)
                              return
                            }
                            if (e.shiftKey && root.current?.contains(document.activeElement)) {
                              e.preventDefault()
                              end(p)
                              return
                            }
                            if (e.currentTarget !== document.activeElement || range) {
                              e.preventDefault()
                              go(p)
                              drag.current = true
                            } else {
                              editing.current = true
                              drag.current = false
                            }
                          }}
                          onChange={(e) => {
                            edit({ pos, text: e.target.value })
                            editing.current = true
                            if (range) {
                              start(p)
                              move(p)
                              link?.pick(p)
                            }
                          }}
                          onBlur={() => {
                            drag.current = false
                            commit(p)
                          }}
                          onKeyDown={(e) => key(e, p)}
                        />
                      </td>
                    )
                  })}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      <div className="sheet-tools">
        <span>{rows.length ? active : '—'}</span>
        {sheet.append && (
          <button data-ui-hint="" aria-description={t('행 추가')} onClick={() => update(sheet.append!())}>
            <Plus />{t('행')}
          </button>
        )}
        {sheet.resizeColumns && rows.length * (headers.length + 1) <= maxCells && (
          <button data-ui-hint="" aria-description={t('열 추가')} onClick={() => update(sheet.resizeColumns!())}>
            <Plus />{t('열')}
          </button>
        )}
        {sheet.removeRow && (
          <button
            data-ui-hint=""
            aria-description={t('선택 행 삭제')}
            onClick={() => {
              update(sheet.removeRow!(a.row))
              select(a)
            }}
          >
            <Trash2 />{t('행')}
          </button>
        )}
        {sheet.resizeColumns && headers.length > minColumns && (
          <button
            data-ui-hint=""
            aria-description={t('선택 열 삭제')}
            onClick={() => {
              update(sheet.resizeColumns!(a.col))
              select(a)
            }}
          >
            <Trash2 />{t('열')}
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
