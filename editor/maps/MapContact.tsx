import { t } from '../../src/i18n/index'
import { useId } from 'react'
import type { Snap } from '../../src/graphics/snap/pick'
import type { MapObject } from '../../src/maps/map-places'
import { SnapOverlay } from '../canvas/snapping/SnapOverlay'

export function MapContact({ m, snap, u, zone }: { m: MapObject; snap?: Snap; u: number; zone?: boolean }) {
  const clip = useId()
  if (!snap) return null
  const title =
    snap.kind === 'intersection'
      ? t('교점')
      : snap.kind === 'vertex'
        ? t('꼭짓점')
        : (snap.contacts[0]?.target.label ?? t('맞춤'))
  const width = Math.max(38, 16 + title.length * 11)
  const { x, y } = snap.at
  const left = x + (width + 12) * u > m.width
  // Leave room under the grip for the longitude and latitude. Both
  // callouts flip near the bottom, so separate them there as well.
  const offset = y < 32 * u ? 8 : m.height - y < 35 * u ? -6 : -27
  return (
    <g data-map-snap={snap.kind} data-zone-snap={zone ? snap.kind : undefined} pointerEvents="none">
      <clipPath id={clip}>
        <circle cx={x} cy={y} r={36 * u} />
      </clipPath>
      <g clipPath={'url(#' + clip + ')'}>
        <SnapOverlay snap={snap} z={1 / u} label={title} />
      </g>
      <g transform={`translate(${x} ${y}) scale(${u}) translate(${left ? -width - 11 : 11} ${offset})`}>
        <rect width={width} height={20} rx={5} fill="#ce391b" />
        <text x={width / 2} y={14} textAnchor="middle" fill="white" fontSize={11}>
          {title}
        </text>
      </g>
    </g>
  )
}
