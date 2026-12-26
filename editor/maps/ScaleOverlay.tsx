import { t } from '../../src/i18n/index'
import { mapBarLayout } from '../../src/maps/map-labels'
import type { MapMark } from './map-preview'

export function ScaleOverlay({ m, u, x = 0, y = 0 }: { m: MapMark; u: number; x?: number; y?: number }) {
  const layout = mapBarLayout(m)
  if (!layout) return null
  const { rect, bar, width } = layout
  return (
    <g className="ms-bar" transform={`translate(${x} ${y})`}>
      <rect data-ms="scale" {...rect} className="ms-drag-box" vectorEffect="non-scaling-stroke">
        <title>{t('축척 이동 · Shift 방향 고정')}</title>
      </rect>
      <g data-ms="km" transform={`translate(${bar.x + width} ${bar.y}) scale(${u})`} cursor="ew-resize">
        <title>{t('{0} km · 끌어서 거리 지정 · Alt 미세 조정', bar.km)}</title>
        <rect x={-8} y={-1} width={16} height={14} fill="transparent" />
        <path d="M0 -1L5 5L0 11L-5 5Z" fill="white" stroke="#0d99ff" strokeWidth={1.6} pointerEvents="none" />
      </g>
    </g>
  )
}
