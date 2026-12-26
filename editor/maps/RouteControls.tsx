import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { useLayoutEffect, useRef } from 'react'
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  GitFork,
  PenLine,
  Route,
  Spline,
  Trash2,
  X,
} from 'lucide-react'
import { atCity } from '../../src/maps/world-cities'
import { routeGrip } from '../../src/maps/map-routes'
import { trackWidth } from '../../src/graphics/route-stroke'
import { removeRoute, reverseRoute } from '../../src/maps/routes/edit'
import type { RouteStyle } from '../../src/maps/routes/draw'
import type { MapObject } from '../../src/maps/map-places'
import { mapProjection, type MapRoute } from '../../src/maps/world-map'
import { mapRound } from '../../src/maps/map-edit'
import type { Studio } from './useMapStudio'
import { Toggle, Swatch, Measure } from './MapInputs'
import { BoundaryFields } from './boundaries/DrawBoundary'
import { TrackChoice } from './routes/RouteBar'

function endName(m: MapObject, i: number) {
  const pin = m.pins?.[i]
  if (!pin) return ''
  return pin.label || (!pin.routeAnchor && atCity(pin)?.name) || (pin.routeAnchor ? t('끝점 ') : t('지점 ')) + (i + 1)
}
function LineFields({
  m,
  r,
  edit,
  title,
  patch,
  full = false,
}: {
  m: MapObject
  r: RouteStyle
  edit?: MapRoute
  title: string
  patch: (fields: RouteStyle, key?: string) => void
  full?: boolean
}) {
  const w = trackWidth(r)
  const bendable = !!edit && !edit.via?.length
  return (
    <>
      {full && (
        <div className="ms-row">
          <Swatch
            label={t('{0} 색', title)}
            color={r.stroke ?? m.stroke ?? '#111111'}
            change={(stroke) => patch({ stroke }, 'line')}
          />
          <TrackChoice style={r} change={patch} />
          <span className="ms-kind-text">
            {r.track === 'double' ? t('이중선') : r.track === 'rail' ? t('철도') : t('단선')}
          </span>
        </div>
      )}
      <div className="ms-row">
        <SearchSelect
          aria-label={t('{0} 모양', title)}
          value={r.mode ?? (m.type === 'worldMap' ? 'greatCircle' : 'straight')}
          onValueChange={(next) => {
            const mode = next as MapRoute['mode']
            patch({
              mode,
              bend:
                mode === 'curve' && bendable
                  ? (r.bend ?? mapRound(-0.16 * (routeGrip(m, edit!)?.length ?? 100)))
                  : undefined,
            })
          }}
        >
          <option value="greatCircle">{t('대권 경로')}</option>
          <option value="straight">{edit?.via?.length ? t('꺾은선') : t('직선')}</option>
          <option value="curve">{t('곡선')}</option>
        </SearchSelect>
        <SearchSelect
          aria-label={t('{0} 화살표', title)}
          value={r.arrow ?? ''}
          onValueChange={(next) => patch({ arrow: (next as MapRoute['arrow']) || undefined })}
        >
          <option value="">{t('화살표 없음')}</option>
          <option value="end">{t('→ 도착')}</option>
          <option value="start">{t('← 출발')}</option>
          <option value="both">{t('↔ 양쪽')}</option>
        </SearchSelect>
      </div>
      <div className="ms-row">
        <Measure name={t('굵기')} value={w} onChange={(strokeWidth, k) => patch({ strokeWidth }, k)} />
        <Toggle checked={!!r.dash} change={(v) => patch({ dash: v ? [5, 3] : undefined })}>
          {t('{0} 점선', title)}
        </Toggle>
      </div>
      {(r.arrow || (r.mode === 'curve' && bendable) || !!r.track) && (
        <div className="ms-road-dimensions">
          {r.track === 'rail' && (
            <Measure
              name={t('침목 간격')}
              value={r.tieSpacing ?? +(w * 4.4).toFixed(2)}
              min={0.2}
              max={400}
              onChange={(tieSpacing, k) => patch({ tieSpacing }, k)}
            />
          )}
          {r.track === 'double' && (
            <Measure
              name={t('안쪽 폭')}
              min={5}
              max={95}
              unit="%"
              step={1}
              value={Math.round((r.innerRatio ?? 0.56) * 100)}
              onChange={(n, k) => patch({ innerRatio: n / 100 }, k)}
            />
          )}
          {r.mode === 'curve' && bendable && (
            <Measure
              name={t('휨')}
              min={-2000}
              max={2000}
              value={r.bend ?? 0}
              onChange={(bend, k) => patch({ bend }, k)}
            />
          )}
          {r.arrow && (
            <Measure name={t('화살촉')} value={r.headSize ?? 8} onChange={(headSize, k) => patch({ headSize }, k)} />
          )}
        </div>
      )}
    </>
  )
}

export function RouteControls({ s, m }: { s: Studio; m: MapObject }) {
  const routes = m.routes
  if (!routes?.length) return null
  return (
    <details className="ms-detail" open>
      <summary>
        <Route />{t(' 경로 {0}개', routes.length)}
      </summary>
      <small>{t('노선을 선택해 경유점을 고칩니다. 선을 더블클릭하면 점이 생깁니다.')}</small>
      {routes.map((r, i) => {
        const title = (r.boundary ? t('경계선 ') : t('경로 ')) + (i + 1)
        const patch = (fields: Partial<MapRoute>, key?: string) =>
          s.change({ ...m, routes: routes.with(i, { ...r, ...fields }) }, s.ids, key && key + '-' + i)
        return (
          <div className="ms-route" key={i}>
            <div className="ms-row">
              <Swatch
                label={t('{0} 색', title)}
                color={r.stroke ?? m.stroke ?? '#111111'}
                change={(stroke) => patch({ stroke }, 'line')}
              />
              <button
                className="ms-route-title"
                data-ui-hint="" aria-description={t('{0} 두 지점 선택', title)}
                onClick={() => s.select(['pin:' + r.from, 'pin:' + r.to])}
              >
                {endName(m, r.from)} → {endName(m, r.to)}
              </button>
              <button data-ui-hint="" aria-label={t('{0} 방향 바꾸기', title)} onClick={() => patch(reverseRoute(r))}>
                <ArrowLeftRight />
              </button>
              <button data-ui-hint="" aria-label={t('{0} 삭제', title)} onClick={() => s.change(removeRoute(m, i), [])}>
                <X />
              </button>
            </div>
            <button
              className="ms-field"
              aria-label={t('{0}{1} 편집', (r.boundary ? t('경계선 ') : t('노선 ')), (i + 1))}
              onClick={() => {
                s.setTool('select')
                s.road.focus(i)
              }}
            >
              <PenLine />
              {t('{0} 편집 · 경유점 {1}개', r.boundary ? t('경계선') : t('노선'), r.via?.length ?? 0)}<ChevronRight />
            </button>
            {!r.boundary && !r.via?.length && <LineFields r={r} edit={r} title={title} patch={patch} m={m} />}
          </div>
        )
      })}
    </details>
  )
}

export function RoutePanel({ s }: { s: Studio }) {
  const { m, road, pen } = s
  const { sites, index, points, inner, row: r } = road
  const top = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    top.current?.parentElement?.scrollTo({ top: 0 })
  }, [index, s.tool])
  if (s.tool === 'track')
    return (
      <section ref={top} className="ms-section ms-road-editor">
        <h3>
          <PenLine />
          {pen.style.boundary ? t('경계선 그리기') : t('노선 그리기')} <small>{t('{0}점', pen.sites.length)}</small>
        </h3>
        <div className="ms-segments" role="group" aria-label={t('그리는 선의 용도')}>
          <button aria-pressed={!pen.style.boundary} onClick={() => pen.chooseBrush(false)}>
            {t('노선')}
          </button>
          <button aria-pressed={!!pen.style.boundary} onClick={() => pen.chooseBrush(true)}>
            {t('직접 경계')}
          </button>
        </div>
        {pen.style.boundary ? (
          <BoundaryFields s={s} />
        ) : (
          <>
            <div className="ms-route">
              <LineFields m={m} title={t('새 노선')} r={pen.style} patch={pen.patch} full />
            </div>
            <p>{t('지점을 차례로 누르거나 원본을 따라 한 획으로 그으세요. 기존 점에 가까이 가면 연결됩니다.')}</p>
          </>
        )}
        <div className="ms-road-shortcuts">
          <span>{t('방향을 45° 단위로')}</span>
          <kbd>Shift</kbd>
          <span>{t('한 점만 꺾기')}</span>
          <kbd>Alt</kbd>
          <span>{t('자동 연결 끄기')}</span>
          <kbd>Ctrl / ⌘</kbd>
          <span>{t('마지막 점 지우기')}</span>
          <kbd>⌫</kbd>
        </div>
        <button className="ms-field" disabled={pen.sites.length < 2} onClick={() => pen.complete()}>
          <Check />
          {pen.style.boundary ? t('경계선 끝내기') : t('노선 끝내기')}
        </button>
        <button className="ms-field" onClick={s.cancelPen}>
          <X />
          {t('그리기 취소')}
        </button>
      </section>
    )
  if (!r) return null
  const i = points.length === 1 ? points[0] : -1
  const p = sites[i]
  const endpoint = i === 0 || i === sites.length - 1
  const pin = i === 0 ? r.from : r.to
  const name = endpoint ? (i === 0 ? t('출발점') : t('도착점')) : t('경유점 {0}', i)
  const count = r.via?.length ?? 0
  const nav = (n: number) => road.focus(index, [n])
  return (
    <section ref={top} className="ms-section ms-road-editor">
      <h3>
        <Route />
        {r.boundary ? t('경계선') : t('노선')} {index + 1}
        <button aria-label={t('노선 속성 닫기')} onClick={() => s.select([])}>
          <X />
        </button>
      </h3>
      <div className="ms-route">
        {(m.routes?.length ?? 0) > 1 && (
          <SearchSelect aria-label={t('편집할 노선')} value={index} onValueChange={(next) => road.focus(Number(next))}>
            {m.routes!.map((r, i) => (
              <option key={i} value={i}>
                {r.boundary ? t('경계선') : t('노선')} {i + 1} · {endName(m, r.from)} → {endName(m, r.to)}
              </option>
            ))}
          </SearchSelect>
        )}
        <div className="ms-segments" role="group" aria-label={t('선의 용도')}>
          <button aria-pressed={!r.boundary} onClick={() => road.boundary(false)}>
            {t('노선')}
          </button>
          <button aria-pressed={!!r.boundary} onClick={() => !r.boundary && road.boundary(true)}>
            {t('직접 경계')}
          </button>
        </div>
        {r.boundary ? (
          <BoundaryFields s={s} />
        ) : (
          <LineFields m={m} title={t('경로 {0}', (index + 1))} r={r} edit={r} patch={road.patch} full />
        )}
        <button className="ms-field" onClick={road.reverse}>
          <ArrowLeftRight />
          {t('방향 바꾸기')}
        </button>
      </div>
      <div className="ms-row ms-site-select">
        <button data-ui-hint="" aria-label={t('이전 점')} disabled={i === 0} onClick={() => nav(i > 0 ? i - 1 : sites.length - 1)}>
          <ChevronLeft />
        </button>
        <SearchSelect
          aria-label={t('편집할 지점')}
          value={i}
          onValueChange={(next) => {
            const n = Number(next)
            if (n >= 0) nav(n)
            else road.focus(index)
          }}
        >
          <option value={-1}>{points.length > 1 ? t('{0}점 선택', points.length) : t('경유점 {0}개', count)}</option>
          {sites.map((_, j) => (
            <option key={j} value={j}>
              {j === 0 ? t('출발점') : j === sites.length - 1 ? t('도착점') : t('경유점 {0}', j)}
            </option>
          ))}
        </SearchSelect>
        <button data-ui-hint="" aria-label={t('다음 점')} disabled={i === sites.length - 1} onClick={() => nav(i + 1)}>
          <ChevronRight />
        </button>
      </div>
      {p && (
        <>
          <Measure
            name={t('{0} 경도', name)}
            min={-180}
            max={180}
            step={0.0001}
            unit="°"
            value={p.lon}
            onChange={(lon, k) => road.at(i, { lon }, k)}
          />
          <Measure
            name={t('{0} 위도', name)}
            min={-90}
            max={90}
            step={0.0001}
            unit="°"
            value={p.lat}
            onChange={(lat, k) => road.at(i, { lat }, k)}
          />
          {endpoint && (
            <button className="ms-field" onClick={() => s.select(['pin:' + pin])}>
              {t('지점 기호와 글자 편집 ')}<ChevronRight />
            </button>
          )}
        </>
      )}
      {inner.length > 0 ? (
        <div className="ms-road-actions">
          <button className="ms-field" onClick={road.toggleCorner}>
            {road.corner ? <Spline /> : <CornerDownRight />}
            {road.corner ? t('부드럽게 잇기') : t('모서리로 바꾸기')}
          </button>
          {inner.length === 1 && (
            <button className="ms-field" onClick={road.branch}>
              <GitFork />
              {t('분기점으로 나누기')}
            </button>
          )}
          <button className="ms-field" onClick={() => road.remove()}>
            <Trash2 />
            {t('경유점 {0}개 삭제', inner.length)}
          </button>
        </div>
      ) : (
        <p>{t('선을 더블클릭해 경유점을 추가하세요. 점을 감싸도록 드래그하면 여러 점을 함께 옮길 수 있습니다.')}</p>
      )}
      {count > 0 && (
        <button className="ms-field" onClick={road.selectAll}>
          {t('경유점 모두 선택')}
        </button>
      )}
      <button className="ms-field" onClick={() => (r.boundary ? s.drawBoundary(r) : s.setTool('track'))}>
        <PenLine />
        {r.boundary ? t('같은 모양으로 경계 더 그리기') : t('노선 더 그리기')}
      </button>
      <button className="ms-field ms-road-delete" onClick={() => road.remove(true)}>
        <Trash2 />
        {r.boundary ? t('경계선 전체 삭제') : t('노선 전체 삭제')}
      </button>
    </section>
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
            <title>{t('경로 {0} 휨 · Shift 5씩 · Alt 직선', i + 1)}</title>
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
