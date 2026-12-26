import { t as tr } from '../../src/i18n/index'
import { BoundaryList } from './boundaries/BoundaryList'
import { useRowWindow } from './useRowWindow'
import { SearchSelect } from '@/components/ui/search-select'
import { coordinateGrid, switchGrid } from '../../src/maps/coordinate-grid'
import { divisionKey } from '../../src/maps/division-index'
import { DivisionScope } from './DivisionControls'
import { CityResults } from './CityResults'
import { searchCities } from '../../src/maps/world-cities'
import { composeKorea } from '../../src/maps/map-compose'
import { useState, useMemo, useRef, useEffect, type MouseEvent } from 'react'
import {
  Check,
  ChevronDown,
  MapPinned,
  FileSpreadsheet,
  Search,
  Plus,
  X,
  ListFilter,
  Scan,
  AlertTriangle,
  LocateFixed,
  CheckCheck,
} from 'lucide-react'
import { changeLevel, changeScope, showPeninsula, koreaGroups } from '../../src/maps/korea-edit'
import { type KoreaMapMark, provinces } from '../../src/maps/korea-map'
import { koreaScope } from '../../src/maps/korea-geography'
import { visibleCountries } from '../../src/maps/world-scope'
import { countries, mapPlaces, placeName, provinceNames, searchPlaces } from '../../src/maps/map-places'
import { pinIndex } from '../../src/maps/map-labels'
import { regionFill } from '../../src/maps/map-regions'
import { areaLabel } from './area-label'
import { projectionNames } from '../../src/maps/world-projection'
import { changeProjection, fitWorld, frameCountries, worldViews } from '../../src/maps/map-edit'
import { modifier, toggle, type Studio, union } from './useMapStudio'

const levels = [
  ['province', tr('시도')],
  ['city', tr('시군')],
  ['district', tr('시군구')],
] as const
function KoreaScope({ s, m }: { s: Studio; m: KoreaMapMark }) {
  const [manual, customize] = useState(false)
  const [pending, offer] = useState<ReturnType<typeof changeLevel>>()
  useEffect(() => offer(undefined), [m])
  const scope = koreaScope(m)
  const current = m.peninsula
    ? 'peninsula'
    : m.include
      ? 'current'
      : scope.length === provinces.length
        ? ''
        : scope.join(' ')
  const options = [
    ...koreaGroups.filter((g) => g.ids.length !== 1),
    ...provinces.map((p) => ({ ids: [p.id], name: p.name })),
  ]
  const commit = (value: KoreaMapMark) => {
    s.change(value.view && (!m.include || value.include) ? value : composeKorea(value), [])
    offer(undefined)
    s.highlight('')
    s.setTool('select')
  }
  function level(next: KoreaMapMark['level']) {
    const result = changeLevel(m, next)
    if (result.conflicts.length) offer(result)
    else commit(result.map)
  }
  return (
    <>
      <div className="ms-row">
        <SearchSelect
          aria-label={tr('지도 범위')}
          value={current}
          onValueChange={(next) => {
            const ids = next
            if (ids === 'peninsula') {
              s.feature('peninsula')
              commit(showPeninsula(m))
            } else if (ids !== 'current') commit(changeScope(m, ids ? ids.split(' ') : []))
          }}
        >
          <option value="peninsula">{tr('한반도')}</option>
          {current !== 'peninsula' && !options.some((g) => g.ids.join(' ') === current) && (
            <option value={current}>{areaLabel(m)}</option>
          )}
          {options.map((g) => (
            <option key={g.name} value={g.ids.join(' ')}>
              {tr(g.name)}
            </option>
          ))}
        </SearchSelect>
        <button
          className="ms-field"
          data-ui-hint="" aria-description={tr('여러 시도를 조합해 표시')}
          aria-label={tr('시도 직접 조합')}
          aria-pressed={manual}
          onClick={() => customize(!manual)}
        >
          <ListFilter />
        </button>
      </div>
      {manual && (
        <div className="ms-provinces">
          {provinces.map((p) => (
            <button
              key={p.id}
              aria-pressed={scope.includes(p.id)}
              onClick={() => {
                const next = scope.length === provinces.length ? [p.id] : toggle(scope, p.id)
                commit(changeScope(m, next.sort()))
              }}
            >
              {provinceNames[p.id]}
            </button>
          ))}
          <button onClick={() => commit(changeScope(m, []))}>{tr('전국')}</button>
        </div>
      )}
      <div className="ms-segments" role="group" aria-label={tr('행정구역 단위')}>
        {levels.map(([key, name]) => (
          <button key={key} aria-pressed={m.level === key} onClick={() => level(key)}>
            {name}
          </button>
        ))}
      </div>
      {pending && (
        <div className="ms-note" role="alert">
          <p>{tr('단위가 바뀌면 {0}곳의 값이나 기호를 그대로 옮길 수 없습니다.', pending.conflicts.length)}</p>
          <div className="ms-row">
            <button onClick={() => offer(undefined)}>{tr('취소')}</button>
            <button className="ms-primary" onClick={() => commit(pending.map)}>
              {tr('제외하고 변경')}
            </button>
          </div>
        </div>
      )}
      {m.level === 'city' && <small>{tr('특별시·광역시와 일반구가 있는 시는 하나로 표시합니다.')}</small>}
    </>
  )
}
function WorldScope({ s }: { s: Studio }) {
  const { m } = s
  if (m.type !== 'worldMap') return null
  const plane = !!coordinateGrid(m)
  function show(grid: boolean) {
    if (grid === plane || m.type !== 'worldMap') return
    s.feature('grid')
    s.change(switchGrid(m, grid), s.points)
    s.setTool('select')
    s.highlight('')
    s.edit('')
  }
  const background = (
    <div className="ms-segments">
      <button aria-pressed={!plane} onClick={() => show(false)}>
        {tr('세계 지도')}
      </button>
      <button aria-pressed={plane} onClick={() => show(true)}>
        {tr('경위도 좌표망')}
      </button>
    </div>
  )
  if (plane)
    return (
      <>
        {background}
        <small>{tr('도시를 검색하거나 좌표를 붙여 넣으세요. 세계 지도로 돌아가도 지점과 경로가 유지됩니다.')}</small>
      </>
    )
  return (
    <>
      {background}
      <DivisionScope s={s} m={m} />
      {(m.include || m.exclude) && !m.divisions?.isolate && (
        <div className="ms-row">
          <small>{tr('배경 ')}{visibleCountries(m)?.length}{tr('개국')}</small>
          <button className="ms-field" onClick={() => s.showOnly()}>
            {tr('모든 국가 복원')}
          </button>
        </div>
      )}
      {!!m.exclude?.length && !m.divisions?.isolate && (
        <SearchSelect
          aria-label={tr('숨긴 국가 복원')}
          value=""
          onValueChange={(id) => {
            if (id) s.background([String(id)], false)
          }}
        >
          <option value="" disabled>
            {tr('숨긴 국가 {0}개 · 하나씩 복원', m.exclude.length)}
          </option>
          {countries
            .filter((p) => m.exclude?.includes(p.id))
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </SearchSelect>
      )}
      {!!m.exclude?.length && m.divisions && !m.divisions.isolate && (
        <small>{tr('주·도를 켠 국가는 배경에서도 표시됩니다.')}</small>
      )}
      <SearchSelect
        aria-label={tr('세계 지도 범위')}
        value=""
        onValueChange={(next) => {
          if (next) s.change(fitWorld(m, next), [])
        }}
      >
        <option value="" disabled>
          {tr('대륙·권역으로 이동')}
        </option>
        {Object.keys(worldViews).map((name) => (
          <option key={name} value={name}>
            {tr(name)}
          </option>
        ))}
      </SearchSelect>
      <div className="ms-row">
        <SearchSelect
          aria-label={tr('투영법')}
          value={m.projection ?? 'miller'}
          onValueChange={(next) => {
            const projection = next as NonNullable<typeof m.projection>
            s.change(changeProjection(m, projection))
          }}
        >
          {Object.entries(projectionNames).map(([value, label]) => (
            <option key={value} value={value}>
              {tr(label)}
            </option>
          ))}
        </SearchSelect>
      </div>
    </>
  )
}
export function MapSidebar({ s }: { s: Studio }) {
  const { m, ids, marked } = s
  const [query, filter] = useState('')
  const [tab, setTab] = useState<'all' | 'marked' | 'cities'>('all')
  const [asName, useName] = useState(false)
  const only = tab === 'marked'
  const cities = tab === 'cities'
  const results = useMemo(() => (cities ? searchCities(query) : []), [cities, query])
  function switchTo(tab: 'all' | 'cities' | 'marked') {
    setTab(tab)
    s.highlight('')
    filter('')
    s.search.current?.focus()
  }
  const anchor = useRef<string>('')
  const korea = m.type === 'koreaMap'
  const plane = !korea && !!coordinateGrid(m)
  const country = !korea && !plane && m.divisions ? divisionKey(m.divisions) : undefined
  const theme = !korea && !plane && !!m.divisions?.scheme
  useEffect(() => {
    filter('')
    setTab('all')
  }, [country, plane])
  const matches = useMemo(() => searchPlaces(s.places, query), [s.places, query])
  const pins = (m.pins ?? [])
    .map((_, i) => 'pin:' + i)
    .filter((id) => [s.title(id), s.label(id) ?? ''].some((t) => t.toLowerCase().includes(query.toLowerCase())))
  const choices = useMemo(() => {
    const all = [...pins, ...matches.map((p) => p.id)]
    if (!only) return all
    const matched = new Set(all)
    return marked.filter((id) => matched.has(id))
  }, [matches, only, marked, pins.join('|')])
  const borderList = s.tool === 'border' && s.mode === 'edit' && !korea && !plane
  const windowed = useRowWindow(cities || borderList ? 0 : choices.length, 32)
  const list = windowed.ref
  const fallback = useMemo(() => {
    if (!korea || !query.trim() || matches.length || only) return []
    return levels
      .flatMap(([level, name]) => {
        const candidates = { ...m, level, include: undefined }
        return searchPlaces(mapPlaces(candidates), query)
          .slice(0, 4)
          .map((p) => ({ p, level, name }))
      })
      .slice(0, 5)
  }, [s.places, query, only])
  useEffect(() => {
    list.current?.scrollTo({ top: 0 })
    anchor.current = ''
  }, [query, tab, s.places])
  useEffect(() => {
    if (!query && ids.length && list.current && !list.current.matches(':hover')) {
      const id = ids.at(-1)
      if (!cities && id) windowed.reveal(choices.indexOf(id))
    }
  }, [ids])
  function choose(id: string, e: MouseEvent) {
    if (query) s.feature('search')
    if (e.shiftKey && anchor.current && choices.includes(anchor.current)) {
      const a = choices.indexOf(anchor.current),
        b = choices.indexOf(id)
      const range = choices.slice(Math.min(a, b), Math.max(a, b) + 1)
      s.select(union(ids, a > b ? range.reverse() : range))
    } else {
      s.pick(id, modifier(e), true)
      anchor.current = id
    }
  }
  const scope = (
    <section className="ms-section ms-scope">
      <h3>
        <MapPinned />
        {tr('지도 범위')}
        <button className="ms-minor" data-ui-hint="" aria-label={tr('지역 패널 닫기')} onClick={() => s.side('canvas')}>
          <X />
        </button>
      </h3>
      {korea ? <KoreaScope key={m.level} s={s} m={m} /> : <WorldScope s={s} />}
    </section>
  )
  if (borderList)
    return (
      <aside className="ms-left">
        {scope}
        <BoundaryList key={s.border.listLayer} s={s} />
      </aside>
    )
  return (
    <aside className="ms-left">
      {scope}
      <div className="ms-list-head">
        <div className="ms-tabs">
          <button aria-pressed={tab === 'all'} onClick={() => switchTo('all')}>
            {plane
              ? tr('지점')
              : korea
                ? pins.length
                  ? tr('지역·지점')
                  : tr('지역')
                : country
                  ? theme
                    ? tr('권역')
                    : tr('주·도')
                  : tr('국가·지점')}
          </button>
          {!korea && (
            <button aria-pressed={cities} onClick={() => switchTo('cities')}>
              {tr('도시')}
            </button>
          )}
          <button aria-pressed={only} onClick={() => switchTo('marked')}>
            {tr('표시한 곳 ')}<small>{marked.length}</small>
          </button>
          <button
            aria-label={tr('목록에서 여러 지역 선택')}
            data-ui-hint="" aria-description={tr('클릭할 때마다 선택 추가·해제')}
            aria-pressed={s.additive}
            onClick={() => s.multi(!s.additive)}
          >
            <CheckCheck />
          </button>
        </div>
        <div className="ms-filter">
          <Search />
          <input
            ref={s.search}
            type="text"
            aria-label={tr('지명 검색')}
            placeholder={
              korea
                ? tr('지명 또는 지역 코드')
                : cities
                  ? tr('도시명 · 서울, Seoul')
                  : plane
                    ? tr('지점 번호 또는 기호')
                    : country
                      ? theme
                        ? tr('권역명 또는 코드')
                        : tr('주·도명 또는 코드')
                      : tr('국가명 또는 코드')
            }
            value={query}
            onChange={(e) => filter(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (cities) {
                if (e.key === 'Enter' && results[0]) {
                  e.preventDefault()
                  s.addCity(results[0], asName, modifier(e))
                  e.currentTarget.select()
                }
                return
              }
              if (e.key === 'Enter' && choices.length) {
                e.preventDefault()
                if (query) s.feature('search')
                s.pick(choices[0], modifier(e), true)
                e.currentTarget.select()
              }
            }}
          />
          {query ? (
            <button
              aria-label={tr('지명 검색 지우기')}
              onClick={() => {
                filter('')
                s.search.current?.focus()
              }}
            >
              <X />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
        {cities ? (
          <div className="ms-city-style ms-duo">
            <button aria-pressed={!asName} onClick={() => useName(false)}>
              {tr('기호로 찍기')}
            </button>
            <button aria-pressed={asName} onClick={() => useName(true)}>
              {tr('지명으로 찍기')}
            </button>
          </div>
        ) : (
          query &&
          !!choices.length && (
            <div className="ms-row ms-result">
              <small>{tr('{0}곳', choices.length)}</small>
              {s.tool === 'paint' && s.paint.action !== 'sample' && matches.length > 0 && (
                <button
                  onClick={() =>
                    s.paint.assign(
                      choices.filter((id) => pinIndex(id) < 0).map((id) => ({ id })),
                      s.paint.action === 'erase',
                    )
                  }
                >
                  {s.paint.action === 'erase' ? tr('결과 지우기') : tr('결과 칠하기')}
                </button>
              )}
              <button
                onClick={() => {
                  s.feature('search')
                  s.select(choices)
                }}
              >
                {tr('결과 모두 선택')}
              </button>
            </div>
          )
        )}
      </div>
      <div className="ms-places" ref={list} onPointerLeave={() => s.highlight('')}>
        {cities ? (
          <CityResults s={s} cities={results} asName={asName} />
        ) : (
          <>
            {!!windowed.before && <div aria-hidden style={{ height: windowed.before }} />}
            {choices.slice(windowed.first, windowed.end).map((id) => {
              const place = s.names.get(id)
              const row = s.rows.get(id)
              const index = ids.indexOf(id)
              const fill = row && regionFill(row, m.classes)
              return (
                <div
                  className="ms-place"
                  key={id}
                  data-place={id}
                  data-selected={index >= 0 || undefined}
                  data-hover={s.hover === id || undefined}
                  onPointerEnter={() => s.highlight(id)}
                >
                  <button
                    aria-pressed={index >= 0}
                    aria-label={s.title(id, true)}
                    onClick={(e) => choose(id, e)}
                    onDoubleClick={() => {
                      if (pinIndex(id) >= 0) {
                        s.select([id])
                        s.edit(id)
                        return
                      }
                      if (!korea) s.change(frameCountries(m, [id]), [id])
                    }}
                    data-ui-hint="" aria-description={s.title(id, true) + (place ? ' · ' + id : '') + (!s.byId.has(id) ? tr(' · 도곽 밖') : '')}
                  >
                    <span className="ms-order">
                      {index >= 0 ? (
                        ids.length > 1 ? (
                          index + 1
                        ) : (
                          <Check />
                        )
                      ) : fill ? (
                        <i style={{ background: fill }} />
                      ) : null}
                    </span>
                    <span className="ms-name">
                      {place?.name ?? s.title(id)}
                      {place?.group && <small>{place.group}</small>}
                    </span>
                    {s.issues.has(id) && <AlertTriangle className="ms-alert-icon" />}
                    {!s.byId.has(id) && <LocateFixed />}
                    {s.label(id) ? (
                      <strong>{s.label(id)}</strong>
                    ) : row?.value !== undefined ? (
                      <small>{row.value}</small>
                    ) : null}
                  </button>
                  <button
                    className="ms-add"
                    aria-label={s.title(id, true) + (index >= 0 ? tr(' 선택 해제') : tr(' 선택에 추가'))}
                    data-ui-hint="" aria-description={index >= 0 ? tr('선택 해제') : tr('선택에 추가')}
                    onClick={() => s.select(toggle(ids, id))}
                  >
                    {index >= 0 ? <X /> : <Plus />}
                  </button>
                </div>
              )
            })}
            {!!windowed.after && <div aria-hidden style={{ height: windowed.after }} />}
          </>
        )}
        {!cities && !choices.length && (
          <div className="ms-empty">
            <p>
              {plane && !query && !cities
                ? tr('지점 찍기(P)로 위치를 표시하거나 도시 탭에서 검색하세요.')
                : only && !query
                  ? tr('음영이나 기호를 지정하면 여기에 모입니다.')
                  : tr('현재 범위에 검색 결과가 없습니다.')}
            </p>
            {fallback.map(({ p, level, name }) => (
              <button
                key={level + p.id}
                className="ms-field"
                onClick={() => {
                  if (!korea) return
                  const result = changeLevel({ ...m, include: undefined }, level)
                  if (result.conflicts.length) {
                    s.notify(tr('값이 있는 지도입니다. 왼쪽 위에서 단위를 먼저 변경하세요.'))
                    return
                  }
                  s.feature('search')
                  s.change(result.map, [p.id])
                }}
              >
                {placeName(p)} <small>{name}</small>
                <ChevronDown />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="ms-list-bottom">
        {cities ? (
          s.points.length && !s.regions.length ? (
            <>
              <button
                onClick={() => {
                  s.frame()
                  s.side('canvas')
                }}
              >
                <Scan />
                {tr('선택 지점 맞춤')}
              </button>
              <small>{tr('Shift로 여러 곳 선택')}</small>
            </>
          ) : (
            <small>{tr('클릭 또는 Enter로 추가 · Shift로 여러 곳 선택')}</small>
          )
        ) : (
          <>
            <button
              disabled={!s.regions.length && !s.points.length}
              onClick={() => {
                s.frame()
                s.side('canvas')
              }}
              data-ui-hint="" aria-description={
                korea && (!s.points.length || s.regions.length)
                  ? tr('선택한 지역만 남기고 크기 맞추기')
                  : s.regions.length
                    ? country
                      ? theme
                        ? tr('선택한 권역에 도곽 맞추기')
                        : tr('선택한 주·도에 도곽 맞추기')
                      : tr('선택한 국가에 도곽 맞추기')
                    : tr('선택한 지점과 이동 경로가 보이도록 도곽 맞추기')
              }
            >
              <Scan />
              {plane
                ? tr('선택 지점 맞춤')
                : korea && (!s.points.length || s.regions.length)
                  ? tr('선택 지역만 보기')
                  : s.points.length && !s.regions.length
                    ? tr('선택 지점 맞춤')
                    : country
                      ? tr('선택 지역 확대')
                      : tr('선택 국가 확대')}
            </button>
            <button onClick={() => s.data(true)}>
              <FileSpreadsheet />
              {tr('자료 붙여넣기')}
            </button>
          </>
        )}
      </div>
    </aside>
  )
}
