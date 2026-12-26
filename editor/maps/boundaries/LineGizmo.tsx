import { t as tr } from '../../../src/i18n/index'
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { measureOf, type BoundaryHandle } from '../../../src/maps/boundaries/edit'
import type { MapPoint } from '../../../src/maps/map-edit'
import type { Studio } from '../useMapStudio'

type Motion = { kind: BoundaryHandle; pointer: number; x: number; y: number; unit: number; delta: number }
const captions: Record<BoundaryHandle, string> = {
  width: tr('굵기'),
  length: tr('선 길이'),
  gap: tr('간격'),
  phase: tr('시작 위치'),
  casing: tr('테두리'),
}
type Props = {
  s: Studio
  at?: MapPoint
  u: number
  controls?: Pick<Studio['border'], 'caption' | 'edges' | 'ink' | 'start' | 'move' | 'finish' | 'clear' | 'nudge'>
}
const clip = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

type Bounds = { left: number; top: number; right: number; bottom: number }
function dock({ left, top, right, bottom }: Bounds, x: number, y: number, w: number, h: number) {
  // Prefer unused margins outside the paper. Keep nearby crossings clear even when
  // fitting a portrait map into a short viewport without an empty margin.
  const horizontal = clip(x - 80, left + 6, right - 166)
  const vertical = clip(y - 33, top + 7, bottom - 73)
  if ((y < h / 2 || bottom - h < 82) && top <= -82) return { x: horizontal, y: -76 }
  if (bottom - h >= 82) return { x: horizontal, y: h + 10 }
  if ((x < w / 2 || right - w < 176) && left <= -176) return { x: -170, y: vertical }
  if (right - w >= 176) return { x: w + 10, y: vertical }
  return { x: horizontal, y: y > (top + bottom) / 2 ? top + 7 : bottom - 73 }
}

export function LineGizmo({ s, at, u, controls }: Props) {
  const tool = controls ?? s.border
  const ink = tool.ink!
  const p = useRef<Motion | undefined>(undefined)
  const [help, show] = useState<BoundaryHandle>()
  const x = (at?.x ?? s.m.width / 2) / u,
    y = (at?.y ?? 0) / u
  const w = s.m.width / u,
    h = s.m.height / u
  const gesture = p.current
  const grip = gesture && s.cancelDrag.current ? gesture.kind : help
  const dash = ink.dash
  const pitch = (dash[0] ?? 0) + (dash[1] ?? dash[0] ?? 0)
  const unit = Math.min(14, 80 / Math.max(1, pitch), 14 / Math.max(ink.strokeWidth, 1))
  const root = useRef<SVGGElement>(null)
  const [bounds, resize] = useState<Bounds>()
  const [pin, place] = useState<MapPoint>()
  const grab = useRef<{ id: number; dx: number; dy: number } | undefined>(undefined)
  useLayoutEffect(() => {
    const sheet = root.current?.ownerSVGElement
    const space = sheet?.closest('.ms-fit')
    if (!space || !sheet) return
    const read = () => {
      const box = space.getBoundingClientRect()
      const paper = sheet.getBoundingClientRect()
      resize({
        left: box.left - paper.x,
        top: box.top - paper.y,
        right: box.right - paper.x,
        bottom: box.bottom - paper.y,
      })
    }
    read()
    const observer = new ResizeObserver(read)
    observer.observe(space)
    observer.observe(sheet)
    return () => observer.disconnect()
  }, [u])
  const frame = bounds ?? { left: 0, top: 0, right: w, bottom: h }
  const suggested = dock(frame, x, y, w, h)
  const left = pin ? clip(pin.x, frame.left + 5, frame.right - 165) : suggested.x
  const top = pin ? clip(pin.y, frame.top + 5, frame.bottom - 71) : suggested.y
  const endX = clip(x, left + 5, left + 155)
  const endY = clip(y, top + 5, top + 61)
  const mid = 39
  const weight = Math.min(16, Math.max(1, ink.strokeWidth * unit))
  const start = 14
  const first = start + Math.max(10, (dash[0] ?? 0) * unit)
  const second = first + Math.max(14, (dash[1] ?? dash[0] ?? 0) * unit)
  const label = grip
    ? captions[grip] + ' ' + +measureOf(grip, ink).toFixed(2)
    : tr('굵기 {0}', +ink.strokeWidth.toFixed(2))
  function down(kind: BoundaryHandle, e: PointerEvent<SVGGElement>) {
    if (e.button !== 0 || !e.isPrimary) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.ownerSVGElement?.focus({ preventScroll: true })
    p.current = { kind, pointer: e.pointerId, x: e.clientX, y: e.clientY, delta: 0, unit }
    show(kind)
    tool.start(kind)
  }
  function move(e: PointerEvent<SVGGElement>) {
    const q = p.current
    if (!q || e.pointerId !== q.pointer || !s.cancelDrag.current) return
    e.stopPropagation()
    const width = q.kind === 'width' || q.kind === 'casing'
    const diff = width ? q.y - e.clientY : e.clientX - q.x
    if (!q.delta && Math.abs(diff) < 1.5) return
    q.delta = diff / (width ? 18 : Math.max(4, q.unit))
    tool.move(q.delta, e.shiftKey)
  }
  function up(e: PointerEvent<SVGGElement>) {
    if (p.current?.pointer !== e.pointerId) return
    e.stopPropagation()
    move(e)
    p.current = undefined
    show(undefined)
    if (s.cancelDrag.current) tool.finish()
  }
  function handle(kind: BoundaryHandle, x: number, y: number) {
    const vertical = kind === 'width' || kind === 'casing'
    const text = tr('{0} {1} 조절', (tool.edges.length ? s.border.category : tool.caption), captions[kind])
    return (
      <g
        transform={'translate(' + x + ' ' + y + ')'}
        key={kind}
        className="mb-grab"
        data-knob={kind}
        data-engaged={grip === kind || undefined}
        role="slider"
        tabIndex={0}
        aria-label={text}
        aria-valuenow={measureOf(kind, ink)}
        aria-valuemin={kind === 'phase' ? -1000 : 0}
        aria-valuemax={vertical ? 32 : 1000}
        aria-orientation={vertical ? 'vertical' : 'horizontal'}
        style={{ cursor: vertical ? 'ns-resize' : 'ew-resize' }}
        onPointerDown={(e) => down(kind, e)}
        onPointerMove={move}
        onPointerUp={up}
        onPointerEnter={() => show(kind)}
        onPointerLeave={() => {
          if (!p.current) show(undefined)
        }}
        onPointerCancel={() => {
          p.current = undefined
          show(undefined)
          tool.clear()
        }}
        onKeyDown={(e) => {
          if (!e.key.startsWith('Arrow')) return
          e.preventDefault()
          e.stopPropagation()
          tool.nudge(
            kind,
            (['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : -1) * (e.shiftKey ? 1 : vertical ? 0.05 : 0.1),
          )
        }}
      >
        <title>{tr('{0} · 드래그 또는 방향키 · Shift 간격 맞춤', text)}</title>
        <circle r="9" fill="transparent" />
        {kind === 'phase' ? (
          <path className="mb-grip" d="M-4,3 L0,-3 4,3Z" />
        ) : (
          <circle r="4.1" className="mb-grip" />
        )}
      </g>
    )
  }
  return (
    <g
      ref={root}
      transform={'scale(' + u + ')'}
      className="mb-gizmo"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {at && (
        <g pointerEvents="none">
          <path d={'M' + x + ',' + y + 'L' + endX + ',' + endY} fill="none" stroke="#0d99ff" strokeWidth="1.2" />
          <circle cx={x} cy={y} r={3.1} fill="white" stroke="#0d99ff" strokeWidth={1.4} />
        </g>
      )}
      <g transform={'translate(' + left + ' ' + top + ')'}>
        <rect
          className="mb-glass"
          width="160"
          height="66"
          rx="8"
          fill="#252527"
          stroke="#55555a"
          strokeWidth=".7"
        />
        <text x={9} y={14} fontSize="10" fill="#eee">
          {tool.caption.length > 9 ? tool.caption.slice(0, 8) + '…' : tool.caption}
        </text>
        <text x={152} y={14} textAnchor="end" fontSize="10.5" fill="#85caff">
          {label}
        </text>
        <rect
          width={160}
          height={20}
          className="mb-dock"
          fill="transparent"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return
            e.stopPropagation()
            e.currentTarget.setPointerCapture(e.pointerId)
            grab.current = { id: e.pointerId, dx: left - e.clientX, dy: top - e.clientY }
          }}
          onPointerMove={(e) => {
            const g = grab.current
            if (g?.id === e.pointerId) place({ x: g.dx + e.clientX, y: g.dy + e.clientY })
          }}
          onLostPointerCapture={() => {
            grab.current = undefined
          }}
          onDoubleClick={() => place(undefined)}
        >
          <title>{tr('{0} · 끌어서 위치 변경 · 두 번 눌러 자동 배치', tool.caption)}</title>
        </rect>
        <rect x="7" y="20" width="146" height="39" rx="4" fill="#fafafa" />
        {!!ink.casing?.width && (
          <line
            x1={start}
            x2="147"
            y1={mid}
            y2={mid}
            stroke={ink.casing.stroke}
            strokeWidth={Math.min(25, weight + ink.casing.width * unit * 2)}
            strokeDasharray={ink.casing.solid || !dash.length ? undefined : dash.map((t) => t * unit).join(' ')}
            strokeDashoffset={ink.dashOffset * unit}
          />
        )}
        <line
          x1={start}
          x2="147"
          y1={mid}
          y2={mid}
          stroke={ink.stroke}
          strokeOpacity={ink.opacity}
          strokeLinecap={ink.cap}
          strokeWidth={weight}
          strokeDasharray={dash.length ? dash.map((t) => t * unit).join(' ') : undefined}
          strokeDashoffset={ink.dashOffset * unit}
        />
        <path
          d={'M131,24V54M120,' + (mid - weight / 2) + 'h22M120,' + (mid + weight / 2) + 'h22'}
          stroke="#0d99ff"
          strokeWidth=".8"
        />
        {handle('width', 131, mid - weight / 2 - 5)}
        {!!ink.casing?.width && handle('casing', 110, 25)}
        {!!dash.length && (
          <>
            <path
              d={'M' + first + ',33V53H' + second + 'V33'}
              stroke="#0d99ff"
              strokeWidth=".9"
              fill="none"
              strokeDasharray="2 1"
            />
            {handle('phase', start + 4, 25)}
            {handle('length', first, 53)}
            {handle('gap', second, 53)}
          </>
        )}
      </g>
    </g>
  )
}
