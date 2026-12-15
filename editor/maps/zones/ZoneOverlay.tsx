import { useId, useMemo } from 'react'
import type { MapObject } from '../../../src/maps/map-places'
import type { MapTarget } from '../../../src/maps/map-drag'
import type { MapPoint } from '../../../src/maps/map-edit'
import type { MapZone } from '../../../src/maps/world-types'
import { zonePath } from '../../../src/maps/zones/path'
import { zoneGauge } from '../../../src/maps/zones/gauge'
import { zoneIndices, type ZoneSelection } from '../../../src/maps/zones/edit'
import { curvePath } from '../../../src/graphics/cubic'
import { roundedPath } from '../../../src/graphics/curve-ruler'
import type { Snap } from '../../../src/graphics/snap/pick'
import { visibleSite } from '../../../src/maps/routes/path'
import { gap, traceRoute, type RoutePoint } from '../../../src/maps/routes/draw'
import type { Studio } from '../useMapStudio'
import { SiteGlyph } from '../routes/RouteGlyphs'

type Props = { s: Studio; m: MapObject; u: number }
type Drag = { zone?: ZoneSelection; target: MapTarget; contact?: Snap }
export const zoneName = (z: MapZone, i: number) => z.name || '자유 영역 ' + (i + 1)
const transform = (p: MapPoint, u: number) => 'translate(' + p.x + ' ' + p.y + ') scale(' + u + ')'

export function ZonePaths({ m, s, u }: Props) {
  const clip = useId(),
    land = useId()
  const paths = useMemo(() => m.zones?.map((z) => zonePath(m, z)), [m])
  const coast = useMemo(
    () => (m.zones?.some((z) => z.clip !== 'none') ? s.paths.map((r) => r.d).join('') : ''),
    [m, s.paths],
  )
  if (!paths?.length) return null
  return (
    <g className="ms-zone-paths">
      <clipPath id={clip}>
        <rect width={m.width} height={m.height} />
      </clipPath>
      {!!coast && (
        <clipPath id={land}>
          <path d={coast} />
        </clipPath>
      )}
      <g clipPath={'url(#' + clip + ')'}>
        {paths.map((g, i) => {
          if (!g) return null
          const z = m.zones![i],
            active = s.zone.ids.includes(i)
          return (
            <g key={i} className="ms-zone-hit" data-active={active || undefined}>
              <title>{zoneName(z, i) + ' · 드래그로 이동 · 경계선을 두 번 눌러 점 추가'}</title>
              <path
                data-ms="zone"
                data-key={i}
                d={g.d}
                clipPath={!active && coast && z.clip !== 'none' ? 'url(#' + land + ')' : undefined}
                fill="transparent"
                pointerEvents="fill"
                role="button"
                aria-label={zoneName(z, i)}
                aria-pressed={active}
              />
              <path
                data-ms="zoneEdge"
                data-key={i}
                d={g.d}
                fill="none"
                stroke="transparent"
                pointerEvents="stroke"
                strokeWidth={10 * u}
              />
              <path className="ms-zone-hover" d={g.d} strokeWidth={1.4 * u} pointerEvents="none" />
            </g>
          )
        })}
      </g>
    </g>
  )
}
export function WashDial({ arm, angle }: { arm: number; angle: number }) {
  return (
    <g transform={'rotate(' + -angle + ')'}>
      <path d={'M0,0H' + -arm} className="road-stem" />
      <circle className="road-terminal" cx={-arm} r={2.5} pointerEvents="none" />
      <circle r={13} fill="transparent" />
      <circle r={9} className="road-cap" />
      <path className="road-chevron" d="M-5,-2.5H5 M-5,0H5 M-5,2.5H5" />
    </g>
  )
}
function Readout({ m, p, u, value, hot }: { m: MapObject; p: MapPoint; u: number; value: string; hot?: boolean }) {
  const w = Math.max(85, value.length * 6.45 + 18)
  return (
    <g
      className="ms-waypoint-value ms-zone-value"
      data-show={hot || undefined}
      transform={
        'translate(' +
        ((m.width - p.x) / u < w + 18 ? -w - 12 : 12) +
        ' ' +
        ((m.height - p.y) / u < 30 ? -32 : 9) +
        ')'
      }
    >
      <rect width={w} height={23} rx={5} />
      <text x={w / 2} y={15}>
        {value}
      </text>
    </g>
  )
}
function Contact({ snap, u }: { snap?: Snap; u: number }) {
  if (!snap) return null
  const cross = snap.kind === 'intersection'
  return (
    <g data-zone-snap={snap.kind} pointerEvents="none" transform={transform(snap.at, u)}>
      <circle r={7.6} stroke="#ff375f" strokeWidth={1.45} fill="none" />
      {cross && <path d="M-4 -4L4 4M-4 4L4 -4" stroke="#ff375f" strokeWidth={1.5} />}
      <g transform="translate(10 -25)">
        <rect width={49} height={20} rx={5} fill="#e32350" />
        <text x={24.5} y={14} textAnchor="middle" fill="white" fontSize={11}>
          {cross ? '교점' : snap.kind === 'vertex' ? '꼭짓점' : snap.contacts[0]?.target.label}
        </text>
      </g>
    </g>
  )
}
export function ZoneNodes({ m, s, u, moving }: Props & { moving?: Drag }) {
  const pick = moving?.zone ?? s.zone.pick
  if (!pick) return null
  const z = m.zones?.[pick.zone]
  if (!z) return null
  const g = zonePath(m, z)
  if (!g) return null
  const { points } = pick
  const gauge = zoneGauge(m, z, u)
  const positions = g.anchors
    .map((_, i) => i)
    .sort((a, b) => Number(points.includes(a)) - Number(points.includes(b)))
  return (
    <g className="ms-zone-nodes" pointerEvents={moving ? 'none' : undefined}>
      {zoneIndices(pick).map((i) => (
        <path
          key={i}
          stroke="#0c8ce9"
          fill="#0c8ce90a"
          strokeWidth={1.4 * u}
          pointerEvents="none"
          d={zonePath(m, m.zones![i])?.d}
        />
      ))}
      {!pick.others?.length &&
        positions.map((i) => {
          const p = g.anchors[i],
            v = z.vertices[i],
            on = points.includes(i)
          if (!visibleSite(m, v, p)) return null
          return (
            <g
              key={i}
              data-ms="zoneNode"
              data-key={pick.zone}
              data-tip={i}
              role="button"
              aria-label={'꼭짓점 ' + (i + 1)}
              aria-pressed={on}
              className="ms-via"
              transform={transform(p, u)}
            >
              <title>{'꼭짓점 ' + (i + 1) + ' · Shift 또는 Ctrl/⌘로 다중 선택 · Alt+클릭으로 모서리 전환'}</title>
              <SiteGlyph corner={z.mode === 'straight' || v.corner} />
              <Readout
                m={m}
                u={u}
                p={p}
                hot={moving?.target.tip === i && !moving?.contact}
                value={v.lon.toFixed(4) + '°  ' + v.lat.toFixed(4) + '°'}
              />
            </g>
          )
        })}
      {gauge && !points.length && (
        <g
          className="ms-gauge"
          data-ms="zoneInk"
          data-key={pick.zone}
          data-x={gauge.origin.x}
          data-y={gauge.origin.y}
          transform={transform(gauge.at, u)}
          role="button"
          aria-label={gauge.label}
        >
          <title>{gauge.label + ' · 당겨서 간격 변경 · 돌려서 회전 · Shift 15° · Alt 미세 조정'}</title>
          <WashDial angle={gauge.angle} arm={gauge.arm / u} />
          <Readout m={m} u={u} p={gauge.at} hot={moving?.target.part === 'zoneInk'} value={gauge.value} />
        </g>
      )}
      <Contact snap={moving?.contact} u={u} />
    </g>
  )
}
export function ZoneInk({
  s,
  u,
  ink,
  ghost,
}: Props & { ink: RoutePoint[]; ghost?: RoutePoint & { contact?: Snap } }) {
  const { points, sites, wash } = s.pen
  const hover = ink.length ? traceRoute(ink, u) : ghost ? [ghost] : []
  const nodes = [...points.map((p, i) => ({ ...p, corner: sites[i].corner })), ...hover]
  const closing = points.length >= 3 && !!ghost && !ink.length && gap(points[0], ghost) < 0.01
  if (closing) nodes.pop()
  const close = nodes.length >= 3
  const curve =
    wash.mode === 'straight'
      ? nodes
      : roundedPath(
          nodes.map((q) => ({ ...q, smooth: !q.corner })),
          close,
        )
  const d = close ? curvePath([...curve, curve[0]]) + 'Z' : curvePath(curve)
  return (
    <g pointerEvents="none" className="ms-zone-pen" data-closing={closing || undefined}>
      {nodes.length > 1 && (
        <path d={d} fill={close ? '#0c8ce91a' : 'none'} stroke="#0c8ce9" strokeWidth={1.4 * u} />
      )}
      {points.map((p, i) => (
        <g key={i} transform={transform(p, u)}>
          <SiteGlyph end={i === 0} corner={wash.mode === 'straight' || sites[i].corner} show={false} />
          {i === 0 && closing && (
            <>
              <circle r={11} stroke="#0c8ce9" strokeWidth={1.8} fill="none" />
              <rect x={13} y={-12} width={58} height={23} rx={5} fill="#0c8ce9" />
              <text fill="white" fontSize={11} x={42} y={4} textAnchor="middle">
                영역 닫기
              </text>
            </>
          )}
        </g>
      ))}
      {ghost && !ink.length && !closing && (
        <>
          <circle cx={ghost.x} cy={ghost.y} r={3.5 * u} stroke="#0c8ce9" fill="#fff" strokeWidth={1.35 * u} />
          <Contact snap={ghost.contact} u={u} />
        </>
      )}
    </g>
  )
}
