import { t as tr } from '../../../src/i18n/index'
import { Slider } from '@/components/ui/slider'
import { useLayoutEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react'
import { Minus, Plus, Scan } from 'lucide-react'
import { closestInk, clamp, type Ink, type PlotBox } from '../../../src/charts/digitize/ink'
import { calibrated, changeBox, type PlotScale } from '../../../src/charts/digitize/chart'
import { curvePath } from '../../../src/graphics/cubic'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import type { Tracing } from './useTracing'

const cornerNames = { tl: tr('왼쪽 위'), tr: tr('오른쪽 위'), bl: tr('왼쪽 아래'), br: tr('오른쪽 아래') }
type Corner = keyof typeof cornerNames
type Drag = { id: number; corner?: Corner; from: Point; dragging: boolean; point?: { index: number; key: string } }
const coord = (n: number) => +n.toFixed(2)
const cornerPoint = (b: PlotBox, k: Corner) => ({
  x: k[1] === 'l' ? b.left : b.right,
  y: k[0] === 't' ? b.top : b.bottom,
})

export function TraceCanvas({
  source,
  ink,
  trace,
  scale,
}: {
  source: string
  ink: Ink
  trace: Tracing
  scale?: PlotScale
}) {
  const {
    step: { box, traces, partial },
    tool,
    record,
    focused,
    focus,
    patch,
  } = trace
  const [pos, show] = useState<Point>()
  const [ghost, adjust] = useState<PlotBox>()
  const drag = useRef<Drag | undefined>(undefined)
  const view = useRef<HTMLDivElement>(null)
  const [zoom, magnify] = useState(1)
  const [size, measure] = useState(1)
  const [alpha, opacity] = useState(85)
  const { width: w, height: h } = ink
  const axes = tool === 'axes'
  const b = ghost ?? box
  const z = size * zoom
  const r = 1 / z
  const coords = pos && scale && calibrated(pos, b, scale)
  const pixels = (v: number) => v * r
  const wide = b.right - b.left,
    high = b.bottom - b.top
  useLayoutEffect(() => {
    const el = view.current!
    function resize() {
      measure(Math.max(0.05, Math.min((el.clientWidth - 40) / w, (el.clientHeight - 40) / h)))
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [w, h])
  function changeZoom(next: number) {
    const el = view.current!
    const fx = (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
      fy = (el.scrollTop + el.clientHeight / 2) / el.scrollHeight
    magnify(next)
    requestAnimationFrame(() =>
      el.scrollTo(fx * el.scrollWidth - el.clientWidth / 2, fy * el.scrollHeight - el.clientHeight / 2),
    )
  }
  function location(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const raw = {
      x: clamp(((e.clientX - rect.x) * w) / rect.width, 0, w),
      y: clamp(((e.clientY - rect.y) * h) / rect.height, 0, h),
    }
    if (axes || (tool !== 'curve' && (e.ctrlKey || e.metaKey))) return raw
    const p = closestInk(ink, raw, clamp((e.pointerType === 'touch' ? 18 : 10) / z, 3, 18), box)
    return p ?? raw
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const p = location(e),
      active = drag.current
    show(p)
    if (!active || e.pointerId !== active.id) return
    if (Math.hypot(p.x - active.from.x, p.y - active.from.y) * z >= 2) active.dragging = true
    if (active.corner) adjust(changeBox(box, active.corner, p, ink))
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    if (e.button !== 0 || drag.current) return
    const target = (e.target as Element).closest<SVGElement>('[data-corner],[data-node],[data-pick]')
    const corner = target?.dataset.corner as Corner | undefined
    const key = partial.length || e.ctrlKey || e.metaKey ? undefined : target?.dataset.pick
    const index = target?.dataset.node
    if (key) focus(key)
    if (key && index === undefined) return
    if (axes && !corner) return
    const p = location(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      id: e.pointerId,
      from: p,
      corner,
      dragging: false,
      point: key && index !== undefined ? { key, index: Number(index) } : undefined,
    }
    show(p)
  }
  function up(e: PointerEvent<SVGSVGElement>) {
    const a = drag.current
    if (!a || e.pointerId !== a.id) return
    const p = location(e)
    drag.current = undefined
    adjust(undefined)
    if (a.corner) {
      if (a.dragging) record({ box: changeBox(box, a.corner, p, ink) })
    } else if (a.point) {
      const { key, index } = a.point
      const t = traces.find((t) => t.id === key)
      if (t && a.dragging) patch(key, { knots: t.knots.map((q, j) => (j === index ? { ...q, ...p } : q)) })
      else if (t && tool !== 'points') trace.pick(p, e.shiftKey)
    } else if (tool === 'curve' || tool === 'line') {
      if (!partial.length && a.dragging && Math.hypot(a.from.x - p.x, a.from.y - p.y) * z > 12)
        trace.pick(p, e.shiftKey, a.from)
      else trace.pick(p, e.shiftKey)
    } else trace.pick(p)
    if (e.pointerType === 'touch') show(undefined)
  }
  function nudge(e: KeyboardEvent, corner: Corner) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const p = cornerPoint(box, corner)
    const d = e.shiftKey ? 10 : 1
    if (e.key === 'ArrowLeft') p.x -= d
    if (e.key === 'ArrowRight') p.x += d
    if (e.key === 'ArrowDown') p.y += d
    if (e.key === 'ArrowUp') p.y -= d
    record({ box: changeBox(box, corner, p, ink) })
  }
  const active = drag.current
  return (
    <div className="trace-viewport">
      <div className="trace-scroll" ref={view}>
        <div className="trace-center" style={{ minWidth: w * z + 40, minHeight: h * z + 40 }}>
          <svg
            className="trace-paper"
            role="group"
            aria-label={tr('원본에서 점 선택')}
            width={w * z}
            height={h * z}
            viewBox={'0 0 ' + w + ' ' + h}
            data-tool={tool}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerLeave={() => !drag.current && show(undefined)}
            onPointerCancel={() => {
              drag.current = undefined
              adjust(undefined)
              show(undefined)
            }}
            onContextMenu={(e) => {
              e.preventDefault()
              trace.cancel()
            }}
          >
            <image
              href={source}
              width={w}
              height={h}
              opacity={alpha / 100}
              preserveAspectRatio="none"
              pointerEvents="none"
            />
            {axes && (
              <path
                d={
                  'M0 0H' +
                  w +
                  'V' +
                  h +
                  'H0ZM' +
                  b.left +
                  ' ' +
                  b.top +
                  'h' +
                  wide +
                  'v' +
                  high +
                  'h' +
                  -wide +
                  'Z'
                }
                fillRule="evenodd"
                fill="#12151d45"
              />
            )}
            <g fill="none" stroke="#0a8be4" pointerEvents="none">
              <rect
                x={b.left}
                y={b.top}
                width={wide}
                height={high}
                strokeDasharray={axes || trace.step.mode === 'frame' ? undefined : pixels(4) + ' ' + pixels(4)}
                strokeWidth={pixels(1)}
                opacity={axes ? 1 : 0.5}
              />
              {trace.step.mode !== 'hidden' && (
                <path d={'M' + b.left + ',' + b.top + 'v' + high + 'h' + wide} strokeWidth={pixels(1.7)} />
              )}
            </g>
            {traces.map((t) => {
              const knots = t.knots.map((q, i) =>
                active?.dragging && active.point?.key === t.id && active.point.index === i && pos
                  ? { ...q, ...pos }
                  : q,
              )
              const hot = focused === t.id
              const color = hot ? '#097be8' : '#099688'
              return (
                <g
                  key={t.id}
                  data-pick={t.id}
                  stroke={color}
                  fill="none"
                  pointerEvents={axes ? 'none' : undefined}
                >
                  {t.method !== 'points' && (
                    <path
                      d={curvePath(knots)}
                      strokeWidth={pixels(2.4)}
                      strokeDasharray={t.dashed ? [pixels(6), pixels(4)].join(' ') : undefined}
                      pointerEvents="none"
                    />
                  )}
                  {(hot || t.method === 'points') &&
                    knots.map((q, j) => (
                      <g key={j} data-pick={t.id} data-node={j} transform={'translate(' + q.x + ' ' + q.y + ')'}>
                        <circle r={pixels(8)} fill="transparent" stroke="none" />
                        <circle
                          r={pixels(3.6)}
                          strokeWidth={pixels(1.8)}
                          fill={t.method === 'points' ? color : 'white'}
                        />
                      </g>
                    ))}
                </g>
              )
            })}
            {partial.length > 0 && (
              <g stroke="#097be8" strokeWidth={pixels(2)} fill="none" pointerEvents="none">
                {partial.length > 1 && <path d={curvePath(partial)} />}
                {pos && (
                  <line
                    x1={partial.at(-1)!.x}
                    y1={partial.at(-1)!.y}
                    x2={pos.x}
                    y2={pos.y}
                    strokeDasharray={pixels(4) + ' ' + pixels(4)}
                    strokeWidth={pixels(1.2)}
                  />
                )}
                {partial.map((q, j) => (
                  <circle key={j} cx={q.x} cy={q.y} r={pixels(j === partial.length - 1 ? 5 : 3.5)} fill="white" />
                ))}
              </g>
            )}
            {axes &&
              (Object.keys(cornerNames) as Corner[]).map((k) => {
                const q = cornerPoint(b, k),
                  a = k[0] === 't' ? 1 : -1,
                  d = k[1] === 'l' ? 1 : -1
                return (
                  <g
                    key={k}
                    data-corner={k}
                    role="button"
                    aria-label={tr('{0} 모서리', cornerNames[k])}
                    tabIndex={0}
                    onKeyDown={(e) => nudge(e, k)}
                    transform={'translate(' + q.x + ' ' + q.y + ') scale(' + r + ')'}
                    style={{ cursor: a === d ? 'nwse-resize' : 'nesw-resize' }}
                  >
                    <circle r="16" fill="transparent" />
                    <path d={'M0,' + 11 * a + 'V0H' + 11 * d} stroke="white" strokeWidth="6" fill="none" />
                    <path d={'M0,' + 11 * a + 'V0H' + 11 * d} stroke="#0587e2" strokeWidth="3" fill="none" />
                    <circle r="4" stroke="#0587e2" strokeWidth="1.5" fill="white" />
                  </g>
                )
              })}
            {pos && !axes && (
              <g
                transform={'translate(' + pos.x + ' ' + pos.y + ') scale(' + r + ')'}
                pointerEvents="none"
                fill="none"
                stroke="#087fe1"
              >
                <circle r="6.5" stroke="white" strokeWidth="3" />
                <circle r="6.5" strokeWidth="1.4" />
                <path d="M-12 0h8M4 0h8M0 -12v8M0 4v8" />
              </g>
            )}
          </svg>
        </div>
      </div>
      <div className="trace-viewbar">
        <label>
          {tr('원본')}
          <Slider
            aria-label={tr('원본 농도')}
            min={0}
            max={100}
            value={alpha}
            onValueChange={opacity}
          />
        </label>
        <output>{coords ? 'X ' + coord(coords.x) + '  Y ' + coord(coords.y) : ''}</output>
        <div>
          <button aria-label={tr('원본 축소')} disabled={zoom <= 1} onClick={() => changeZoom(zoom - 0.5)}>
            <Minus />
          </button>
          <button aria-label={tr('화면에 맞추기')} onClick={() => changeZoom(1)}>
            <Scan />
            {Math.round(zoom * 100)}%
          </button>
          <button aria-label={tr('원본 확대')} disabled={zoom >= 4} onClick={() => changeZoom(zoom + 0.5)}>
            <Plus />
          </button>
        </div>
      </div>
    </div>
  )
}
