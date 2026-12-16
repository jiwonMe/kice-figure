import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react'

export const shortcuts = {
  select: 'V', pencil: 'P', line: 'L', rectangle: 'R', circle: 'O', eraser: 'E',
} as const
type Tool = keyof typeof shortcuts
type DrawingTool = Exclude<Tool, 'select' | 'eraser'>
type Point = { x: number; y: number }
type Stroke = { d: string; viewBox: string }
type Board = { positions: Record<string, Point>; strokes: Stroke[] }
const blank: Board = { positions: {}, strokes: [] }

// Store each path in the coordinates in which it was drawn, even across a phone rotation.
function trace(tool: DrawingTool, a: Point, b: Point, previous: string) {
  const { x, y } = b
  const start = 'M' + a.x + ' ' + a.y
  if (tool === 'pencil') return (previous || start) + 'L' + x + ' ' + y
  if (tool === 'rectangle') return start + 'H' + x + 'V' + y + 'H' + a.x + 'Z'
  const dx = x - a.x, dy = y - a.y
  if (tool === 'circle') {
    const arc = 'a' + Math.abs(dx / 2) + ' ' + Math.abs(dy / 2) + ' 0 1 0 '
    return 'M' + a.x + ' ' + (a.y + dy / 2) + arc + dx + ' 0' + arc + -dx + ' 0Z'
  }
  const scale = Math.min(0.35, 14 / Math.hypot(dx, dy))
  const wing = (side: number) =>
    'l' + (-dx + side * dy * 0.52) * scale + ' ' + (-dy - side * dx * 0.52) * scale
  const tip = x + ' ' + y
  return start + 'L' + tip + wing(1) + 'M' + tip + wing(-1)
}

function move(board: Board, id: string, centerX: number, centerY: number, area: DOMRect): Board {
  // Keep a handle on the page so no example can be lost off screen.
  const x = Math.min(area.width - 36, Math.max(36, centerX)) / area.width
  const y = Math.min(area.height - 36, Math.max(36, centerY)) / area.height
  return { ...board, positions: { ...board.positions, [id]: { x, y } } }
}

type Drag = {
  pointer: number
  area: DOMRect
  start: Point
  origin?: Point
  id?: string
  next: Board
  d: string
}

export function useSketch(visible: boolean) {
  const [tool, choose] = useState<Tool>('select')
  const [steps, setSteps] = useState([blank])
  const [index, setIndex] = useState(0)
  const [preview, show] = useState<Board>()
  const drag = useRef<Drag | undefined>(undefined)
  const dragged = useRef(false)
  const board = steps[index]
  const canUndo = index > 0, canRedo = index + 1 < steps.length
  function commit(next: Board) {
    const kept = steps.slice(Math.max(0, index - 39), index + 1)
    setSteps([...kept, next])
    setIndex(kept.length)
  }
  function cancel() {
    drag.current = undefined
    show(undefined)
  }
  function select(next: Tool) {
    cancel()
    choose(next)
  }
  function reset() {
    select('select')
    if (board !== blank) commit(blank)
  }
  function undo() {
    cancel()
    if (canUndo) setIndex(index - 1)
  }
  function redo() {
    cancel()
    if (canRedo) setIndex(index + 1)
  }

  useEffect(() => {
    if (!visible) return
    function key(event: globalThis.KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || document.querySelector('dialog[open]')) return
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return
      const key = event.key.toUpperCase()
      if (event.metaKey || event.ctrlKey) {
        if (key !== 'Z' && key !== 'Y') return
        event.preventDefault()
        if (event.shiftKey || key === 'Y') redo()
        else undo()
      } else if (key === 'ESCAPE') select('select')
      else {
        const next = (Object.keys(shortcuts) as Tool[]).find(name => shortcuts[name] === key)
        if (next) select(next)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [visible, index, steps])

  function nudge(event: KeyboardEvent<HTMLAnchorElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || drag.current) return
    const dist = event.shiftKey ? 24 : 6
    const dx = event.key === 'ArrowLeft' ? -dist : event.key === 'ArrowRight' ? dist : 0
    const dy = event.key === 'ArrowUp' ? -dist : event.key === 'ArrowDown' ? dist : 0
    if (!dx && !dy) return
    event.preventDefault()
    const link = event.currentTarget
    const area = link.parentElement!.getBoundingClientRect()
    commit(move(board, link.dataset.example!, link.offsetLeft + dx, link.offsetTop + dy, area))
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || drag.current) return
    dragged.current = false
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const target = (e.target as Element).closest('a')
    if (target && !target.dataset.example) return
    if (tool === 'select' && !target) return
    const area = e.currentTarget.getBoundingClientRect()
    const start = { x: e.clientX - area.left, y: e.clientY - area.top }
    const link = tool === 'select' && target ? target : undefined
    const origin = link && { x: link.offsetLeft, y: link.offsetTop }
    const capture = link ?? e.currentTarget
    capture.setPointerCapture(e.pointerId)
    drag.current = { pointer: e.pointerId, area, start, id: link?.dataset.example, origin, next: board, d: '' }
    if (!link) update(e)
  }
  function update(e: PointerEvent<HTMLDivElement>) {
    const g = drag.current
    if (!g || g.pointer !== e.pointerId) return
    const { area, start, id, origin } = g
    const x = Math.round(e.clientX - area.left), y = Math.round(e.clientY - area.top)
    if (tool === 'select') {
      if (!id || !origin) return
      const dx = x - start.x, dy = y - start.y
      if (!dragged.current && Math.hypot(dx, dy) < 5) return
      dragged.current = true
      g.next = move(board, id, origin.x + dx, origin.y + dy, area)
    } else if (tool === 'eraser') {
      const hit = document.elementFromPoint(e.clientX, e.clientY)?.getAttribute('data-stroke')
      if (!hit) return
      g.next = { ...board, strokes: g.next.strokes.filter((_, i) => i !== Number(hit)) }
    } else {
      g.d = trace(tool, start, { x, y }, g.d)
      const stroke = { d: g.d, viewBox: '0 0 ' + area.width + ' ' + area.height }
      g.next = { ...board, strokes: [...board.strokes, stroke] }
    }
    show(g.next)
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const g = drag.current
    if (!g || g.pointer !== e.pointerId) return
    if (tool !== 'eraser') update(e)
    if (g.next !== board) commit(g.next)
    cancel()
  }
  function abort(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer === e.pointerId) cancel()
  }

  return {
    tool, select, undo, redo, reset, canUndo, canRedo, nudge,
    sheet: preview ?? board,
    moving: preview && drag.current?.id,
    events: {
      onPointerDown: down, onPointerMove: update, onPointerUp: up,
      onLostPointerCapture: abort, onPointerCancel: abort,
      onClickCapture: (event: React.MouseEvent) => {
        if (event.detail && dragged.current) event.preventDefault()
        dragged.current = false
      },
    },
  }
}
