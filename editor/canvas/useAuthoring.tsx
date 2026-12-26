import { t } from '../../src/i18n/index'
import { outlineEdges } from '../../src/graphics/snap/outline'
import type { Boundary, Snap } from '../../src/graphics/snap/pick'
import { pointMagnet, type PointKeys as Keys } from './snapping/point'
import { PointSnapSwitch } from './snapping/PointSnapSwitch'
import { SnapOverlay, snapCaption } from './snapping/SnapOverlay'
import { extension, type PenExtension } from '../drawing/pen-extend'
import type { PenStart } from '../drawing/DrawingPins'
import type { ContourDrawingMark } from '../../src/drawing/contour-types'
import type { Document } from '../model'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { PinHint, closestPin, type Pin, type PinPair } from '../drawing/DrawingPins'
import { Check, CornerDownLeft, Undo2, X } from 'lucide-react'
import { curvePath, type CurveKnot } from '../../src/graphics/cubic'
import { closestRuler, type RulerGuide } from '../../src/drawing/ruler-guides'
import { pencilKnots, outlineMark } from '../../src/drawing/free-drawing'
import { constrainLine, shapeDraft } from '../../src/drawing/shape-transform'
import type { LayerBounds } from '../../src/workspace/layer-geometry'
import type { DiagramPoint as Point } from '../../src/graphics/diagram-types'
import type { FigureMark } from '../../src/types'
import {
  connectorTool,
  decorate,
  definitions,
  makeDrawing,
  writingTool,
  type DrawingStyle,
} from '../drawing/drawing-tools'
import { isDrawTool, round, type Tool } from '../model'
import { Badge, formatSize, GuideLines } from './GripPrimitives'
import { DrawingPreview } from '../drawing/DrawingPreview'
import type { GuideLine } from './gizmo-alignment'
import { outerSide } from '../../src/drawing/length-arc'

type Press = PointerEvent<HTMLDivElement>
type Target = Point & { lines: GuideLine[]; pin?: Pin; snap?: Snap }
type Draft = { mark: FigureMark; lines: GuideLine[]; to: Target; label: string; start?: Pin; pair?: PinPair }
const length = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y)
function constrain(p: Point, base: Point) {
  const v = constrainLine(p.x - base.x, p.y - base.y)
  return { x: round(base.x + v.x), y: round(base.y + v.y) }
}
/** Object edges, centres and prior pen anchors are magnetic in screen pixels. */
function snapToInk(
  p: Point,
  bounds: LayerBounds,
  points: Point[],
  z: number,
  keys: Keys,
  pins: Pin[],
  guides: RulerGuide[],
  snap?: Snap,
  pair = false,
): Target {
  const q = { x: round(p.x), y: round(p.y), lines: [] as GuideLine[] }
  if (keys.metaKey || keys.ctrlKey) return q
  const pin = closestPin(pins, p, z)
  if (pin && (snap?.kind !== 'intersection' || pin.end || (pair && pin.key)))
    return { x: pin.x, y: pin.y, lines: [], pin }
  if (snap) return { x: round(snap.at.x), y: round(snap.at.y), lines: [], snap }
  for (const axis of ['x', 'y'] as const) {
    const vertical = axis === 'x'
    const other = vertical ? 'y' : 'x'
    let nearest = 4 / z
    let line: GuideLine | undefined
    const visit = (v: number, cross: number) => {
      const d = Math.abs(p[axis] - v)
      if (d >= nearest) return
      nearest = d
      q[axis] = round(v)
      line = vertical ? { x: v, y: p.y, x2: v, y2: cross } : { x: p.x, y: v, x2: cross, y2: v }
    }
    for (const b of bounds.values()) {
      const span = vertical ? b.h : b.w
      const cross = Math.max(b[other], Math.min(p[other], b[other] + span))
      for (const f of [0, 0.5, 1]) visit(b[axis] + (vertical ? b.w : b.h) * f, cross)
    }
    for (const k of points) visit(k[axis], k[other])
    const hit = closestRuler(guides, axis, [p[axis]], z)
    if (hit) {
      q[axis] = hit.at
      const d = 16 / z
      line = vertical
        ? { x: hit.at, y: p.y - d, x2: hit.at, y2: p.y + d }
        : { x: p.x - d, y: hit.at, x2: p.x + d, y2: hit.at }
    }
    if (line) q.lines.push(line)
  }
  return q
}
function PenPreview({
  points,
  tip,
  hover,
  closing,
  z,
}: {
  points: CurveKnot[]
  tip?: CurveKnot
  hover?: Target
  closing?: Point
  z: number
}) {
  const path = tip ? [...points, tip] : points
  const d = curvePath(closing ? [...path, closing] : path)
  const c = path.at(-1)
  return (
    <g className="pen-preview">
      <g transform={'scale(' + z + ')'} stroke="currentColor" strokeWidth={1.5 / z} fill="none">
        <path d={d} />
        {!tip && !closing && hover && c && <path opacity={0.65} d={curvePath([c, hover])} />}
        {qControls(path, z)}
        {closing && <circle cx={closing.x} cy={closing.y} r={6 / z} fill="currentColor" />}
        {path.map((k, i) => (
          <circle key={i} cx={k.x} cy={k.y} r={3.75 / z} fill="white" />
        ))}
      </g>
      {hover && <GuideLines lines={hover.lines} z={z} />}
      {closing && <Badge x={closing.x * z} y={closing.y * z - 24} text={t('경로 닫기')} />}
    </g>
  )
}
function qControls(path: CurveKnot[], z: number) {
  return path.slice(-2).map((k, i) => (
    <g key={i}>
      {(['in', 'out'] as const).map((side) => {
        const v = k[side]
        if (!v) return null
        return (
          <g key={side}>
            <line x1={k.x} y1={k.y} x2={k.x + v.x} y2={k.y + v.y} strokeWidth={1 / z} />
            <circle cx={k.x + v.x} cy={k.y + v.y} r={3 / z} fill="currentColor" />
          </g>
        )
      })}
    </g>
  ))
}

export type PenMemory = { points: CurveKnot[]; resume?: PenExtension }
export function useAuthoring({
  memory,
  doc,
  id,
  extend,
  penFrom,
  tool,
  style,
  z,
  unit,
  bounds,
  pins,
  surfaces,
  magnetic,
  rulers,
  add,
  cancel,
}: {
  memory: { pen?: PenMemory }
  doc: Document
  id: string
  penFrom: { current: PenStart | undefined }
  extend: (key: string, m: ContourDrawingMark, layer: string) => void
  tool: Tool
  style: DrawingStyle
  z: number
  unit: number
  bounds: { current: LayerBounds }
  pins: { current: Pin[] }
  surfaces: { current: () => Boundary[] }
  magnetic: boolean
  rulers: RulerGuide[]
  add: (m: FigureMark, write: boolean, separate?: boolean, pair?: PinPair) => void
  cancel: () => void
}) {
  const restore = useRef(tool === 'pen' && !!memory.pen)
  const [resume, continuePen] = useState<PenExtension | undefined>(memory.pen?.resume)
  const [points, place] = useState<CurveKnot[]>(memory.pen?.points ?? [])
  useLayoutEffect(() => {
    memory.pen = tool === 'pen' && points.length ? { points, resume } : undefined
  }, [tool, points, resume, memory])
  const [hover, track] = useState<Target>()
  const [tip, sketch] = useState<CurveKnot>()
  const [draft, preview] = useState<Draft>()
  const [trace, sample] = useState<Point[]>([])
  const usesPoints =
    tool === 'pen' ||
    connectorTool(tool) ||
    ['rule', 'circle', 'rect', 'ellipse', 'polygon', 'star', 'triangle', 'dimension', 'angle', 'leader'].includes(
      tool,
    )
  const enabled = magnetic && usesPoints
  const connecting = connectorTool(tool) || tool === 'dimension'
  const lastHover = useRef<{ p: Point; pointerType?: string } | undefined>(undefined)
  const lastSnap = useRef<Snap | undefined>(undefined)
  const drawn = useMemo<Boundary | undefined>(() => {
    if (tool !== 'pen' || points.length < 2 || !enabled) return
    const path = curvePath(points)
    return {
      id: '@pen',
      label: t('펜 경로'),
      kind: 'line',
      path,
      edges: outlineEdges(path, 0.012 / z),
      vertices: points,
    }
  }, [tool, points, enabled, z])
  function magneticTarget(p: Point, keys: Keys, anchor?: Point) {
    if (!enabled || keys.metaKey || keys.ctrlKey) {
      lastSnap.current = undefined
      return
    }
    const all = surfaces.current()
    return (lastSnap.current = pointMagnet(drawn ? [...all, drawn] : all, p, z, keys, lastSnap.current, anchor))
  }
  function leave() {
    lastHover.current = undefined
    lastSnap.current = undefined
    track(undefined)
  }
  function clear() {
    continuePen(undefined)
    place([])
    sketch(undefined)
    leave()
    preview(undefined)
    sample([])
  }
  useEffect(() => {
    if (restore.current) {
      restore.current = false
      return
    }
    clear()
    const request = penFrom.current
    penFrom.current = undefined
    if (tool === 'pen' && request && request.layer === id) {
      const path = extension(pins.current, request, doc)
      if (path) {
        continuePen(path)
        place([path.from])
      }
    }
  }, [tool])
  useEffect(() => {
    if (resume && resume.doc !== doc) clear()
  }, [doc, resume])
  const total = points.length + (resume ? resume.stroke.knots.length - 1 : 0)
  const first = resume?.to ?? points[0]
  function finish(closed = false) {
    if (total < (closed ? 3 : 2)) return
    if (resume) {
      if (points.length > 1 || closed) extend(resume.focus, resume.change(points, closed), resume.layer)
      else cancel()
    } else add(decorate(outlineMark(points, closed, t('펜 경로'), unit), style, unit), false)
    clear()
  }
  const undo = () => {
    if (points.length <= 1) continuePen(undefined)
    place(points.slice(0, -1))
    sketch(undefined)
    track(undefined)
  }
  const close = () => {
    clear()
    cancel()
  }
  useEffect(() => {
    if (tool !== 'pen') return
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        document.querySelector('[role=dialog],[role=menu]') ||
        (e.target as Element).closest('input,textarea,select,[role=combobox],[contenteditable=true]')
      )
        return
      if (e.key === 'Escape') close()
      else if (e.key === 'Enter') finish()
      else if (
        e.key === 'Backspace' ||
        e.key === 'Delete' ||
        ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ' && points.length)
      )
        undo()
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })
  function penTarget(p: Point, keys: Keys): Target {
    const anchor = points.at(-1)
    if (total >= 3 && first && length(p, first) * z <= 8 && !keys.ctrlKey && !keys.metaKey)
      return { x: first.x, y: first.y, lines: [] }
    const snap = magneticTarget(p, keys, anchor)
    if (keys.shiftKey && anchor) return { ...(snap ? snap.at : constrain(p, anchor)), lines: [], snap }
    const q = snapToInk(p, bounds.current, points, z, keys, pins.current, rulers, snap)
    if (!points.length && !keys.altKey && q.pin?.end && q.pin.layer === id)
      q.pin = { ...q.pin, name: t('{0} · 이어 그리기', q.pin.name) }
    return q
  }
  function move(p: Point, keys: Keys) {
    lastHover.current = { p, pointerType: keys.pointerType }
    if (tool === 'pen') track(penTarget(p, keys))
    else if (enabled) {
      const q = snapToInk(
        p,
        bounds.current,
        [],
        z,
        keys,
        pins.current,
        rulers,
        magneticTarget(p, keys),
        connecting,
      )
      if (q.snap || hover?.snap || q.pin !== hover?.pin) track(q.snap || q.pin ? q : undefined)
    } else if (pins.current.length) {
      const pin = keys.ctrlKey || keys.metaKey ? undefined : closestPin(pins.current, p, z)
      if (pin !== hover?.pin) track(pin ? { ...pin, lines: [], pin } : undefined)
    }
  }
  function modifiers(e: KeyboardEvent) {
    const last = lastHover.current
    if (last && usesPoints)
      move(last.p, {
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        pointerType: last.pointerType,
      })
  }
  const nearStart = (q: Point) => total >= 3 && first && length(q, first) * z < 0.1
  function start(p: Point, e: Press) {
    if (!isDrawTool(tool)) return null
    lastHover.current = undefined
    const base = { x: e.clientX, y: e.clientY }
    if (tool === 'pen') {
      const next = penTarget(p, e)
      if (nearStart(next)) return { ...base, finish: () => finish(true) }
      if (points.length >= 2 && length(points.at(-1)!, next) * z <= 3) return { ...base, finish: () => finish() }
      const join =
        !points.length && !e.altKey && next.pin?.end && next.pin.layer === id
          ? extension(pins.current, next.pin.end, doc)
          : undefined
      const anchor = { x: next.x, y: next.y }
      function knot(dx: number, dy: number, event: Keys): CurveKnot {
        if (Math.hypot(dx, dy) * z < 2) return anchor
        const v = event.shiftKey ? constrainLine(dx, dy) : { x: dx, y: dy }
        const out = { x: round(v.x), y: round(v.y) }
        return { ...anchor, out, ...(!event.altKey && { in: { x: -out.x, y: -out.y }, smooth: true }) }
      }
      sketch(anchor)
      track(undefined)
      return {
        ...base,
        cancel: () => sketch(undefined),
        move: (dx: number, dy: number, event: Press) => sketch(knot(dx, dy, event)),
        finish: (dx: number, dy: number, event: Press) => {
          if (join) continuePen(join)
          place([...points, knot(dx, dy, event)])
          sketch(undefined)
        },
      }
    }
    if (tool === 'pencil') {
      const samples = [p]
      const append = (dx: number, dy: number) => {
        const q = { x: p.x + dx, y: p.y + dy }
        if (length(samples.at(-1)!, q) * z > 0.7) samples.push(q)
      }
      return {
        ...base,
        cancel: () => sample([]),
        move: (dx: number, dy: number) => {
          append(dx, dy)
          sample(samples.slice())
        },
        finish: (dx: number, dy: number) => {
          append(dx, dy)
          sample([])
          if (samples.length < 2) return
          const closed = samples.length > 5 && length(samples[0], samples.at(-1)!) * z < 7
          const knots = pencilKnots(samples, z, closed)
          add(decorate(outlineMark(knots, closed && knots.length >= 3, t('연필 경로'), unit), style, unit), false)
        },
      }
    }
    const origin = snapToInk(p, bounds.current, [], z, e, pins.current, rulers, magneticTarget(p, e), connecting)
    const line =
      connectorTool(tool) ||
      ['slope', 'motionArc', 'roundArc', 'swing', 'rule', 'dimension', 'angle', 'leader'].includes(tool)
    const draw = (dx: number, dy: number, event: Keys): Draft => {
      const click = Math.hypot(dx, dy) * z < 2
      const cursor = { x: p.x + dx, y: p.y + dy }
      const snap = click || (event.shiftKey && !line) ? undefined : magneticTarget(cursor, event, origin)
      const end = click
        ? origin
        : snapToInk(cursor, bounds.current, [], z, event, pins.current, rulers, snap, connecting)
      const a = origin.x,
        b = origin.y
      const slope = (tool === 'slope' || tool === 'swing') && event.shiftKey
      const theta = (Math.round((Math.atan2(end.y - b, end.x - a) * 12) / Math.PI) * Math.PI) / 12
      const len = Math.hypot(end.x - a, end.y - b)
      const [x, y, u, v] = shapeDraft(
        tool === 'rect' || tool === 'strataBox' ? 'rect' : line ? 'rule' : 'text',
        a,
        b,
        slope ? len * Math.cos(theta) : end.x - a,
        slope ? len * Math.sin(theta) : end.y - b,
        event.shiftKey && !slope,
        (event.altKey && tool === 'rule') || (event.altKey && (tool === 'rect' || tool === 'strataBox')),
      )
      const mark = makeDrawing(tool, x, y, u, v, unit, style, event.shiftKey, event.altKey)
      const arc = mark.type === 'drawingGuide' ? mark.guides?.[0] : undefined
      if (arc?.kind === 'lengthArc') {
        // Sides may be one polygon or separate strokes on other layers.
        const right = outerSide({ x, y }, { x: x + u, y: y + v }, surfaces.current(), 1.5 / z) > 0
        if (right === event.altKey) delete arc.invert
        else arc.invert = true
      }
      const label =
        mark.type === 'pendulum'
          ? t('실 {0} · 수직 기준 {1}°', formatSize(mark.length), formatSize(mark.positions[0].angle))
          : line
            ? formatSize(Math.hypot(u, v)) + ' · ' + formatSize((-Math.atan2(v, u) * 180) / Math.PI) + '°'
            : tool === 'circle'
              ? 'R ' + formatSize(Math.hypot(u, v))
              : formatSize(Math.abs(u)) + ' × ' + formatSize(Math.abs(v))
      const endPin =
        !click && (!event.shiftKey || Math.hypot(x + u - end.x, y + v - end.y) < 0.001) ? end.pin : undefined
      const pair =
        (tool === 'dimension' || connectorTool(tool)) &&
        origin.pin?.key &&
        endPin?.key &&
        endPin.layer === origin.pin.layer &&
        endPin.key !== origin.pin.key &&
        Math.hypot(u, v) >= 3 * unit
          ? { from: origin.pin, to: endPin }
          : undefined
      return {
        mark,
        label,
        to: { ...end, pin: endPin },
        start: origin.pin,
        pair,
        lines: event.shiftKey ? origin.lines : [...origin.lines, ...end.lines],
      }
    }
    let last: { dx: number; dy: number; pointerType: string } | undefined
    return {
      ...base,
      cancel: () => {
        preview(undefined)
        leave()
      },
      modifiers: (e: KeyboardEvent) => {
        if (last && usesPoints)
          preview(
            draw(last.dx, last.dy, {
              ctrlKey: e.ctrlKey,
              metaKey: e.metaKey,
              shiftKey: e.shiftKey,
              altKey: e.altKey,
              pointerType: last.pointerType,
            }),
          )
      },
      move: (dx: number, dy: number, event: Press) => {
        last = { dx, dy, pointerType: event.pointerType }
        preview(draw(dx, dy, event))
      },
      finish: (dx: number, dy: number, event: Press) => {
        preview(undefined)
        const result = draw(dx, dy, event)
        leave()
        add(result.mark, writingTool(tool), event.altKey, result.pair)
      },
    }
  }
  const snap = enabled && !tip ? (draft ? draft.to.snap : hover?.snap) : undefined
  const guides = (
    <>
      {!draft && !tip && <PinHint pin={hover?.pin} z={z} />}
      {draft && (
        <>
          <DrawingPreview mark={draft.mark} z={z} />
          <PinHint pin={draft.start} z={z} active />
          <PinHint pin={draft.to.pin} z={z} link={!!draft.pair} />
          <GuideLines z={z} lines={draft.lines} />
          <Badge kind="readout" x={draft.to.x * z + 45} y={draft.to.y * z + 26} text={draft.label} />
        </>
      )}
      {tool === 'pen' && (
        <>
          {resume && (
            <g
              className="stroke-ends"
              transform={'scale(' + z + ')'}
              stroke="#0d99ff"
              fill="white"
              strokeWidth={1.5 / z}
            >
              <circle cx={resume.to.x} cy={resume.to.y} r={5 / z} />
            </g>
          )}
          {!points.length && (
            <g
              className="stroke-ends"
              transform={'scale(' + z + ')'}
              stroke="#0d99ff"
              fill="white"
              strokeWidth={1.5 / z}
            >
              {pins.current
                .filter((p) => p.layer === id && p.end)
                .slice(0, 60)
                .map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r={4.5 / z} />
                ))}
            </g>
          )}
          <PenPreview
            points={points}
            tip={tip}
            hover={hover}
            closing={hover && nearStart(hover) ? first : undefined}
            z={z}
          />
        </>
      )}
      {snap && (
        <>
          <g transform={'scale(' + z + ')'}>
            <SnapOverlay snap={snap} z={z} />
          </g>
          <Badge kind="readout" x={snap.at.x * z} y={snap.at.y * z - 25} text={snapCaption(snap)} />
        </>
      )}
      {tool === 'pencil' && trace.length > 1 && (
        <path
          transform={'scale(' + z + ')'}
          d={curvePath(trace)}
          stroke={style.stroke}
          fill="none"
          strokeWidth={style.strokeWidth * unit}
        />
      )}
    </>
  )
  const [name, Icon, , hint] = definitions[tool]
  const bar = isDrawTool(tool) && (
    <div className="float draw-hint" data-draw={tool}>
      <Icon />
      <strong>{name}</strong>
      {tool === 'pen' && points.length ? (
        <>
          <span>
            {t('{0}{1}개 점', resume ? t('이어 그리기 · ') : '', total)}
          </span>
          <button data-ui-hint="" aria-label={t('마지막 점 취소 (Backspace)')} onClick={undo}>
            <Undo2 />
          </button>
          <button disabled={total < 3} onClick={() => finish(true)}>
            {t('경로 닫기')}
          </button>
          <button disabled={total < 2} onClick={() => finish()}>
            <Check />
            {t('완료')}
            <CornerDownLeft />
          </button>
        </>
      ) : (
        <span>{hint}</span>
      )}
      {usesPoints && <PointSnapSwitch />}
      <button data-ui-hint="" aria-label={t('그리기 취소 (Esc)')} onClick={close}>
        <X />
      </button>
    </div>
  )
  return { start, move, bar, guides, leave, modifiers, magnetic: enabled, finish, close, points }
}
