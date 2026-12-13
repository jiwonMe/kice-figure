import { useState, useLayoutEffect, useEffect, useRef, type PointerEvent } from 'react'
import {
  ChartLine,
  ChartSpline,
  ChartScatter,
  ClipboardPaste,
  Check,
  X,
  Undo2,
  CircleDot,
  Minus,
} from 'lucide-react'
import { signalAxes } from '../src/signal-scales'
import { curvePath } from '../src/cubic'
import { addPlotSeries, plotKnots, readCoordinates, plotSnap, type PlotMethod } from '../src/plot-compose'
import type { SignalPlotMark } from '../src/signal-types'
import type { DiagramPoint as Point } from '../src/diagram-types'
import { node, type Document } from './model'
import { Badge } from './GripPrimitives'
import './plot-ink.css'

const methods = [
  ['line', ChartLine, '꺾은선'],
  ['smooth', ChartSpline, '곡선'],
  ['points', ChartScatter, '점 찍기'],
] as const
type Draft = {
  method: PlotMethod
  source: SignalPlotMark
  points: Point[]
  dot: boolean
  dashed: boolean
  table?: string
}
type Press = PointerEvent<HTMLDivElement>
type Origin = Point & { source: SVGSVGElement; id: string }
const display = (x: number) => Number(x.toPrecision(5))
const minimum = (method: PlotMethod) => (method === 'points' ? 1 : 2)

function PlotPreview({
  origin,
  m,
  draft,
  hover,
  z,
}: {
  origin: Point
  m: SignalPlotMark
  draft: Draft
  hover?: Point
  z: number
}) {
  const { project, map, vector, x0, y0 } = signalAxes(m).view()
  const { method, dot, dashed, points } = draft
  const cursor = hover && map(hover)
  const target = cursor && hover && { a: project(hover.x, y0), b: project(x0, hover.y) }
  const data = hover ? [...points, hover] : points
  const path = plotKnots(data, method).map((k) => ({
    ...map(k),
    in: k.in && vector(k.in),
    out: k.out && vector(k.out),
  }))
  const radius = Math.max(3, (m.fontSize ?? 22) * 0.15 * z) / z
  return (
    <g className="plot-guide">
      <g
        transform={'scale(' + z + ') translate(' + origin.x + ' ' + origin.y + ')'}
        stroke="currentColor"
        fill="none"
      >
        {cursor && target && (
          <path
            d={
              'M' +
              target.a.x +
              ',' +
              target.a.y +
              'L' +
              cursor.x +
              ',' +
              cursor.y +
              'L' +
              target.b.x +
              ',' +
              target.b.y
            }
            strokeWidth={1 / z}
            strokeDasharray={3 / z + ' ' + 3 / z}
          />
        )}
        {method !== 'points' && path.length > 1 && (
          <path
            d={curvePath(path)}
            strokeWidth={Math.max(1.3 / z, m.strokeWidth ?? 2)}
            strokeDasharray={dashed ? '6 4' : undefined}
          />
        )}
        {path.map(({ x, y }, i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={dot || method === 'points' ? radius : 3.5 / z}
            strokeWidth={1.5 / z}
            fill={i === points.length || (!dot && method !== 'points') ? 'white' : 'currentColor'}
          />
        ))}
        {cursor && <circle cx={cursor.x} cy={cursor.y} r={8 / z} strokeWidth={1 / z} opacity=".6" />}
      </g>
      {cursor && hover && (
        <Badge
          x={(cursor.x + origin.x) * z}
          y={(cursor.y + origin.y) * z - 25}
          kind="readout"
          text={display(hover.x) + ' , ' + display(hover.y)}
        />
      )}
    </g>
  )
}

export function usePlotInk({
  doc,
  id,
  svg,
  z,
  enabled,
  editPart,
  warn,
}: {
  doc: Document
  id: string
  svg: SVGSVGElement
  z: number
  enabled: boolean
  editPart: (part: string, m: SignalPlotMark) => void
  warn: (message: string) => void
}) {
  const mark = enabled && id ? node(doc, id) : undefined
  const m = mark?.type === 'signalPlot' ? (mark as SignalPlotMark) : undefined
  const [origin, locate] = useState<Origin>()
  const [saved, write] = useState<Draft>()
  const [hover, show] = useState<Point>()
  const last = useRef(0)
  const [error, report] = useState('')
  useLayoutEffect(() => {
    if (!m) return
    const g = svg.querySelector<SVGGElement>('[data-layer="' + id + '"]')
    const matrix = g?.getScreenCTM(),
      rect = svg.getBoundingClientRect()
    if (g?.getClientRects().length && matrix)
      locate({ source: svg, id, x: m.x + (matrix.e - rect.left) / z, y: m.y + (matrix.f - rect.top) / z })
    else locate(undefined)
  }, [svg, m, id, z])
  const visible = !!m && origin?.source === svg && origin?.id === id
  const draft = m && saved?.source === m ? saved : undefined
  const table = draft?.table
  const drawing = !!draft && table === undefined
  function close() {
    write(undefined)
    report('')
    show(undefined)
    last.current = 0
  }
  useEffect(() => {
    close()
  }, [m, id])
  function begin(method: PlotMethod, table?: string) {
    if (!m) return
    last.current = 0
    report('')
    show(undefined)
    write({ source: m, method, table, dot: method === 'line', dashed: false, points: [] })
  }
  function undo() {
    if (!draft) return
    last.current = 0
    write({ ...draft, points: draft.points.slice(0, -1) })
  }
  function finish() {
    if (!draft || !m) return
    try {
      const { method, dot, dashed } = draft
      const points = table === undefined ? draft.points : readCoordinates(table)
      const { part, mark } = addPlotSeries(m, points, method, {
        dot,
        dashed,
        stroke: '#111111',
        width: m.strokeWidth ?? 2,
        radius: +((m.fontSize ?? 22) * 0.15).toFixed(3),
      })
      editPart(part, mark)
      close()
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (table !== undefined) report(message)
      else warn(message)
    }
  }
  function sample(e: Press) {
    if (!m || !origin || !draft) return
    const r = svg.getBoundingClientRect()
    const p = { x: (e.clientX - r.left) / z - origin.x, y: (e.clientY - r.top) / z - origin.y }
    return plotSnap(m, p, z, e.ctrlKey || e.metaKey, e.shiftKey, draft.points.at(-1))
  }
  function track(e: Press) {
    if (drawing) show(sample(e))
  }
  function start(e: Press) {
    if (!drawing || !draft || !m || !visible) return
    const r = svg.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return
    track(e)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: () => show(undefined),
      move: (_: number, __: number, p: Press) => track(p),
      finish: (_: number, __: number, event: Press) => {
        const next = sample(event),
          prev = draft.points.at(-1)
        if (!next) return
        if (prev) {
          const { map } = signalAxes(m).view(),
            a = map(prev),
            b = map(next)
          if (
            Math.hypot(a.x - b.x, a.y - b.y) * z < 4 &&
            event.timeStamp - last.current < 470 &&
            draft.points.length >= minimum(draft.method)
          ) {
            finish()
            return
          }
          if (prev.x === next.x && prev.y === next.y) return
        }
        last.current = event.timeStamp
        show(undefined)
        write({ ...draft, points: [...draft.points, next] })
      },
    }
  }
  useEffect(() => {
    if (!draft) return
    const keyboard = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || (e.target as Element).closest('[role=menu],[role=dialog]')) return
      const mod = e.ctrlKey || e.metaKey
      if (e.key === 'Escape') close()
      else if (e.key === 'Enter' && (mod || drawing)) finish()
      else if (!drawing || (e.target as Element).closest('textarea,input,select,[contenteditable=true]')) return
      else if (e.key === 'Backspace' || e.key === 'Delete' || (mod && e.code === 'KeyZ')) undo()
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', keyboard, true)
    return () => window.removeEventListener('keydown', keyboard, true)
  })
  if (!visible) return { active: false, start, track, leave: () => show(undefined), finish }
  const toggles = draft && draft.method !== 'points' && (
    <>
      <button
        aria-label="점 표시"
        aria-pressed={draft.dot}
        title="점 표시"
        onClick={() => write({ ...draft, dot: !draft.dot })}
      >
        <CircleDot />
      </button>
      <button
        aria-label="점선으로 연결"
        aria-pressed={draft.dashed}
        title="점선으로 연결"
        onClick={() => write({ ...draft, dashed: !draft.dashed })}
      >
        <Minus strokeDasharray="3 2" />
      </button>
    </>
  )
  const choices = methods.map(([method, Icon, label]) => (
    <button
      key={method}
      aria-label={method === 'points' ? label : label + ' 그리기'}
      title={method === 'points' ? label : label + ' 그리기'}
      aria-pressed={draft?.method === method}
      onClick={() => (draft ? write({ ...draft, method }) : begin(method))}
    >
      <Icon />
      <span>{label}</span>
    </button>
  ))
  const cancel = (
    <button aria-label="그래프 그리기 취소" title="취소 (Esc)" onClick={close}>
      <X />
    </button>
  )
  const done = (
    <button
      aria-label="그래프에 추가"
      className="plot-submit"
      title={drawing ? '추가 (Enter)' : '추가 (Ctrl / ⌘ + Enter)'}
      disabled={drawing && draft!.points.length < minimum(draft!.method)}
      onClick={finish}
    >
      <Check />
      <span>추가</span>
    </button>
  )
  const bar = (
    <div
      className="float plot-ink"
      data-slot="plot-ink"
      data-paste={table !== undefined || undefined}
      role="group"
      aria-label="그래프에 그리기"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {!draft ? (
        <div className="plot-ink-row">
          <b>그래프에 추가</b>
          {choices}
          <i />
          <button title="좌표 붙여넣기" aria-label="좌표 붙여넣기" onClick={() => begin('line', '')}>
            <ClipboardPaste />
            <span>좌표 붙여넣기</span>
          </button>
        </div>
      ) : table !== undefined ? (
        <>
          <div className="plot-ink-row">
            <strong>좌표 붙여넣기</strong>
            {cancel}
          </div>
          <p>X와 Y 두 열을 복사해 붙여넣으세요. 탭, 공백, 쉼표로 구분할 수 있습니다.</p>
          <textarea
            autoFocus
            aria-label="좌표 두 열"
            placeholder={'X\tY\n1\t3\n2\t6'}
            value={table}
            onChange={(e) => {
              write({ ...draft, table: e.target.value })
              report('')
            }}
          />
          {error && <p role="alert">{error}</p>}
          <div className="plot-ink-row">
            {choices}
            {toggles}
            {done}
          </div>
        </>
      ) : (
        <>
          <div className="plot-ink-row">
            {choices}
            <i />
            {toggles}
            <b>{draft.points.length}점</b>
            <button
              disabled={!draft.points.length}
              title="마지막 점 취소 (Backspace)"
              aria-label="마지막 점 취소"
              onClick={undo}
            >
              <Undo2 />
            </button>
            {cancel}
            {done}
          </div>
          <small>좌표를 클릭 · Shift 수평/수직 · Ctrl/⌘ 자유 배치 · 더블클릭 또는 Enter로 추가</small>
        </>
      )}
    </div>
  )
  return {
    active: !!draft,
    start,
    track,
    leave: () => show(undefined),
    finish,
    bar,
    guides: draft && drawing && <PlotPreview m={m} origin={origin} z={z} draft={draft} hover={hover} />,
  }
}
