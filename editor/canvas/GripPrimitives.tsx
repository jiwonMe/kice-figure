import type { Box, Handle } from './gizmo'
import type { GuideLine } from './gizmo-alignment'

// Grip geometry is in screen pixels. The transparent target remains large
// enough to grab without covering a printed symbol.
// Square corners are reserved for bounding boxes. The anchor is deliberately
// smaller than the interactive hit area supplied by its parent.
export function FrameCorner() {
  return <rect className="frame-corner" x={-3.5} y={-3.5} width={7} height={7} />
}

export function TrackGrip({
  angle = 0,
  x = 0,
  y = 0,
  className = '',
}: {
  angle?: number
  x?: number
  y?: number
  className?: string
}) {
  return (
    <g transform={'translate(' + x + ' ' + y + ') rotate(' + angle + ')'} className={'track-grip ' + className}>
      <rect x={-11} y={-11} width={22} height={22} rx={5} className="handle-target" />
      <rect x={-2.5} y={-6} width={5} height={12} rx={2.5} className="control-surface" />
    </g>
  )
}
export function NodeGrip({ r = 4.25, x = 0, y = 0 }) {
  return <circle cx={x} cy={y} r={r} className="control-surface" />
}
export function RotationGrip({ angle = 0 }: { angle?: number }) {
  return (
    <g transform={'rotate(' + angle + ')'}>
      <line x2={21} className="part-guide" />
      <g transform="translate(21)" className="orbit-knob">
        <circle r={12} className="handle-target" />
        <NodeGrip r={4.5} />
        <path className="part-detail part-line" d="M-3,-9A10,10 0 0,1 10,0L7,-3M10,0L13,-3" />
      </g>
    </g>
  )
}
// Keep the two axis guides mounted. Adding/removing SVG elements on a
// snap can invalidate :has() styles across the entire editor and layer list.
export function GuideLines({ lines = [], z }: { lines?: GuideLine[]; z: number }) {
  return Array.from({ length: Math.max(2, lines.length) }, (_, i) => {
    const line = lines[i]
    const { x, y, x2, y2 } = line ?? { x: 0, y: 0, x2: 0, y2: 0 }
    return (
      <g key={i} className={line ? 'smart-guides' : undefined} display={line ? undefined : 'none'}>
        <line x1={x * z} y1={y * z} x2={x2 * z} y2={y2 * z} />
        <path transform={'translate(' + x * z + ' ' + y * z + ')'} d="M-3,-3L3,3M-3,3L3,-3" />
        <path transform={'translate(' + x2 * z + ' ' + y2 * z + ')'} d="M-3,-3L3,3M-3,3L3,-3" />
      </g>
    )
  })
}
export const formatSize = (n: number) =>
  String(Math.abs(n - Math.round(n)) < 0.015 ? Math.round(n) : Number(n.toFixed(2)))
// The compact size label should not add false precision to a measured ink
// extent. Show full precision when editing, and for very small selections.
export const sizeLabel = (w: number, h: number, exact = false) => {
  const item = (v: number) => (exact || v < 10 ? formatSize(v) : String(Math.round(v)))
  return item(w) + ' × ' + item(h)
}
export const badgeWidth = (text: string) =>
  Math.max(
    24,
    Math.ceil(
      Array.from(text).reduce((w, c) => w + (/^[ .,:]$/.test(c) ? 3.6 : /[ -~]/.test(c) ? 6.85 : 11.3), 14),
    ),
  )
export function Badge({
  x,
  y,
  text,
  kind = 'measurement',
  limit,
}: {
  x: number
  y: number
  text: string
  kind?: 'measurement' | 'readout'
  limit?: number
}) {
  const width = badgeWidth(text)
  const at = limit && width < limit ? Math.max(width / 2, Math.min(limit - width / 2, x)) : x
  return (
    <g className={text ? 'grip-badge ' + kind : undefined} display={text ? undefined : 'none'}
      transform={'translate(' + at + ' ' + y + ')'}>
      <rect x={-width / 2} y={-10} width={width} height={20} rx={3} />
      <text textAnchor="middle" y={4}>
        {text || ' '}
      </text>
    </g>
  )
}
// Keep the size badge clear of controls protruding below the selected outline.
function protrusion(h: Handle, z: number) {
  const s = h.visual
  if (
    s?.kind === 'tetraRepeat' ||
    s?.kind === 'cellVector' ||
    s?.kind === 'rotate' ||
    s?.kind === 'latticeScale'
  ) {
    const reach = s.kind === 'tetraRepeat' ? 17 : s.kind === 'cellVector' ? 19 : s.kind === 'rotate' ? 21 : 15
    return reach * Math.max(0, Math.sin((s.angle * Math.PI) / 180))
  }
  if (s?.kind === 'ringSeam')
    return Math.max(0, (s.offset + (s.role === 'start' ? 21 : 0)) * Math.sin((s.angle * Math.PI) / 180))
  if (s?.kind === 'flowPort') return ((s.radius ?? 0) * z + 20) * Math.max(0, Math.sin((s.angle * Math.PI) / 180))
  if (s?.kind === 'latticeLayer') return 4
  return 0
}
export function SelectionFrame({
  box,
  z,
  detail,
  limit,
  handles,
  badgeOnly = false,
  exact = false,
}: {
  box: Box
  z: number
  detail: boolean
  limit: number
  handles: Handle[]
  badgeOnly?: boolean
  exact?: boolean
}) {
  const { x, y, w, h } = box
  if (!(w > 0 && h > 0)) return null
  const text = sizeLabel(w, h, exact),
    half = badgeWidth(text) / 2
  const mid = (x + w / 2) * z,
    bottom = (y + h) * z
  const center = 2 * half < limit ? Math.max(half, Math.min(limit - half, mid)) : mid
  let offset = 22
  if (!detail)
    for (const q of handles) {
      if ((q.showFor && !q.showFor.includes('')) || Math.abs(q.x * z - center) > half + 22) continue
      const tip = q.y * z + protrusion(q, z)
      if (tip > bottom - 3 && tip < bottom + 43) offset = Math.max(offset, tip - bottom + 24)
    }
  return (
    <g className={'selection-frame' + (detail ? ' nested' : '')}>
      {!badgeOnly && <rect x={x * z - 4} y={y * z - 4} width={w * z + 8} height={h * z + 8} />}
      {!detail && <Badge x={mid} y={bottom + offset} text={text} limit={limit} />}
    </g>
  )
}
