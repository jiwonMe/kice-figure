import { t as tr } from '../../../src/i18n/index'
import { useEffect } from 'react'
import type { PointerEvent as Press } from 'react'
import type { GridMapMark as Grid } from '../../../src/maps/grid/types'
import {
  cellKey,
  gridCells,
  gridPart,
  gridRange,
  pasteCells,
  paintCells,
  gridHit,
  type Cell,
} from '../../../src/maps/grid/edit'
import { gridLayout } from '../../../src/maps/grid/layout'
import { partSelection, type PartPick } from '../../canvas/selection'
import type { Handle } from '../../canvas/gizmo'
import type { SelectionTools } from '../../canvas/useSelection'
import { markPath, type Update } from '../../model'

export const cellPick = (p: Cell): PartPick => ({
  kind: 'gridGrip',
  focus: cellKey(p),
  label: tr('{0}번 지도 {1}행 {2}열', p.i + 1, (p.r + 1), (p.c + 1)),
})
export function rangeGesture(
  e: Press<HTMLDivElement>,
  m: Grid,
  h: Handle,
  t: SelectionTools,
  svg: SVGSVGElement,
  z: number,
) {
  const q = gridPart(m, h.focus)
  if (q?.kind !== 'cell') return
  const g = gridLayout(m),
    id = t.ids[0],
    prior = t.parts
  const matrix = svg.querySelector<SVGGElement>('[data-layer="' + id + '"]')?.getScreenCTM()
  if (!matrix) return
  const add = e.ctrlKey || e.metaKey || e.shiftKey
  const kept = add ? prior.filter((a) => a.focus.startsWith('gCell:')) : []
  let last = ''
  function pick(x: number, y: number) {
    const tip = gridHit(g, { x: (x - matrix!.e) / z - m.x, y: (y - matrix!.f) / z - m.y }, q!.i)?.cell
    if (!tip || cellKey(tip) === last) return
    last = cellKey(tip)
    const all = new Map(kept.map((p) => [p.focus, p]))
    for (const cell of gridRange(q as Cell, tip)) {
      const k = cellKey(cell)
      if (all.has(k)) all.delete(k)
      else all.set(k, cellPick(cell))
    }
    t.select(partSelection(id, [...all.values()]))
  }
  pick(e.clientX, e.clientY)
  return {
    x: e.clientX,
    y: e.clientY,
    move: (_: number, __: number, event: Press<HTMLDivElement>) => pick(event.clientX, event.clientY),
    finish: (_: number, __: number, event: Press<HTMLDivElement>) => pick(event.clientX, event.clientY),
    cancel: () => t.select(partSelection(id, prior)),
  }
}

const typing = (target: EventTarget | null) =>
  target instanceof Element &&
  !!target.closest('input,textarea,select,button,[role=menu],[role=dialog],[contenteditable=true]')
export function useGridKeys(
  m: Grid | undefined,
  id: string,
  t: SelectionTools,
  update: Update,
  edit: (cell: Cell, seed?: string) => void,
  warn: (s: string) => void,
) {
  useEffect(() => {
    if (!m) return
    const cells = gridCells(
      m,
      t.parts.map((q) => q.focus),
    )
    if (!cells.length || cells.length !== t.parts.length) return
    const current = cells.at(-1)!
    const select = (cells: Cell[]) => t.select(partSelection(id, cells.map(cellPick)))
    function onKey(e: KeyboardEvent) {
      if (typing(e.target) || e.defaultPrevented || e.altKey || e.isComposing) return
      const mod = e.metaKey || e.ctrlKey
      if (mod && ['KeyC', 'KeyV', 'KeyX'].includes(e.code)) {
        // Preserve native clipboard events even if a layer was copied earlier.
        e.stopImmediatePropagation()
        return
      }
      const { i, r, c } = current
      if (mod && e.code === 'KeyA' && !e.shiftKey)
        select(gridRange({ i, r: 0, c: 0 }, { i, r: m!.rows - 1, c: m!.columns - 1 }))
      else if (mod) return
      else if (e.key === 'Enter' || e.key === 'F2') edit(current)
      else if (e.key.startsWith('Arrow')) {
        const next = {
          i,
          r: r + Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp'),
          c: c + Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'),
        }
        if (next.r >= 0 && next.r < m!.rows && next.c >= 0 && next.c < m!.columns) {
          if (!e.shiftKey) select([next])
          else {
            const anchor = cells[0]
            const range = gridRange(anchor, next).filter(
              (p) => cellKey(p) !== cellKey(next) && cellKey(p) !== cellKey(anchor),
            )
            select(cellKey(anchor) === cellKey(next) ? [next] : [anchor, ...range, next])
          }
        }
      } else if (/^[0-9.=+\-]$/.test(e.key)) edit(current, e.key)
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    function clipboard(e: ClipboardEvent) {
      if (typing(e.target) || !e.clipboardData || e.defaultPrevented) return
      const group = cells.filter((p) => p.i === current.i)
      const start = { i: current.i, c: Math.min(...group.map((q) => q.c)), r: Math.min(...group.map((q) => q.r)) }
      if (e.type === 'paste') {
        const value = e.clipboardData.getData('text/plain')
        if (!value) return
        e.preventDefault()
        try {
          const next =
            cells.length > 1 && !/[\t,\r\n]/.test(value)
              ? paintCells(m!, cells, { value })
              : pasteCells(m!, start, value)
          update([[markPath(id), next]])
        } catch (error) {
          warn((error as Error).message)
        }
        return
      }
      if (cells.length !== group.length || window.getSelection()?.toString()) return
      const bottom = Math.max(...group.map((q) => q.r)),
        end = Math.max(...group.map((q) => q.c))
      const keys = new Set(group.map(cellKey))
      const rows: string[] = []
      for (let r = start.r; r <= bottom; r++) {
        const row = []
        for (let c = start.c; c <= end; c++)
          row.push(
            keys.has(cellKey({ i: start.i, r, c })) ? String(m!.panels[start.i].values?.[r]?.[c] ?? '') : '',
          )
        rows.push(row.join('\t'))
      }
      e.preventDefault()
      e.clipboardData.setData('text/plain', rows.join('\n'))
      if (e.type === 'cut') update([[markPath(id), paintCells(m!, cells, { value: '' })]])
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('paste', clipboard, true)
    window.addEventListener('copy', clipboard, true)
    window.addEventListener('cut', clipboard, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('paste', clipboard, true)
      window.removeEventListener('copy', clipboard, true)
      window.removeEventListener('cut', clipboard, true)
    }
  }, [m, t, id, edit, update, warn])
}
