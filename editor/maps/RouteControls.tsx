import { Route, X, ArrowLeftRight } from 'lucide-react'
import { atCity } from '../../src/maps/world-cities'
import { routeGrip } from '../../src/maps/map-routes'
import type { MapObject } from '../../src/maps/map-places'
import { mapProjection, type MapRoute } from '../../src/maps/world-map'
import { mapRound } from '../../src/maps/map-edit'
import type { Studio } from './useMapStudio'
import { Toggle, Swatch, Measure } from './MapInputs'

export function RouteControls({ s, m }: { s: Studio; m: MapObject }) {
  const routes = m.routes
  if (!routes?.length) return null
  const name = (i: number) => {
    const pin = m.pins?.[i]
    return pin?.label || (pin && atCity(pin)?.name) || '지점 ' + (i + 1)
  }
  return (
    <details className="ms-detail" open>
      <summary>
        <Route /> 경로 {routes.length}개
      </summary>
      <small>지도에서 경로 가운데를 끌어 휘게 하거나 Alt를 누르고 끌어 직선으로 바꿉니다.</small>
      {routes.map((r, i) => {
        const title = '경로 ' + (i + 1)
        const patch = (fields: Partial<MapRoute>, key?: string) =>
          s.change({ ...m, routes: routes.with(i, { ...r, ...fields }) }, s.ids, key && key + '-' + i)
        return (
          <div className="ms-route" key={i}>
            <div className="ms-row">
              <Swatch
                label={title + ' 색'}
                color={r.stroke ?? m.stroke ?? '#111111'}
                change={(stroke) => patch({ stroke }, 'line')}
              />
              <button
                className="ms-route-title"
                title={title + ' 두 지점 선택'}
                onClick={() => s.select(['pin:' + r.from, 'pin:' + r.to])}
              >
                {name(r.from)} → {name(r.to)}
              </button>
              <button
                title={title + ' 방향 바꾸기'}
                onClick={() => patch({ from: r.to, to: r.from, bend: r.bend === undefined ? undefined : -r.bend })}
              >
                <ArrowLeftRight />
              </button>
              <button
                title={title + ' 삭제'}
                onClick={() => s.change({ ...m, routes: routes.filter((_, j) => j !== i) })}
              >
                <X />
              </button>
            </div>
            <div className="ms-row">
              <select
                aria-label={title + ' 모양'}
                value={r.mode ?? (m.type === 'worldMap' ? 'greatCircle' : 'straight')}
                onChange={(e) => {
                  const mode = e.target.value as MapRoute['mode']
                  patch({
                    mode,
                    bend:
                      mode === 'curve'
                        ? (r.bend ?? mapRound(-0.16 * (routeGrip(m, r)?.length ?? 100)))
                        : undefined,
                  })
                }}
              >
                <option value="greatCircle">대권 경로</option>
                <option value="straight">직선</option>
                <option value="curve">곡선</option>
              </select>
              <select
                aria-label={title + ' 화살표'}
                value={r.arrow ?? ''}
                onChange={(e) => patch({ arrow: (e.target.value as MapRoute['arrow']) || undefined })}
              >
                <option value="">화살표 없음</option>
                <option value="end">→ 도착</option>
                <option value="start">← 출발</option>
                <option value="both">↔ 양쪽</option>
              </select>
            </div>
            <div className="ms-row">
              <Measure
                name="굵기"
                value={r.strokeWidth ?? 1.5}
                onChange={(strokeWidth, k) => patch({ strokeWidth }, k)}
              />
              <Toggle checked={!!r.dash} change={(v) => patch({ dash: v ? [5, 3] : undefined })}>
                {title + ' 점선'}
              </Toggle>
            </div>
            {(r.mode === 'curve' || r.arrow) && (
              <div className="ms-row">
                {r.mode === 'curve' && (
                  <Measure
                    name="휨"
                    min={-2000}
                    max={2000}
                    value={r.bend ?? 0}
                    onChange={(bend, k) => patch({ bend }, k)}
                  />
                )}
                {r.arrow && (
                  <Measure
                    name="화살촉"
                    value={r.headSize ?? 8}
                    onChange={(headSize, k) => patch({ headSize }, k)}
                  />
                )}
              </div>
            )}
          </div>
        )
      })}
    </details>
  )
}

export function RouteGrips({ m, u }: { m: MapObject; u: number }) {
  if (!m.routes?.length) return null
  const project = m.type === 'worldMap' ? mapProjection(m) : undefined
  return (
    <g>
      {m.routes.map((route, i) => {
        const g = routeGrip(m, route, project)
        if (!g || g.length < 28 * u) return null
        return (
          <g
            key={i}
            data-ms="bend"
            data-key={String(i)}
            className="ms-bend"
            transform={'translate(' + g.mid.x + ' ' + g.mid.y + ') rotate(' + g.angle + ') scale(' + u + ')'}
          >
            <title>경로 {i + 1} 휨 · Shift 5씩 · Alt 직선</title>
            <circle r="11" fill="transparent" />
            <g pointerEvents="none" stroke="var(--ms-blue)" strokeWidth={1.5} fill="white">
              <path fill="none" d="M-11 5Q0 -5 11 5" />
              <circle r={3.5} />
            </g>
          </g>
        )
      })}
    </g>
  )
}
