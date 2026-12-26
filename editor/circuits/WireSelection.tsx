import { t } from '../../src/i18n/index'
import { Scissors, Trash2, X } from 'lucide-react'
import { rangePoints, wireRange, type WireRange } from '../../src/circuits/circuit-edit'
import { distance } from '../../src/circuits/circuit-geometry'
import type { CircuitMark, CircuitPoint } from '../../src/circuits/circuit-types'

type End = 'start' | 'end'
type Points = [CircuitPoint, CircuitPoint]

// Project the pointer delta onto the original leg. Always clamp to the full
// visible interval, so a previously shortened selection can grow again.
export function rangeDrag(mark: CircuitMark, range: WireRange, edge: End, zoom: number) {
  const [a, b] = rangePoints(mark, range)
  const { wire, segment, start, end } = range
  const limits = wireRange(mark, {
    wire, segment, at: (start + end) / 2, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
  })
  if (!limits) return
  const length = distance(a, b)
  const perPixel = (end - start) / length
  const min = Math.min(end - start, (3 * perPixel) / zoom)
  return (dx: number, dy: number): WireRange => {
    const shift = ((b.x - a.x) * dx + (b.y - a.y) * dy) / length * perPixel
    if (edge === 'start') {
      return { ...range, start: Math.max(limits.start, Math.min(end - min, start + shift)) }
    }
    return { ...range, end: Math.min(limits.end, Math.max(start + min, end + shift)) }
  }
}

export function WireGuide({
  points: [a, b], origin, zoom, editable, removing,
}: {
  points: Points
  origin: CircuitPoint
  zoom: number
  editable: boolean
  removing: boolean
}) {
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
  const length = distance(a, b) * zoom
  const cursor = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][(Math.round(angle / 45) + 4) % 4]
  return (
    <g
      transform={`translate(${(origin.x + a.x) * zoom},${(origin.y + a.y) * zoom}) rotate(${angle})`}
      stroke={removing ? '#ed4855' : '#008aff'}
      fill="none"
    >
      <line x2={length} strokeWidth={10} strokeOpacity={0.2} />
      <line x2={length} strokeWidth={3} />
      {editable && (['start', 'end'] as const).map((edge) => (
        <g key={edge} transform={`translate(${edge === 'start' ? 0 : length},0)`}>
          <circle r={5} stroke="white" strokeWidth={4} />
          <circle r={5} strokeWidth={2.5} />
          <circle
            data-wire-end={edge}
            r={Math.min(10, Math.max(5, length / 2))}
            stroke="none"
            style={{ cursor, pointerEvents: 'all' }}
          >
            <title>{t('드래그해서 {0} 조절', edge === 'start' ? t('시작점') : t('끝점'))}</title>
          </circle>
        </g>
      ))}
    </g>
  )
}

export function WireSelectionBar({
  points, remove, cancel,
}: {
  points: Points
  remove: () => void
  cancel: () => void
}) {
  return (
    <div className="wire-hint wire-selection float" role="group" aria-label={t('선택한 도선 구간')}>
      <Scissors size={15} />
      <span>{Number(distance(...points).toFixed(1))} px</span>
      <span>{t('양 끝 조절 · 수직으로 끌어 이동')}</span>
      <button type="button" className="wire-remove" data-ui-hint="" aria-description={t('도선 구간 삭제 (Delete)')} onClick={remove}>
        <Trash2 />{t(' 구간 삭제')}
      </button>
      <button type="button" className="wire-dismiss" aria-label={t('구간 선택 취소')} data-ui-hint="" aria-description={t('선택 취소 (Esc)')} onClick={cancel}>
        <X />
      </button>
    </div>
  )
}
