import { t } from '../../../src/i18n/index'
import { useId, useMemo, useLayoutEffect, useRef } from 'react'
import { paint } from '../map-preview'
import { boundaryMarks } from '../../../src/maps/boundaries/lines'
import { drawnInk } from '../../../src/maps/boundaries/drawn'
import { worldLandPath } from '../../../src/maps/world-map'
import { koreaLayout } from '../../../src/maps/korea-map'
import { routeMarks } from '../../../src/maps/map-routes'
import { trackWidth } from '../../../src/graphics/route-stroke'
import { appendSites, captureSite, traceRoute, type RoutePoint } from '../../../src/maps/routes/draw'
import { routeGauges } from '../../../src/maps/routes/stroke-control'
import { inSheet, visibleSite, routePath } from '../../../src/maps/routes/path'
import { pinProjector } from '../../../src/maps/pin-coordinates'
import type { MapObject } from '../../../src/maps/map-places'
import type { MapTarget } from '../../../src/maps/map-drag'
import type { Studio } from '../useMapStudio'
import { GaugeGlyph, SiteGlyph } from './RouteGlyphs'

type Props = { s: Studio; m: MapObject; u: number }
export function RoutePaths({ m, s, u }: Props) {
  const clip = useId()
  const paths = useMemo(() => m.routes?.map((r) => routePath(m, r)), [m])
  if (!paths?.length) return null
  return (
    <g className="ms-route-paths">
      <clipPath id={clip}>
        <rect width={m.width} height={m.height} />
      </clipPath>
      <g clipPath={'url(#' + clip + ')'}>
        {paths.map((g, i) => {
          if (!g) return null
          const w = trackWidth(m.routes![i])
          const active = s.road.index === i
          return (
            <g key={i} data-ms="road" data-key={i} className="ms-road-hit" data-active={active || undefined}>
              <path d={g.d} className="ms-road-hover" strokeWidth={w + 4 * u} />
              <path
                d={g.d}
                fill="none"
                stroke="transparent"
                strokeWidth={Math.max(11 * u, w + 6 * u)}
                pointerEvents="stroke"
              />
              <title>{t('노선 {0} · 클릭해 편집 · 더블클릭이나 드래그로 경유점 추가', (i + 1))}</title>
            </g>
          )
        })}
      </g>
    </g>
  )
}
export function RouteNodes({ m, s, u, moving }: Props & { moving?: MapTarget }) {
  const { index, points } = s.road
  const r = m.routes?.[index]
  const g = useMemo(() => (r ? routePath(m, r) : undefined), [m, r])
  if (!r || !g) return null
  const gauges = routeGauges(m, r, u, g)
  const order = g.anchors.map((_, i) => i).sort((a, b) => Number(points.includes(a)) - Number(points.includes(b)))
  return (
    <g className="ms-route-nodes" pointerEvents={moving ? 'none' : undefined}>
      {order.map((i) => {
        const p = g.anchors[i],
          q = g.sites[i]
        if (!visibleSite(m, q, p)) return null
        const endpoint = i === 0 || i === g.sites.length - 1
        const selected = points.includes(i)
        const title = endpoint ? (i ? t('도착점') : t('출발점')) : t('경유점 {0}', i)
        const corner = !endpoint && (r.mode === 'straight' || q.corner)
        return (
          <g
            key={i}
            data-ms="waypoint"
            data-key={index}
            data-tip={i}
            className="ms-via"
            role="button"
            aria-label={title}
            aria-pressed={selected}
            data-end={endpoint || undefined}
            transform={'translate(' + p.x + ' ' + p.y + ') scale(' + u + ')'}
          >
            <title>
              {t('{0} · 드래그로 이동 · Shift 또는 Ctrl/⌘로 다중 선택{1}', title, (endpoint ? '' : t(' · Alt+클릭으로 모서리 전환')))}
            </title>
            <SiteGlyph corner={corner} end={endpoint} show={!moving} />
            {moving?.part === 'waypoint' && moving.tip === i && (
              <g
                className="ms-waypoint-value"
                transform={
                  'translate(' +
                  (p.x / u > m.width / u - 134 ? -141 : 12) +
                  ' ' +
                  (p.y / u > m.height / u - 35 ? -33 : 9) +
                  ')'
                }
              >
                <rect width={128} height={23} rx={5} />
                <text x={64} y={15}>
                  {q.lon.toFixed(4) + '°  ' + q.lat.toFixed(4) + '°'}
                </text>
              </g>
            )}
          </g>
        )
      })}
      {gauges.map((a) => (
        <g
          key={a.part}
          data-ms={a.part}
          data-key={index}
          data-x={a.dir.x}
          data-y={a.dir.y}
          className="ms-gauge"
          role="button"
          aria-label={a.title}
          style={{ cursor: Math.abs(a.dir.x) > 0.7 ? 'ew-resize' : 'ns-resize' }}
          transform={'translate(' + a.at.x + ' ' + a.at.y + ') scale(' + u + ')'}
        >
          <title>{t('{0} {1} · 드래그로 변경 · Shift로 큰 단위 · Alt로 정밀 조절', a.title, a.value)}</title>
          <GaugeGlyph angle={a.angle} arm={a.arm / u} gap={a.part === 'trackGap'} />
          <g
            className="ms-gauge-label ms-waypoint-value"
            data-show={moving?.part === a.part || undefined}
            transform={
              'translate(' +
              (a.at.x / u > m.width / u - 122 ? -125 : 13) +
              ' ' +
              (a.at.y / u > m.height / u - 26 ? -29 : 6) +
              ')'
            }
          >
            <rect width={111} height={23} rx={5} />
            <text x={55.5} y={15}>
              {a.title + ' ' + a.value}
            </text>
          </g>
        </g>
      ))}
    </g>
  )
}
export function RouteInk({ m, s, u, ink, ghost }: Props & { ink: RoutePoint[]; ghost?: RoutePoint }) {
  const { sites, points, style } = s.pen
  const clip = useId().replace(/:/g, '') + '-land'
  const land = useMemo(() => {
    if (style.boundary !== 'land' || !s.atlas.ready) return
    if (m.type === 'worldMap') return worldLandPath(m)
    const layout = koreaLayout(m)
    return layout.coast || layout.paths.map((p) => p.d).join('')
  }, [m, style.boundary, s.atlas.ready])
  const project = pinProjector(m)
  const path = ink.length ? traceRoute(ink, u) : ghost ? [ghost] : []
  const draft = sites.slice()
  for (const p of path) {
    const q = captureSite(m, p)
    const last = draft.at(-1)
    if (q && (q.lon !== last?.lon || q.lat !== last.lat)) draft.push(q)
  }
  const temp = appendSites(m, draft, style)
  const r = temp !== m ? temp.routes!.at(-1) : undefined
  const g = r && routePath(temp, r)
  const width = trackWidth(style)
  const layer = useRef<SVGGElement>(null)
  // Reuse the print compiler for the live railway ties, head sizes, dashes and inner stroke.
  useLayoutEffect(() => {
    if (!layer.current) return
    const brush = r && { ...r, stroke: r.stroke ?? '#0c8ce9' }
    paint(
      layer.current,
      !brush
        ? []
        : brush.boundary
          ? boundaryMarks(g?.d ?? '', drawnInk(temp, brush))
          : routeMarks(temp, undefined, brush),
    )
  }, [temp, r, g?.d])
  const preview = path.at(-1)
  const d = g?.d ?? (ink.length > 1 ? 'M' + ink.map((p) => p.x + ',' + p.y).join('L') : undefined)
  return (
    <g className="ms-road-ink" pointerEvents="none">
      {m.pins?.map((p, i) => {
        const [x, y] = project([p.lon, p.lat])
        return !visibleSite(m, p, { x, y }) ? null : (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={(preview?.pin === i ? 10 : 4) * u}
            className="ms-pen-snap"
            data-on={preview?.pin === i || undefined}
          />
        )
      })}
      {land !== undefined && (
        <defs>
          <clipPath id={clip}>
            <path d={land} />
          </clipPath>
        </defs>
      )}
      {d && style.boundary && (
        <path
          d={d}
          fill="none"
          stroke="#0d99ff"
          strokeOpacity={0.55}
          strokeDasharray={[3 * u, 4 * u].join(' ')}
          strokeWidth={u}
        />
      )}
      <g clipPath={land !== undefined ? 'url(#' + clip + ')' : undefined}>
        {d && <path d={d} fill="none" stroke="white" strokeWidth={width + 2.2 * u} />}
        <g ref={layer} data-road-preview="" />
      </g>
      {d && !r && <path d={d} fill="none" stroke="#0c8ce9" strokeWidth={width} strokeLinejoin="round" />}
      {points.map((p, i) =>
        !visibleSite(m, sites[i], p) ? null : (
          <g key={i} className="ms-pen-site" transform={'translate(' + p.x + ' ' + p.y + ') scale(' + u + ')'}>
            <SiteGlyph corner={sites[i].corner} end={i === 0} show={false} />
          </g>
        ),
      )}
      {preview && inSheet(m, preview) && (
        <g transform={'translate(' + preview.x + ' ' + preview.y + ') scale(' + u + ')'}>
          <circle r={preview.pin != null ? 5 : 3} fill="#0c8ce9" stroke="white" strokeWidth={1.5} />
          {preview.pin != null && (
            <g className="ms-waypoint-value" transform="translate(14 -25)">
              <rect width={69} height={22} rx={5} />
              <text x={34.5} y={15}>
                {t('지점 연결')}
              </text>
            </g>
          )}
        </g>
      )}
    </g>
  )
}
