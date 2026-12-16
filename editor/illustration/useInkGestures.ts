import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import type { BitmapPlateMark as Plate, DiagramPoint as Point, PlateNote } from '../../src/types'
import { onPage, plateGeometry } from '../../src/illustration/bitmap-geometry'
import { dragNote, insertNote, shiftNote, type GripKey } from '../../src/illustration/bitmap-edit'
import { nearbyInk } from '../../src/illustration/pixels'
import { imageCanvas } from './media'
import { nextLabel, type Ink, type Tool } from './useInk'
type Stroke = {
  p: Point
  client: Point
  ids: number[]
  index?: number
  grip?: GripKey
  clone?: boolean
  tool: Tool
  shift: boolean
  pan: Point
  pointer: number
}
type Keyboard = { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }
const box = (p: Point, q: Point) => ({
  x: Math.min(p.x, q.x),
  y: Math.min(p.y, q.y),
  width: Math.abs(p.x - q.x),
  height: Math.abs(p.y - q.y),
})
const hit = (target: EventTarget) => {
  const v = (target as Element).closest<SVGElement>('[data-note]')
  return v ? Number(v.dataset.note) : undefined
}
export function useInkGestures(s: Ink, m: Plate, z: number, origin: Point, pan: Point, slide: (p: Point) => void) {
  const stroke = useRef<Stroke | undefined>(undefined)
  const frame = useRef(0)
  // Keep movement out of the studio, layer list, history and autosave.
  const [draft, show] = useState<Plate>()
  const [area, marquee] = useState<ReturnType<typeof box>>()
  const [menu, popup] = useState<Point>()
  const [guide, mark] = useState<Point>()
  const samples = useRef<ImageData | undefined>(undefined)
  useEffect(() => {
    let live = true
    samples.current = undefined
    if (s.snap)
      imageCanvas(m.url, 1600)
        .then(({ ctx, canvas }) => {
          if (live) samples.current = ctx.getImageData(0, 0, canvas.width, canvas.height)
        })
        .catch(() => {})
    return () => {
      live = false
    }
  }, [m.url, s.snap])
  function near(p: Point, e: Keyboard, enable: boolean) {
    const data = samples.current
    if (enable && s.snap && data && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      const kx = m.width / data.width,
        ky = m.height / data.height
      const found = nearbyInk(data, p.x / kx, p.y / ky, 7 / z / kx, 7 / z / ky)
      if (found) {
        const next = { x: found.x * kx, y: found.y * ky }
        mark(next)
        return next
      }
    }
    mark(undefined)
    return p
  }
  function xy(e: ReactPointerEvent<SVGSVGElement>, board = e.currentTarget) {
    const r = board.getBoundingClientRect()
    return { x: (e.clientX - r.left - origin.x) / z, y: (e.clientY - r.top - origin.y) / z }
  }
  function reset() {
    cancelAnimationFrame(frame.current)
    stroke.current = undefined
    marquee(undefined)
    show(undefined)
    mark(undefined)
  }
  useLayoutEffect(() => {
    if (stroke.current) reset()
    return () => cancelAnimationFrame(frame.current)
  }, [m, s.view, s.tool])
  function lose(e: ReactPointerEvent<SVGSVGElement>) {
    if (stroke.current?.pointer === e.pointerId) reset()
  }
  useEffect(() => {
    const stop = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (menu || stroke.current)) {
        e.preventDefault()
        e.stopPropagation()
        popup(undefined)
        reset()
      }
    }
    const blur = () => {
      if (stroke.current) reset()
    }
    window.addEventListener('keydown', stop, true)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', stop, true)
      window.removeEventListener('blur', blur)
    }
  })
  function start(e: ReactPointerEvent<SVGSVGElement>) {
    if (e.button > 1 || stroke.current) return
    popup(undefined)
    if (s.inline !== undefined) {
      ;(document.activeElement as HTMLElement)?.blur()
      return
    }
    const tool = e.button === 1 || s.holding || s.view !== 'edit' ? 'hand' : s.tool
    const mod = e.shiftKey || e.metaKey || e.ctrlKey
    const index = tool === 'select' ? hit(e.target) : undefined
    let ids = mod ? [...s.free] : []
    let grip: GripKey | undefined
    if (index !== undefined) {
      const item = m.notes[index]
      if (!item || item.locked || item.hidden) return
      const included = s.free.includes(index)
      if (mod && included) {
        s.select(s.free.filter((i) => i !== index))
        return
      }
      ids = mod ? [...s.free, index] : included ? s.free : [index]
      const handle = (e.target as Element).closest<SVGElement>('[data-handle]')?.dataset.handle as
        | GripKey
        | undefined
      grip = ids.length === 1 && !e.altKey ? (handle ?? 'move') : 'move'
      s.select(ids)
    } else if (tool === 'select') s.select(ids)
    const p = near(xy(e), e, ['leader', 'point', 'arrow', 'line', 'dimension'].includes(tool))
    stroke.current = {
      p,
      client: { x: e.clientX, y: e.clientY },
      ids,
      index,
      grip,
      clone: e.altKey && index !== undefined && ids.length + m.notes.length <= 512,
      tool,
      shift: mod,
      pan,
      pointer: e.pointerId,
    }
    if (tool === 'hand') e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: ReactPointerEvent<SVGSVGElement>, board: SVGSVGElement, end: boolean) {
    const g = stroke.current
    if (!g) {
      if (
        !end &&
        s.view === 'edit' &&
        !s.holding &&
        ['leader', 'point', 'arrow', 'line', 'dimension'].includes(s.tool)
      )
        near(xy(e, board), e, true)
      return
    }
    if (g.pointer !== e.pointerId) return
    const { index, grip = 'move', tool, p } = g
    let dx = (e.clientX - g.client.x) / z,
      dy = (e.clientY - g.client.y) / z
    const dragged = Math.hypot(dx, dy) * z >= 3
    if (tool === 'hand') {
      slide({ x: g.pan.x + dx * z, y: g.pan.y + dy * z })
    } else if (tool !== 'select') {
      if (m.notes.length >= 512) return reset()
      const q = dragged ? near(xy(e, board), e, ['line', 'arrow', 'dimension'].includes(tool)) : p
      const newNote = insertNote(m, tool, p, q, tool === 'dimension' ? 'ℓ' : nextLabel(s), e.shiftKey)
      const next = { ...m, notes: [...m.notes, newNote] }
      if (end) {
        s.change(next, [m.notes.length])
        s.panel('layers')
        if (!s.repeat || tool === 'label') s.activate('select')
        if (tool === 'label') s.edit(m.notes.length)
      } else show(next)
    } else if (index === undefined) {
      const range = box(p, xy(e, board))
      if (dragged) {
        marquee(range)
        const selected = m.notes.flatMap((n, i) => {
          if (n.locked || n.hidden) return []
          const r = plateGeometry(m, n).bounds
          return r.x <= range.x + range.width &&
            r.x + r.width >= range.x &&
            r.y <= range.y + range.height &&
            r.y + r.height >= range.y
            ? [i]
            : []
        })
        s.select([...g.ids, ...selected])
      } else s.select(g.ids)
    } else if (dragged) {
      const n = m.notes[index]
      if (
        (grip === 'a' || grip === 'b') &&
        (n.kind === 'point' ||
          (n.kind === 'leader' && grip === 'a') ||
          ['line', 'arrow', 'dimension'].includes(n.kind))
      ) {
        const a = onPage(m, 'a' in n ? n[grip] : n)
        const target = near({ x: a.x + dx, y: a.y + dy }, e, true)
        dx = target.x - a.x
        dy = target.y - a.y
      }
      if (grip === 'move' && e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0)
      const selected = new Set(g.ids)
      const changed = (n: PlateNote) =>
        grip === 'move' ? shiftNote(m, n, dx, dy) : dragNote(m, n, grip, dx, dy, e.shiftKey)
      const notes = g.clone
        ? [...m.notes, ...g.ids.map((i) => changed(m.notes[i]))]
        : m.notes.map((n, i) => (selected.has(i) ? changed(n) : n))
      if (end) s.change({ ...m, notes }, g.clone ? g.ids.map((_, j) => m.notes.length + j) : g.ids)
      else show({ ...m, notes })
    } else if (!end) show(undefined)
    if (end) reset()
  }
  function track(e: ReactPointerEvent<SVGSVGElement>, end = false) {
    const board = e.currentTarget
    if (!stroke.current) return move(e, board, end)
    if (stroke.current.pointer !== e.pointerId) return
    cancelAnimationFrame(frame.current)
    if (end) move(e, board, true)
    else frame.current = requestAnimationFrame(() => move(e, board, false))
  }
  function context(e: ReactMouseEvent) {
    e.preventDefault()
    reset()
    if (s.tool !== 'select') {
      s.activate('select')
      return
    }
    if (s.view !== 'edit') return
    const i = hit(e.target)
    if (i === undefined || m.notes[i]?.locked) return
    if (!s.free.includes(i)) s.select([i])
    const r = (e.currentTarget as SVGElement).getBoundingClientRect()
    popup({ x: Math.min(e.clientX - r.left, r.width - 205), y: Math.min(e.clientY - r.top, r.height - 321) })
  }
  function double(e: ReactMouseEvent) {
    // Pointer capture promotes click and dblclick to the board in Chromium.
    // Re-hit the ink after release so moving a label and typing can share one target.
    const i = hit(e.target) ?? hit(document.elementFromPoint(e.clientX, e.clientY) ?? e.currentTarget)
    if (
      i !== undefined &&
      s.view === 'edit' &&
      s.tool === 'select' &&
      !m.notes[i]?.locked &&
      'text' in m.notes[i]
    ) {
      e.preventDefault()
      s.select([i])
      s.edit(i)
    }
  }
  return {
    draft,
    menu,
    popup,
    guide,
    area,
    events: {
      onPointerDown: start,
      onPointerMove: (e: ReactPointerEvent<SVGSVGElement>) => track(e),
      onPointerUp: (e: ReactPointerEvent<SVGSVGElement>) => track(e, true),
      onPointerCancel: lose,
      onLostPointerCapture: lose,
      onPointerLeave: () => {
        if (!stroke.current) mark(undefined)
      },
      onContextMenu: context,
      onDoubleClick: double,
    },
  }
}
