import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import {
  MousePointer2,
  Hand,
  Type,
  Square,
  Circle,
  Minus,
  Frame,
  Maximize,
  Plus,
  Slash,
  ChevronDown,
  Grid2X2,
  Scan,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './components/ui/dropdown-menu'
import { QuickInsert } from './Insert'
import type { Insert } from './objects'
import { gizmo, movement, type Drag } from './gizmo'
import { drawingElement, positionMaps, type Drawing } from './render'
import { mapPreview, type MapMark } from './map-preview'
import type { MapDraft } from './useMapEdit'
import { node, round, primitive, type Document, type Tool, type Update } from './model'

const tools = [
  ['select', MousePointer2, '선택 (V)'],
  ['pan', Hand, '이동 (H)'],
  ['rect', Square, '사각형 (R)'],
  ['circle', Circle, '원 (O)'],
  ['rule', Slash, '선 (L)'],
  ['text', Type, '텍스트 (T)'],
] as const
interface StageProps {
  doc: Document
  drawing: Drawing
  id: string
  select: (id: string) => void
  hidden: Set<string>
  update: Update
  mapDraft?: MapDraft
  placeMap: (id: string, x: number, y: number, key: string) => void
  tool: Tool
  setTool: (t: Tool) => void
  preview: boolean
  add: (mark: ReturnType<typeof primitive>) => void
  more: () => void
  insert: Insert
}
type Gesture = {
  x: number
  y: number
  move?: (dx: number, dy: number) => void
  finish?: (dx: number, dy: number) => void
  cancel?: () => void
}
export function Stage({
  doc,
  drawing,
  id,
  select,
  hidden,
  update,
  mapDraft,
  placeMap,
  tool,
  setTool,
  preview,
  add,
  insert,
  more,
}: StageProps) {
  const board = useRef<HTMLDivElement>(null),
    guides = useRef<SVGSVGElement>(null)
  const host = useRef<HTMLDivElement>(null),
    layer = useRef<HTMLDivElement>(null),
    gesture = useRef<Gesture | null>(null)
  const [space, setSpace] = useState(false),
    [grid, toggle] = useState(true)
  const [viewport, resize] = useState({ w: 0, h: 0 }),
    [zoom, setZoom] = useState<number | null>(null),
    [pan, move] = useState({ x: 0, y: 0 })
  const [selection, show] = useState<ReturnType<typeof gizmo>>({ boxes: [], handles: [] })
  const [draft, sketch] = useState<number[]>()
  const { width, height } = drawing
  const fit = Math.min((viewport.w * 0.86) / width, (viewport.h - 175) / height, 2.4)
  const z = Math.max(0.05, zoom ?? fit)
  const w = width * z,
    h = height * z
  const svg = useMemo(() => drawingElement(drawing.svg, hidden), [drawing.svg, hidden])
  function reset() {
    setZoom(null)
    move({ x: 0, y: 0 })
  }
  function magnify(factor: number, x = 0, y = 0) {
    const next = Math.max(0.05, Math.min(10, z * factor))
    setZoom(next)
    move({ x: x + ((pan.x - x) * next) / z, y: y + ((pan.y - y) * next) / z })
  }
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    )
    observer.observe(host.current!)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    layer.current!.replaceChildren(svg)
  }, [svg])
  useLayoutEffect(() => positionMaps(svg, drawing.positions), [svg, drawing.positions])
  const liveMap = useMemo(() => {
    const m = node(doc, id)
    if (m?.type === 'worldMap' || m?.type === 'koreaMap') return mapPreview(svg, id, m as MapMark)
  }, [svg, doc, id])
  useLayoutEffect(() => () => liveMap?.clear(), [liveMap])
  useLayoutEffect(() => {
    if (mapDraft) liveMap?.show(node(mapDraft.doc, id) as MapMark, mapDraft.moveOnly)
    else liveMap?.clear()
    const measure = () => show(gizmo(mapDraft?.doc ?? doc, id, drawing, svg, z, mapDraft?.source))
    measure()
    document.fonts.addEventListener('loadingdone', measure)
    return () => document.fonts.removeEventListener('loadingdone', measure)
  }, [doc, id, drawing, svg, z, liveMap, mapDraft])
  useEffect(() => {
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      if (gesture.current) return
      const rect = host.current!.getBoundingClientRect()
      magnify(
        Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)),
        e.clientX - rect.left - rect.width / 2,
        e.clientY - rect.top - rect.height / 2 + 14,
      )
    }
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target as Element).closest('input,textarea,button,[role=dialog]')) {
        e.preventDefault()
        setSpace(e.type === 'keydown')
      }
      if (e.type === 'keyup') setSpace(false)
    }
    const el = host.current!
    el.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    return () => {
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
    }
  })
  // A gesture retains its original coordinates, but edits the latest frame
  // (selection can change on pointerdown, before the first pointermove).
  const commit = useRef(update)
  useLayoutEffect(() => {
    commit.current = update
  }, [update])
  function cancelGesture() {
    gesture.current?.cancel?.()
    gesture.current = null
    sketch(undefined)
  }
  useLayoutEffect(() => {
    window.addEventListener('blur', cancelGesture)
    return () => {
      window.removeEventListener('blur', cancelGesture)
      // Non-map handles redraw the document on every sample and must keep
      // their pointer capture across renders. Only transient translations
      // depend on the exact DOM nodes that were present at pointerdown.
      if (gesture.current?.cancel) {
        gesture.current.cancel()
        gesture.current = null
      }
    }
  }, [svg, doc, z, tool, preview])
  function start(e: PointerEvent<HTMLDivElement>) {
    if (
      gesture.current ||
      !e.isPrimary ||
      e.button === 2 ||
      (e.target as Element).closest('button,[data-slot]')
    )
      return
    e.preventDefault()
    ;(document.activeElement as HTMLElement)?.blur()
    const el = e.target as Element,
      x = e.clientX,
      y = e.clientY
    e.currentTarget.setPointerCapture(e.pointerId)
    if (tool === 'pan' || space || preview || e.button === 1) {
      const element = board.current!
      const cancel = () => {
        element.style.removeProperty('translate')
        element.style.removeProperty('will-change')
      }
      element.style.willChange = 'translate'
      gesture.current = {
        x,
        y,
        cancel,
        move: (dx, dy) => {
          element.style.translate = `${dx * z}px ${dy * z}px`
        },
        finish: (dx, dy) => {
          cancel()
          move({ x: pan.x + dx * z, y: pan.y + dy * z })
        },
      }
      return
    }
    if (tool !== 'select') {
      if (!svg.contains(el)) return
      const r = svg.getBoundingClientRect()
      const a = round((x - r.x) / z),
        b = round((y - r.y) / z)
      gesture.current = {
        x,
        y,
        move: (dx, dy) => sketch([a, b, dx, dy]),
        finish: (dx, dy) => {
          sketch(undefined)
          add(primitive(tool, a, b, dx, dy))
        },
      }
      return
    }
    const index = el.getAttribute('data-handle')
    let drag: Drag | undefined
    let key = id
    if (index !== null) drag = selection.handles[+index]?.drag
    else {
      const picked = el.closest('[data-layer]')?.getAttribute('data-layer') ?? ''
      key = id && picked.startsWith(id + '.') && e.shiftKey ? id : picked
      if (key !== id) select(key)
      drag = movement(doc, key)
    }
    const token = 'drag' + e.timeStamp
    if (drag) {
      const move = (dx: number, dy: number) => commit.current(drag(dx, dy), token)
      const target = node(doc, key)
      const map = target?.type === 'worldMap' || target?.type === 'koreaMap'
      if (map && index === null) {
        // This is a rigid translation. Keep the drawing and handles on their
        // own composited layers; no React update, geometry reads or draft per sample.
        const groups = Array.from(svg.querySelectorAll<SVGGElement>(`[data-layer="${key}"] > g`))
        const gizmo = guides.current!
        const nodes = [...groups, gizmo]
        for (const n of nodes) n.style.willChange = 'transform, translate'
        const cancel = () => {
          for (const n of nodes) {
            n.style.removeProperty('translate')
            n.style.removeProperty('will-change')
          }
        }
        gesture.current = {
          x,
          y,
          cancel,
          move: (dx, dy) => {
            for (const group of groups) group.style.translate = `${dx}px ${dy}px`
            gizmo.style.translate = `${dx * z}px ${dy * z}px`
          },
          finish: (dx, dy) => {
            cancel()
            if (Math.hypot(dx, dy) * z > 1) placeMap(key, round(target.x + dx), round(target.y + dy), token)
          },
        }
        return
      }
      let moved = false
      gesture.current = {
        x,
        y,
        move: (dx, dy) => {
          moved = true
          move(dx, dy)
        },
        finish: (dx, dy) => {
          if (map && (moved || Math.hypot(dx, dy) * z > 1)) move(dx, dy)
        },
      }
    }
  }
  function track(e: PointerEvent<HTMLDivElement>, end = false) {
    const g = gesture.current
    if (!g || !e.isPrimary) return
    const dx = round((e.clientX - g.x) / z),
      dy = round((e.clientY - g.y) / z)
    if (end) {
      gesture.current = null
      g.finish?.(dx, dy)
    } else if (g.cancel || Math.hypot(dx, dy) * z > 1) g.move?.(dx, dy)
  }
  const cursor = space || preview || tool === 'pan' ? 'grab' : tool === 'select' ? 'default' : 'crosshair'
  return (
    <div
      ref={host}
      className={'stage ' + (grid && !preview ? 'dots' : '')}
      onPointerDown={start}
      onPointerMove={(e) => track(e)}
      onPointerUp={(e) => track(e, true)}
      onPointerCancel={cancelGesture}
      onLostPointerCapture={(e) => {
        if (e.target === e.currentTarget && gesture.current) cancelGesture()
      }}
      style={{ cursor }}
    >
      <div
        ref={board}
        className="board"
        style={{ width: w, height: h, marginLeft: pan.x, marginTop: pan.y - 14 }}
      >
        {!preview && (
          <button className="board-label" onClick={() => select('')}>
            <Frame />
            아트보드 1
            <span>
              {width} × {height}
            </span>
          </button>
        )}
        <div className="drawing" ref={layer} />
        {!preview && tool === 'select' && !space && !doc.marks?.length && w >= 240 && h >= 128 && (
          <QuickInsert insert={insert} more={more} />
        )}
        {!preview && (
          <svg ref={guides} className="gizmo" width={w} height={h}>
            {tool === 'select' &&
              selection.boxes.map(({ x, y, w, h }, i) => (
                <rect
                  key={i}
                  x={x * z}
                  y={y * z}
                  width={w * z}
                  height={h * z}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.5}
                />
              ))}
            {tool === 'select' &&
              selection.handles.map(({ x, y, label, cursor }, i) => (
                <rect
                  key={i}
                  data-handle={i}
                  x={x * z - 3.5}
                  y={y * z - 3.5}
                  rx={0.5}
                  width={7}
                  height={7}
                  fill="white"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  style={{ cursor, pointerEvents: 'all' }}
                >
                  <title>{label}</title>
                </rect>
              ))}
            {draft && (
              <g transform={`translate(${draft[0] * z},${draft[1] * z})`} fill="none" stroke="currentColor">
                {tool === 'rule' ? (
                  <line x2={draft[2] * z} y2={draft[3] * z} />
                ) : tool === 'circle' ? (
                  <circle r={Math.hypot(draft[2], draft[3]) * z} />
                ) : (
                  <rect
                    x={Math.min(0, draft[2] * z)}
                    y={Math.min(0, draft[3] * z)}
                    width={Math.abs(draft[2] * z)}
                    height={Math.abs(draft[3] * z)}
                  />
                )}
              </g>
            )}
          </svg>
        )}
      </div>
      <div className="zoom float">
        <button title="축소" onClick={() => magnify(0.8)}>
          <Minus />
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger>
            {Math.round(z * 100)}%<ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {[0.5, 1, 1.5, 2, 3].map((v) => (
              <DropdownMenuItem key={v} onSelect={() => magnify(v / z)}>
                {v * 100}%
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem onSelect={reset}>
              <Scan />
              화면에 맞추기
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <button title="확대" onClick={() => magnify(1.25)}>
          <Plus />
        </button>
        <i />
        <button title="화면에 맞추기" onClick={reset}>
          <Maximize />
        </button>
      </div>
      {!preview && (
        <div className="tools float">
          {tools.map(([key, Icon, name]) => (
            <button
              key={key}
              className={tool === key ? 'active' : ''}
              title={name}
              aria-label={name}
              onClick={() => setTool(key)}
            >
              <Icon />
            </button>
          ))}
          <i />
          <button
            className="insert-trigger"
            title="오브젝트 추가 (I)"
            aria-label="오브젝트 추가"
            onClick={more}
          >
            <Plus />
            <span>추가</span>
          </button>
          <button title="격자 표시 전환" onClick={() => toggle(!grid)}>
            <Grid2X2 />
          </button>
        </div>
      )}
    </div>
  )
}
