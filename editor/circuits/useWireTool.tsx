import { useEffect, useLayoutEffect, useMemo, useState, type MouseEvent, type RefObject } from 'react'
import type { CircuitInline, CircuitMark, CircuitPoint } from '../../src/circuits/circuit-types'
import {
  connectWire, hitWire, insertPart, rangePoints, slideWireSegment, snapPoint, wireRange,
  type WireHit, type WireRange,
} from '../../src/circuits/circuit-edit'
import { distance } from '../../src/circuits/circuit-geometry'
import { partBounds, partsAt } from '../../src/circuits/circuit-palette'
import { apply, markPath, node, round, type Change, type Document, type Tool } from '../model'
import { draw } from '../render'
import { partMovement } from '../canvas/gizmo'
import { WireMenu } from './WireMenu'
import { rangeDrag, WireGuide, WireSelectionBar } from './WireSelection'
import './wire.css'

type CanvasPoint = { clientX: number; clientY: number; shiftKey: boolean }
type Target = { id: string; mark: CircuitMark; origin: CircuitPoint }
type Menu = Target & {
  doc: Document
  hit: WireHit
  range?: WireRange
  parts: CircuitInline[]
  x: number
  y: number
}
type Props = {
  doc: Document
  hidden: Set<string>
  id: string
  focusPart?: string
  focusWire?: WireRange
  tool: Tool
  z: number
  preview: boolean
  board: RefObject<HTMLDivElement | null>
  select: (id: string, focus?: string | WireRange) => void
  editCircuit: (id: string, mark: CircuitMark, part?: string) => void
  cutWire: (id: string, range: WireRange) => void
  warn: (text: string) => void
}

export function useWireTool({
  doc,
  id,
  hidden,
  focusPart,
  focusWire,
  tool,
  z,
  preview,
  board,
  select,
  editCircuit,
  cutWire,
  warn,
}: Props) {
  const [anchor, setAnchor] = useState<CircuitPoint>()
  const [cursor, setCursor] = useState<CircuitPoint>()
  const [menu, open] = useState<Menu>()
  const [candidate, hover] = useState<CircuitInline>()
  const [removing, setRemoving] = useState(false)
  const [trim, setTrim] = useState<{ source: WireRange; range: WireRange }>()
  const [sample, setSample] = useState<{ menu: Menu; svg: string }>()
  const m = node(doc, id)
  const active =
    m?.type === 'circuit' && ![...hidden].some((h) => id === h || id.startsWith(h + '.'))
      ? (m as CircuitMark)
      : undefined
  const drawing = !!active && tool === 'wire' && !preview
  const bounds = useMemo(() => (active ? partBounds(active) : []), [active])
  const [origin, setOrigin] = useState({ x: 0, y: 0 })

  // Read the actual SVG group transform so nested and translated circuits
  // use their own coordinate system at every zoom level.
  function targetFor(el: SVGGElement, rect: DOMRect): Target | undefined {
    const layer = el.getAttribute('data-layer')!
    const mark = node(doc, layer)
    if (mark?.type !== 'circuit' || el.closest('[display="none"],[data-locked]')) return
    const group = el.querySelector<SVGGElement>(':scope > g')
    const matrix = group?.getScreenCTM()
    if (!matrix) return
    return {
      id: layer,
      mark: mark as CircuitMark,
      origin: { x: (matrix.e - rect.left) / z, y: (matrix.f - rect.top) / z },
    }
  }
  useEffect(() => {
    if (!active || !board.current) return
    const el = board.current.querySelector<SVGGElement>(`.drawing [data-layer="${id}"]`)
    const found = el && targetFor(el, board.current.getBoundingClientRect())
    setOrigin(found?.origin ?? { x: active.x ?? 0, y: active.y ?? 0 })
  }, [active, id, doc, z])
  function local(e: CanvasPoint, offset = origin) {
    const r = board.current!.getBoundingClientRect()
    return { x: round((e.clientX - r.left) / z - offset.x), y: round((e.clientY - r.top) / z - offset.y) }
  }
  function cancel() {
    setAnchor(undefined)
    setCursor(undefined)
  }
  function close() {
    open(undefined)
    hover(undefined)
    setRemoving(false)
    setSample(undefined)
  }
  useLayoutEffect(() => {
    cancel()
    close()
  }, [id, tool, preview, hidden])
  useLayoutEffect(() => {
    close()
  }, [doc, z])
  useEffect(() => {
    if (!drawing && !menu) return
    const key = (e: KeyboardEvent) => {
      if (menu || (e.target as Element).closest('input,textarea,select,[role=combobox],[role=dialog],[role=menu]'))
        return
      if ((e.key === 'Escape' || e.key === 'Enter') && anchor) {
        e.preventDefault()
        cancel()
      }
    }
    const blur = () => {
      cancel()
      close()
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', blur)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', blur)
      window.removeEventListener('resize', close)
    }
  }, [drawing, anchor, menu])
  // The live example is never committed. Keep the actual document, export,
  // history and handles unchanged until the user picks a component.
  useEffect(() => {
    if (!menu || !candidate) {
      setSample(undefined)
      return
    }
    let current = true
    const frame = requestAnimationFrame(async () => {
      try {
        const mark = insertPart(menu.mark, menu.hit, candidate)
        const result = await draw(apply(menu.doc, [[markPath(menu.id), mark]]))
        if (current) setSample({ menu, svg: result.svg })
      } catch {
        if (current) setSample(undefined)
      }
    })
    return () => {
      current = false
      cancelAnimationFrame(frame)
    }
  }, [menu, candidate])

  // Dragging a straight span slides it across its own direction. The whole
  // line moves unless the span was shortened, in which case the ends stay on
  // the original wire through short jogs.
  function slide(mark: CircuitMark, key: string, range: WireRange, line: boolean) {
    return (dx: number, dy: number): Change[] => {
      try {
        const next = slideWireSegment(mark, range, dx, dy, {line, snap: 5 / z})
        return next === mark ? [] : [[markPath(key), next]]
      } catch {
        return []
      }
    }
  }

  function rangeAt(target: Target, hit: WireHit) {
    if (
      target.id === id &&
      focusWire?.wire === hit.wire &&
      focusWire.segment === hit.segment &&
      hit.at >= focusWire.start &&
      hit.at <= focusWire.end
    ) return focusWire
    return wireRange(target.mark, hit)
  }

  function context(e: MouseEvent<HTMLDivElement>) {
    const boardEl = board.current!
    if (preview || !boardEl.contains(e.target as Element)) return
    const rect = boardEl.getBoundingClientRect()
    const groups = [...boardEl.querySelectorAll<SVGGElement>('.drawing [data-layer]')].reverse()
    for (const group of groups) {
      const target = targetFor(group, rect)
      if (!target) continue
      const hit = hitWire(target.mark, local(e, target.origin), 8 / z)
      if (!hit) continue
      e.preventDefault()
      cancel()
      warn('')
      const parts = partsAt(target.mark, hit)
      hover(undefined)
      open({
        ...target,
        doc,
        hit,
        range: rangeAt(target, hit),
        parts,
        x: rect.left + (target.origin.x + hit.x) * z,
        y: rect.top + (target.origin.y + hit.y) * z,
      })
      return
    }
    if (drawing) {
      e.preventDefault()
      cancel()
    }
  }

  function point(e: CanvasPoint, start?: CircuitPoint) {
    const p = local(e)
    const tolerance = 7 / z
    // Align to existing rows/columns for rectangular loops. Shift constrains
    // the active segment even if the pointer drifts outside the snap range.
    const align = (key: 'x' | 'y') => {
      let nearest = tolerance
      let v = p[key]
      for (const n of active!.nodes) {
        const d = Math.abs(n[key] - p[key])
        if (d < nearest) {
          nearest = d
          v = n[key]
        }
      }
      p[key] = v
    }
    align('x')
    align('y')
    if (start) {
      const dx = Math.abs(start.x - p.x),
        dy = Math.abs(start.y - p.y)
      if (e.shiftKey || Math.min(dx, dy) < tolerance) {
        if (dx < dy) p.x = start.x
        else p.y = start.y
      }
    }
    return snapPoint(active!, p, tolerance)
  }
  function press(e: CanvasPoint) {
    if (!drawing || !active || !board.current) return
    const r = board.current.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return
    const start = anchor ?? point(e)
    setAnchor(start)
    setCursor(point(e, start))
    const within = (last: CanvasPoint) =>
      point(
        {
          clientX: Math.max(r.left, Math.min(r.right, last.clientX)),
          clientY: Math.max(r.top, Math.min(r.bottom, last.clientY)),
          shiftKey: last.shiftKey,
        },
        start,
      )
    return {
      x: e.clientX,
      y: e.clientY,
      move: (_dx: number, _dy: number, event: CanvasPoint) => setCursor(within(event)),
      finish: (dx: number, dy: number, event: CanvasPoint) => {
        const dragged = Math.hypot(dx, dy) * z >= 4
        if (!anchor && !dragged) return
        const end = within(event)
        if (distance(start, end) * z < 2) {
          cancel()
          return
        }
        try {
          const joined = active.nodes.some((n) => distance(n, end) < 1e-6) || hitWire(active, end, 1e-6)
          const mark = connectWire(active, start, end)
          editCircuit(id, mark)
          setAnchor(dragged || joined ? undefined : end)
          setCursor(end)
        } catch (error) {
          warn(error instanceof Error ? error.message : String(error))
          cancel()
        }
      },
    }
  }
  function choose(part: CircuitInline) {
    if (!menu || menu.doc !== doc) return
    try {
      const mark = insertPart(menu.mark, menu.hit, part)
      editCircuit(menu.id, mark, part.id)
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e))
    }
    close()
  }
  function pick(e: MouseEvent<HTMLDivElement>) {
    if (!focusable || !board.current?.contains(e.target as Element)) return
    // The inside of a diode can be unpainted. Use its oriented bounds even
    // when the SVG reports a click on the paper behind the symbol.
    const picked = (e.target as Element).closest<SVGGElement>('[data-layer]')
    const layers = picked
      ? [picked]
      : [...board.current.querySelectorAll<SVGGElement>('.drawing [data-layer]')].reverse()
    const rect = board.current.getBoundingClientRect()
    for (const el of layers) {
      const target = targetFor(el, rect)
      if (!target) continue
      const p = local(e, target.origin)
      const zones = target.mark === active ? bounds : partBounds(target.mark)
      const b = zones.find((b) => b.contains(p, 2 / z))
      if (b) return { id: target.id, part: b.id, drag: partMovement(target.mark, target.id, b) }
      const hit = hitWire(target.mark, p, 6 / z)
      const range = hit && rangeAt(target, hit)
      if (range) {
        // A hand-trimmed span moves alone; a plain click moves the whole line.
        const auto = wireRange(target.mark, hit)
        const narrowed =
          !!auto && (Math.abs(auto.start - range.start) > 1e-6 || Math.abs(auto.end - range.end) > 1e-6)
        return { id: target.id, range, drag: slide(target.mark, target.id, range, !narrowed) }
      }
    }
  }
  function resize(e: CanvasPoint, edge: 'start' | 'end') {
    if (!active || !focusWire) return
    const drag = rangeDrag(active, focusWire, edge, z)
    if (!drag) return
    return {
      x: e.clientX,
      y: e.clientY,
      move: (dx: number, dy: number) => setTrim({ source: focusWire, range: drag(dx, dy) }),
      finish: (dx: number, dy: number) => {
        setTrim(undefined)
        if (Math.hypot(dx, dy) * z > 1) select(id, drag(dx, dy))
      },
      cancel: () => setTrim(undefined),
    }
  }
  const focusable = tool === 'select' && !preview
  const focus = focusable && focusPart && bounds.find((b) => b.id === focusPart)
  const selected =
    focusable && active && focusWire && !menu
      ? rangePoints(active, trim?.source === focusWire ? trim.range : focusWire)
      : undefined
  const highlighted = menu?.range && !candidate ? rangePoints(menu.mark, menu.range) : selected
  return {
    drawing,
    press,
    context,
    pick,
    resize,
    cancel,
    pending: !!anchor,
    isOpen: !!menu,
    sample: menu && sample?.menu === menu && candidate ? sample.svg : undefined,
    move(e: CanvasPoint) {
      if (drawing && !menu) setCursor(point(e, anchor))
    },
    leave() {
      setCursor(undefined)
    },
    selectionBar: selected && focusWire && (
      <WireSelectionBar
        points={selected}
        remove={() => cutWire(id, focusWire)}
        cancel={() => select(id)}
      />
    ),
    palette: menu && (
      <WireMenu
        x={menu.x}
        y={menu.y}
        parts={menu.parts}
        zoom={z}
        hover={hover}
        choose={choose}
        highlightDelete={setRemoving}
        range={menu.range}
        onRangeAction={(action, range) => {
          if (menu.doc !== doc) return
          if (action === 'delete') cutWire(menu.id, range)
          else select(menu.id, range)
          close()
        }}
        close={close}
      />
    ),
    guides: (
      <>
        {highlighted && (
          <WireGuide
            points={highlighted}
            origin={menu?.origin ?? origin}
            zoom={z}
            editable={!menu}
            removing={removing}
          />
        )}
        {drawing && active && (
          <g transform={`translate(${origin.x * z},${origin.y * z})`} fill="none">
            {active.nodes.map((n) => (
              <circle
                key={n.id}
                cx={n.x * z}
                cy={n.y * z}
                r={4}
                stroke="currentColor"
                strokeWidth={1.5}
              />
            ))}
            {anchor && cursor && (
              <line
                x1={anchor.x * z}
                y1={anchor.y * z}
                x2={cursor.x * z}
                y2={cursor.y * z}
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth={Math.max(1.5, (active.strokeWidth ?? 1.5) * z)}
              />
            )}
            {anchor && <circle cx={anchor.x * z} cy={anchor.y * z} r={4.5} fill="currentColor" />}
            {cursor && !menu && (
              <circle
                cx={cursor.x * z}
                cy={cursor.y * z}
                r={5}
                stroke="currentColor"
                strokeWidth={2}
              />
            )}
          </g>
        )}
        {focus && !menu && (
          <rect
            transform={`translate(${(origin.x + focus.x) * z},${(origin.y + focus.y) * z}) rotate(${focus.angle})`}
            x={-focus.rx * z - 4}
            y={-focus.ry * z - 4}
            width={focus.rx * 2 * z + 8}
            height={focus.ry * 2 * z + 8}
            rx={3}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
          />
        )}
        {menu && !candidate && (
          <circle
            cx={(menu.origin.x + menu.hit.x) * z}
            cy={(menu.origin.y + menu.hit.y) * z}
            r={6}
            fill="currentColor"
            stroke="white"
            strokeWidth={1.5}
          />
        )}
      </>
    ),
  }
}
