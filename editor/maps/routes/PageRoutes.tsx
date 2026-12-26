import { t as tr } from '../../../src/i18n/index'
import { ArrowLeftRight, CornerDownRight, GitFork, List, MapPinPlus, PencilLine, Spline } from 'lucide-react'
import { useMaps } from '../MapProvider'
import { DropdownMenuItem } from '../../components/ui/dropdown-menu'
import type { SelectionTools } from '../../canvas/useSelection'
import { Section, Numeric } from '../../properties/PropertyControls'
import { SelectControl } from '../../properties/DialFields'
import type { Path, Update } from '../../model'
import { asDrawnBoundary } from '../../../src/maps/boundaries/drawn'
import { changeTrack, trackWidth, type RouteStroke } from '../../../src/graphics/route-stroke'
import { editRoutePart, routePartOf, routeKey } from '../../../src/maps/routes/parts'
import { setRoute } from '../../../src/maps/routes/edit'
import { routeMode } from '../../../src/maps/routes/path'
import type { MapObject } from '../../../src/maps/map-places'
import type { MapRoute } from '../../../src/maps/world-types'

export function RouteMenu({ tools: t }: { tools: SelectionTools }) {
  const { atlas, road, editRoad } = t
  if (!road || !atlas) return null
  const r = atlas.routes![road.route]
  const point = t.menu?.local
  const corner = road.points.length > 0 && road.points.every((i) => r.via?.[i - 1]?.corner)
  return (
    <>
      {point && (
        <DropdownMenuItem onSelect={() => editRoad('insert', point)}>
          <MapPinPlus />
          {tr('여기에 경유점 추가')}
        </DropdownMenuItem>
      )}
      {road.points.length > 0 && (
        <DropdownMenuItem onSelect={() => editRoad('corner')}>
          {corner ? <Spline /> : <CornerDownRight />}
          {corner ? tr('부드러운 점으로') : tr('모서리로')}
        </DropdownMenuItem>
      )}
      {road.points.length === 1 && (
        <DropdownMenuItem onSelect={() => editRoad('branch')}>
          <GitFork />
          {tr('분기점으로 나누기')}
        </DropdownMenuItem>
      )}
      {!!r?.via?.length && (
        <DropdownMenuItem onSelect={() => editRoad('select')}>
          <List />{tr('이 노선의 경유점 모두 선택')}
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onSelect={() => editRoad('reverse')}>
        <ArrowLeftRight />
        {tr('노선 방향 바꾸기')}
      </DropdownMenuItem>
    </>
  )
}

type Props = {
  m: MapObject
  base: Path
  update: Update
  focusPart?: string
  selectPart: (key: string, m?: MapObject) => void
}
export function PageRoutes({ m, base, focusPart, selectPart, update }: Props) {
  const maps = useMaps()
  if (!m.routes?.length) return null
  const selected = routePartOf(m, focusPart)
  const index = selected?.route ?? 0
  const r = m.routes[index]
  const site = selected?.site
  const p = site != null ? r.via?.[site - 1] : undefined
  const key = routeKey(index)
  const patch = (fields: Partial<MapRoute>, merge?: string) =>
    update([[base, setRoute(m, index, { ...r, ...fields })]], merge)
  const coord = (axis: 'lon' | 'lat', value: number, merge?: string) => {
    if (!site || !p || !r.via) return
    patch({ via: r.via.with(site - 1, { ...p, [axis]: value }) }, merge)
  }
  const action = (which: 'reverse' | 'branch' | 'corner') => {
    const result = editRoutePart(m, { route: index, points: site ? [site] : [] }, which)
    if (result) selectPart(result.keys[0], result.next)
  }
  return (
    <Section name={tr('노선과 경유점')} open={!!selected}>
      <SelectControl
        label={tr('노선')}
        value={key}
        options={m.routes.map((q, i) => ({
          value: routeKey(i),
          label: tr('{0}{1} · 경유점 {2}개', (q.boundary ? tr('경계선 ') : tr('노선 ')), (i + 1), (q.via?.length ?? 0)),
        }))}
        onChange={(v) => selectPart(v)}
      />
      {r.via?.length ? (
        <SelectControl
          label={tr('경유점')}
          value={focusPart ?? key}
          options={[
            { value: key, label: tr('전체 노선') },
            ...r.via.map((_, j) => ({ value: routeKey(index, j + 1), label: tr('경유점 {0}', (j + 1)) })),
          ]}
          onChange={(v) => selectPart(v)}
        />
      ) : null}
      {p ? (
        <>
          <Numeric
            name={tr('경유점 경도')}
            value={p.lon}
            bounds={[-180, 180, 0.0001]}
            change={(v, k) => coord('lon', v, k)}
          />
          <Numeric
            name={tr('경유점 위도')}
            value={p.lat}
            bounds={[-90, 90, 0.0001]}
            change={(v, k) => coord('lat', v, k)}
          />
          <div className="science-row">
            <button onClick={() => action('corner')}>
              {p.corner ? <Spline /> : <CornerDownRight />}
              {p.corner ? tr('부드럽게') : tr('모서리로')}
            </button>
            <button onClick={() => action('branch')}>
              <GitFork />
              {tr('분기점으로')}
            </button>
          </div>
        </>
      ) : (
        !selected && (
          <div className="science-row">
            <button onClick={() => selectPart(key)}>
              <PencilLine />
              {tr('경유점 표시')}
            </button>
          </div>
        )
      )}
      <SelectControl
        label={tr('선의 용도')}
        value={r.boundary ?? 'route'}
        options={[
          { value: 'route', label: tr('노선') },
          { value: 'land', label: tr('경계선 · 육지 안에서만') },
          { value: 'free', label: tr('경계선 · 바다 포함') },
        ]}
        onChange={(v) =>
          update([
            [
              base,
              setRoute(m, index, asDrawnBoundary(r, v === 'route' ? undefined : v === 'land' ? 'land' : 'free')),
            ],
          ])
        }
      />
      {!r.boundary && (
        <SelectControl
          label={tr('노선 종류')}
          value={r.track ?? 'single'}
          options={[
            { value: 'single', label: tr('단선') },
            { value: 'double', label: tr('이중선') },
            { value: 'rail', label: tr('철도') },
          ]}
          onChange={(v) => patch(changeTrack(r, v === 'single' ? undefined : (v as RouteStroke['track'])))}
        />
      )}
      <SelectControl
        label={tr('선 연결')}
        value={routeMode(m, r)}
        options={[
          { value: 'straight', label: tr('직선') },
          { value: 'curve', label: tr('곡선') },
          { value: 'greatCircle', label: tr('대권 경로') },
        ]}
        onChange={(v) => patch({ mode: v as MapRoute['mode'] })}
      />
      <Numeric
        name={r.boundary ? tr('경계선 굵기') : tr('노선 굵기')}
        value={trackWidth(r)}
        bounds={[0.1, 120, 0.1]}
        change={(strokeWidth, k) => patch({ strokeWidth }, k)}
      />
      {r.track === 'double' && (
        <Numeric
          name={tr('안쪽 폭 (%)')}
          value={Math.round((r.innerRatio ?? 0.56) * 100)}
          bounds={[5, 95, 1]}
          change={(v, k) => patch({ innerRatio: v / 100 }, k)}
        />
      )}
      {r.track === 'rail' && (
        <Numeric
          name={tr('침목 간격')}
          value={r.tieSpacing ?? 4.4 * trackWidth(r)}
          bounds={[0.2, 400, 0.1]}
          change={(tieSpacing, k) => patch({ tieSpacing }, k)}
        />
      )}
      {r.boundary ? (
        <Numeric
          name={tr('경계선 불투명도 (%)')}
          value={(r.opacity ?? 1) * 100}
          bounds={[0, 100, 1]}
          change={(v, k) => patch({ opacity: v / 100 }, k)}
        />
      ) : (
        <SelectControl
          label={tr('화살표')}
          value={r.arrow ?? 'none'}
          options={[
            { value: 'none', label: tr('없음') },
            { value: 'end', label: tr('도착') },
            { value: 'start', label: tr('출발') },
            { value: 'both', label: tr('양쪽') },
          ]}
          onChange={(v) => patch({ arrow: v === 'none' ? undefined : (v as MapRoute['arrow']) })}
        />
      )}
      <div className="science-row">
        <button onClick={() => action('reverse')}>
          <ArrowLeftRight />
          {tr('방향 바꾸기')}
        </button>
        <button
          onClick={() =>
            r.boundary
              ? maps.edit(m, base, update, undefined, { route: index })
              : maps.edit(m, base, update, 'track')
          }
        >
          <PencilLine />
          {r.boundary ? tr('지도에서 경계 편집') : tr('노선 더 그리기')}
        </button>
      </div>
    </Section>
  )
}
