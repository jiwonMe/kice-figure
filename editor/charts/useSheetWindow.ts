import { useLayoutEffect, useRef, useState } from 'react'
import type { Point } from '../../src/workspace/sheet'
import { address } from '../../src/workspace/sheet'

type Part = { start: number; skip?: number }
const dx = 68,
  dy = 31,
  header = 40
function partition(n: number, offset: number, count: number, keep: number): Part[] {
  const a: Part[] = []
  const before = Math.min(n, Math.max(0, offset - 3)),
    after = Math.min(n, offset + count + 4)
  function gap(i: number, end: number) {
    // Never unmount the active input while its user scrolls away. It may
    // still own an uncommitted edit or an IME composition.
    if (keep >= i && keep < end) {
      if (keep > i) a.push({ start: i, skip: keep - i })
      a.push({ start: keep })
      i = keep + 1
    }
    if (end > i) a.push({ start: i, skip: end - i })
  }
  gap(0, before)
  for (let i = before; i < after; i++) a.push({ start: i })
  gap(after, n)
  return a
}

/** Optional windowing for large rectangular sheets with no merged cells.
 * Logical coordinates, range selection, clipboard and editing stay global. */
export function useSheetWindow(rows: number, cols: number, anchor: Point, jump?: Point, enabled = false) {
  const scroll = useRef<HTMLDivElement>(null)
  const [view, set] = useState({ x: 0, y: 0, w: 9, h: 10 })
  const live = enabled && rows * cols > 550
  useLayoutEffect(() => {
    const el = scroll.current
    if (!live || !el) return
    function measure() {
      if (!el) return
      const x = Math.floor(el.scrollLeft / dx),
        y = Math.floor(el.scrollTop / dy)
      const w = Math.ceil(el.clientWidth / dx),
        h = Math.ceil(el.clientHeight / dy)
      set((v) => (v.x === x && v.y === y && v.w === w && v.h === h ? v : { x, y, w, h }))
    }
    const obs = new ResizeObserver(measure)
    obs.observe(el)
    el.addEventListener('scroll', measure)
    measure()
    return () => {
      el.removeEventListener('scroll', measure)
      obs.disconnect()
    }
  }, [live, rows, cols])
  // A click in the print preview chooses an exact observation. Resolve
  // the DOM element after scrolling, when a distant cell has been mounted.
  useLayoutEffect(() => {
    const el = scroll.current
    if (!el || !jump || jump.row >= rows || jump.col >= cols) return
    const target = address(jump.row, jump.col)
    if (live) {
      el.scrollTo(
        (jump.col + 0.5) * dx + header - el.clientWidth / 2,
        (jump.row + 0.5) * dy + dy - el.clientHeight / 2,
      )
      set((v) => ({ ...v, x: Math.floor(el.scrollLeft / dx), y: Math.floor(el.scrollTop / dy) }))
    }
    const tick = requestAnimationFrame(() => {
      const input = el.querySelector<HTMLInputElement>('[data-cell="' + target + '"]')
      if (!input) return
      input.focus({ preventScroll: true })
      if (!live) input.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      input.select()
    })
    return () => cancelAnimationFrame(tick)
  }, [jump, live])
  return {
    scroll,
    live,
    dx,
    dy,
    header,
    across: partition(cols, live ? view.x : 0, live ? view.w : cols, anchor.col),
    down: partition(rows, live ? view.y : 0, live ? view.h : rows, anchor.row),
    reveal({ row, col }: Point) {
      const el = scroll.current
      if (!live || !el) return
      el.scrollTo((col + 0.5) * dx + header - el.clientWidth / 2, (row + 0.5) * dy + dy - el.clientHeight / 2)
    },
  }
}
