import { t, localeTag } from '../../src/i18n/index'
import { PaintPanel } from './categories/PaintPanel'
import { captionFonts } from '../../src/maps/caption-style'
import { SearchSelect } from '@/components/ui/search-select'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { PinScalePanel } from './PinScalePanel'
import { WindPanel } from './wind/WindPanel'
import { PiePanel } from './PiePanel'
import { RegionLeaders, JoinLeaders } from './RegionLeaders'
import { useRef, useState } from 'react'
import {
  Check,
  ZoomIn,
  ChevronDown,
  AlignCenter,
  GripVertical,
  Mountain,
  Table2,
  CircleDashed,
  Columns3,
  CircleDot,
  Type,
  Trash2,
  ArrowUpRight,
  X,
  ScanLine,
  EyeOff,
  Pipette,
  Copy,
  ListOrdered,
  WandSparkles,
  Eraser,
  AlertTriangle,
} from 'lucide-react'
import { useRowWindow } from './useRowWindow'
import { rowsOf, fontOf, patchRows, mapRound } from '../../src/maps/map-edit'
import { pinIndex, changeLabels } from '../../src/maps/map-labels'
import type { MapRegion } from '../../src/maps/map-regions'
import { RegionPattern } from './RegionPattern'
import { PlaceLabel } from './PlaceLabel'
import { MapCardPanel } from './MapCardPanel'
import { PointStyle } from './MapPointStyle'
import { atCity } from '../../src/maps/world-cities'
import { sequences, type Studio } from './useMapStudio'
import { Toggle, Swatch, LabelField, Measure, mapPalette as palette } from './MapInputs'
import { MapClassesPanel } from './MapData'
import { AreaJoins } from './AreaJoins'
import { BoundaryPanel } from './boundaries/BoundaryPanel'
import { BorderControls } from './BorderControls'
import { LensControls } from './lens/LensControls'
import { DistrictControls } from './DistrictControls'
import { DetailControls } from './DetailControls'
import { ZonePanel, ZoneList } from './zones/ZonePanel'
import { RoutePanel } from './RouteControls'
import { MapAppearance } from './MapAppearance'

export function SymbolChoice({ s }: { s: Studio }) {
  return (
    <SearchSelect aria-label={t('기호 형식')} value={s.kind} onValueChange={s.sequence}>
      {sequences.map(([key, text]) => (
        <option key={key} value={key}>
          {text}
        </option>
      ))}
    </SearchSelect>
  )
}
function OrderList({ s }: { s: Studio }) {
  const range = useRowWindow(s.ids.length, 27)
  const drag = useRef('')
  const reorder = (a: string, b: string) => {
    const order = s.ids.slice()
    if (a === b || !order.includes(a) || !order.includes(b)) return
    order.splice(s.ids.indexOf(a), 1)
    order.splice(s.ids.indexOf(b), 0, a)
    s.select(order)
  }
  return (
    <div className="ms-order-list" ref={range.ref} onPointerLeave={() => s.highlight('')}>
      {!!range.before && <div aria-hidden style={{ height: range.before }} />}
      {s.ids.slice(range.first, range.end).map((id, offset) => {
        const i = range.first + offset
        return (
          <div
            key={id}
            className="ms-row"
            draggable
            onDragStart={(e) => {
              drag.current = id
              e.dataTransfer.setData('text/plain', String(i + 1))
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragEnd={() => {
              drag.current = ''
            }}
            onDragOver={(e) => {
              if (drag.current) e.preventDefault()
            }}
            onDrop={(e) => {
              e.preventDefault()
              reorder(drag.current, id)
            }}
            onPointerEnter={() => s.highlight(id)}
            data-hover={s.hover === id || undefined}
          >
            <GripVertical />
            <small>{i + 1}</small>
            <button
              onClick={() => s.select([id])}
              data-ui-hint="" aria-description={t('{0} 선택 · Alt ↑/↓ 순서 변경', s.title(id, true))}
              onKeyDown={(e) => {
                if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                  e.preventDefault()
                  reorder(id, s.ids[i + (e.key === 'ArrowUp' ? -1 : 1)])
                }
              }}
            >
              {s.title(id, true)}
            </button>
            {s.label(id) && <b>{s.label(id)}</b>}
            <button data-ui-hint="" aria-label={t('{0} 제외', s.title(id))} onClick={() => s.select(s.ids.filter((key) => key !== id))}>
              <X />
            </button>
          </div>
        )
      })}
      {!!range.after && <div aria-hidden style={{ height: range.after }} />}
    </div>
  )
}
function ProofList({ s }: { s: Studio }) {
  const [copied, show] = useState(false)
  const rows = s.symbols.map((id) => [s.label(id)!, s.title(id, true), s.rows.get(id)?.value ?? ''])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText([[t('기호'), t('지명'), t('값')], ...rows].map((c) => c.join('\t')).join('\n'))
      show(true)
    } catch {
      s.notify(t('클립보드에 접근할 수 없습니다. 지명 목록을 드래그해 복사하세요.'))
    }
  }
  return (
    <section className="ms-section ms-proof">
      <h3>
        <ScanLine />
        {t('기호와 지명 ')}<small>{rows.length}</small>
        <button data-ui-hint="" aria-label={t('기호와 지명 표 복사')} disabled={!rows.length} onClick={() => void copy()}>
          {copied ? <Check /> : <Copy />}
        </button>
      </h3>
      <small>{t('파란 지명은 검수 화면에서만 보입니다. ‘학생용’에서 최종 도판을 확인하세요.')}</small>
      <div className="ms-proof-list" onPointerLeave={() => s.highlight('')}>
        {s.symbols.map((id, i) => {
          const issue = s.issues.get(id)?.join(', ')
          return (
            <button
              key={id}
              onPointerEnter={() => s.highlight(id)}
              aria-pressed={s.ids.includes(id)}
              onClick={() => s.select([id])}
              data-ui-hint="" aria-description={issue}
            >
              <b>{rows[i][0]}</b>
              <span>
                {rows[i][1]}
                {(issue || !s.byId.has(id)) && <small>{issue || t('도곽 밖')}</small>}
              </span>
              <small>{rows[i][2]}</small>
            </button>
          )
        })}
      </div>
      {s.issues.size > 0 && (
        <button className="ms-field" onClick={() => s.arrange(true)}>
          <WandSparkles />
          {t('전체 기호 위치 정리')}
        </button>
      )}
    </section>
  )
}
function RegionStyle({ s }: { s: Studio }) {
  const first = s.rows.get(s.regions[0])
  const uniform = <K extends keyof MapRegion>(key: K) =>
    s.regions.every((id) => s.rows.get(id)?.[key] === first?.[key]) ? first?.[key] : undefined
  const color = uniform('fill')
  const size = fontOf(s.m)
  return (
    <section className="ms-section">
      <h3>
        <Pipette />
        {t('지역 음영')}
        <button
          className="ms-link"
          disabled={s.regions.every((id) => s.rows.get(id)?.fill === undefined)}
          onClick={() => s.style({ fill: undefined })}
        >
          {s.m.classes ? t('구간 색상') : t('없음')}
        </button>
      </h3>
      <div className="ms-palette">
        {palette.map((fill, i) => (
          <button
            key={fill}
            data-ui-hint=""
            aria-label={t('음영 {0}', i)}
            aria-pressed={color === fill}
            style={{ background: fill, color: i > 3 ? 'white' : '#292929' }}
            onClick={() => s.style({ fill })}
          >
            {color === fill && <Check />}
          </button>
        ))}
        <Swatch
          label={t('사용자 지정 색')}
          color={color ?? '#aaaaff'}
          change={(fill) => s.style({ fill }, 'region-color')}
        />
      </div>
      <div className="ms-row">
        <Toggle checked={!!uniform('radius')} change={(v) => s.style({ radius: v ? mapRound(size * 0.16) : 0 })}>
          <CircleDot />
          {t('중심점')}
        </Toggle>
        {!!uniform('radius') && (
          <Measure
            name={t('반경')}
            min={0}
            value={first!.radius!}
            onChange={(radius, key) => s.style({ radius }, key)}
          />
        )}
      </div>
      <RegionPattern s={s} />
      {s.m.type === 'worldMap' &&
        s.m.divisions &&
        !s.points.length &&
        (['between', 'outline'] as const).map((mode) => {
          if (mode === 'between' && s.regions.length < 2) return null
          const edges = s.border.fromDivisions(s.regions, mode)
          return edges.length ? (
            <button key={mode} className="ms-field" onClick={() => s.border.open('divisions', edges)}>
              <ScanLine />
              {mode === 'between' ? t('선택 지역 사이 경계 편집') : t('선택 지역 외곽 경계 편집')}
              <small>{edges.length}</small>
            </button>
          ) : null
        })}
      {s.m.type === 'worldMap' && s.regions.length > 1 && !!s.border.fromRegions(s.regions).length && (
        <button className="ms-field" onClick={() => s.border.open('borders', s.border.fromRegions(s.regions))}>
          <ScanLine />
          {t('선택국 사이 국경선 편집')}
        </button>
      )}
      {s.m.type === 'worldMap' && !s.m.divisions && (
        <>
          {!s.points.length && (
            <div className="ms-scope-actions">
              <button
                className="ms-field"
                data-ui-hint="" aria-description={t('선택한 국가만 남깁니다. 다른 국가의 데이터는 보관됩니다.')}
                onClick={() => s.showOnly(s.regions)}
              >
                <ScanLine />
                {t('선택 국가만 표시')}
              </button>
              <button
                className="ms-field"
                aria-label={t('선택 국가 숨기기')}
                data-ui-hint="" aria-description={t('이 국가들만 숨깁니다. 다른 지역과 저장한 표시는 유지됩니다.')}
                onClick={() => s.background(s.regions, true)}
              >
                <EyeOff />
                {t('숨기기')}
              </button>
            </div>
          )}
          <BorderControls s={s} m={s.m} />
          <AreaJoins s={s} m={s.m} />
        </>
      )}
    </section>
  )
}
function Labels({ s }: { s: Studio }) {
  const { m, ids } = s
  const tag = ids.length === 1 ? ids[0] : ''
  const size = fontOf(m)
  const has = ids.some((id) => s.label(id) || s.byId.get(id)?.row.leaderOnly)
  const canName = s.points.every((id) => {
    const point = m.pins?.[pinIndex(id)]
    return point && !!atCity(point)
  })
  const one = s.byId.get(ids[0])
  const allLeaders = ids.every((id) => s.byId.get(id)?.row.leader)
  const focus = (id: string) => s.byId.get(id)
  return (
    <section className="ms-section">
      <h3>
        <Type />
        {t('기호와 지명')}
        {has && (
          <button data-ui-hint="" aria-label={t('기호 비우기')} onClick={() => s.change(changeLabels(m, ids, () => ({ label: '' })))}>
            <Eraser />
          </button>
        )}
      </h3>
      {tag && !one?.row.card && (
        <LabelField
          label={t('선택 기호')}
          multiline
          placeholder={t('기호나 지명 입력 · Shift+Enter 줄바꿈')}
          value={s.label(tag) ?? ''}
          change={(label) => s.change(changeLabels(m, ids, () => ({ label })))}
        />
      )}
      <JoinLeaders s={s} />
      <PlaceLabel s={s} />
      <MapCardPanel s={s} />
      <div className="ms-row">
        <SymbolChoice s={s} />
        <button className="ms-primary" onClick={() => s.mark()} data-ui-hint="" aria-description={t('선택 순서대로 기호를 배치합니다')}>
          <ListOrdered />
          {t('기호 넣기')}
        </button>
      </div>
      <div className="ms-row">
        {canName && (
          <button className="ms-field" onClick={() => s.mark(ids, 'name')}>
            {t('지명 넣기')}
          </button>
        )}
        <button className="ms-field" disabled={!has} onClick={() => s.arrange()}>
          <WandSparkles />
          {t('겹침 정리')}
        </button>
      </div>
      {has && (
        <>
          <div className="ms-row">
            <Toggle
              checked={allLeaders}
              change={(on) =>
                s.change(
                  changeLabels(m, ids, (id) => {
                    const q = focus(id)
                    if (on && q && Math.hypot(q.dx, q.dy) < q.size * 0.6)
                      return {
                        leader: on,
                        dx: mapRound((q.x > m.width / 2 ? -1 : 1) * 1.25 * q.size),
                        dy: mapRound((q.y > m.height / 2 ? -1 : 1) * q.size),
                      }
                    return { leader: on }
                  }),
                )
              }
            >
              <ArrowUpRight />
              {t('지시선')}
            </Toggle>
            <button
              className="ms-field"
              onClick={() => s.change(changeLabels(m, ids, () => ({ dx: 0, dy: 0, leader: false })))}
            >
              <AlignCenter />
              {t('가운데')}
            </button>
          </div>
          {allLeaders && <RegionLeaders s={s} />}
          {ids.every((id) => !focus(id)?.row.card) && (
            <div className="ms-duo">
              <SearchSelect
                aria-label={t('지도 글꼴')}
                value={one?.row.labelFont ?? 'auto'}
                onValueChange={(v) => {
                  const labelFont = captionFonts.find((face) => face === v)
                  s.change(
                    changeLabels(m, ids, () => ({ labelFont })),
                    ids,
                  )
                }}
              >
                <option value="auto">{t('기본 글꼴')}</option>
                <option value="gothic">{t('고딕')}</option>
                <option value="gothic-native">{t('고딕 · 원래 폭')}</option>
                <option value="serif">{t('명조')}</option>
                <option value="math">{t('수학 기호')}</option>
              </SearchSelect>
              <Measure
                name={t('줄 간격')}
                unit="%"
                min={50}
                max={400}
                step={1}
                value={Math.round((one?.row.labelLeading ?? 1.12) * 10000) / 100}
                onChange={(v, k) =>
                  s.change(
                    changeLabels(m, ids, () => ({ labelLeading: v / 100 })),
                    ids,
                    k,
                  )
                }
              />
            </div>
          )}
          <div className="ms-row">
            <Swatch
              label={t('기호 글자색')}
              color={one?.row.labelFill ?? '#101010'}
              change={(labelFill) =>
                s.change(
                  changeLabels(m, ids, () => ({ labelFill })),
                  ids,
                  'letter-color',
                )
              }
            />
            <Measure
              name={t('글자 크기')}
              value={one?.size ?? size}
              onChange={(fontSize, k) =>
                s.change(
                  changeLabels(m, ids, () => ({ fontSize })),
                  ids,
                  k,
                )
              }
            />
          </div>
          <div className="ms-row">
            <Measure
              name={t('흰 테두리')}
              min={0}
              max={30}
              value={one?.row.haloWidth ?? (one?.pin ? 0 : (one?.size ?? size) * 0.17)}
              onChange={(haloWidth, k) =>
                s.change(
                  changeLabels(m, ids, () => ({ haloWidth })),
                  ids,
                  k,
                )
              }
            />
            {allLeaders && (
              <Measure
                name={t('지시선 굵기')}
                min={0.1}
                max={20}
                value={one?.row.leaderWidth ?? 0.85}
                onChange={(leaderWidth, k) =>
                  s.change(
                    changeLabels(m, ids, () => ({ leaderWidth })),
                    ids,
                    k,
                  )
                }
              />
            )}
            {s.points.length > 0 && s.points.length === ids.length && (
              <Measure
                name={t('글자 회전')}
                min={-180}
                max={180}
                step={1}
                unit="°"
                value={one?.pin?.labelAngle ?? 0}
                onChange={(labelAngle, k) =>
                  s.change(
                    { ...m, pins: m.pins?.map((q, i) => (ids.includes('pin:' + i) ? { ...q, labelAngle } : q)) },
                    ids,
                    k,
                  )
                }
              />
            )}
          </div>
          {tag && s.issues.has(tag) && (
            <p className="ms-note">
              <AlertTriangle />
              {s.issues.get(tag)!.join(' · ')}
            </p>
          )}
        </>
      )}
    </section>
  )
}
export function MapInspector({ s }: { s: Studio }) {
  const { m, ids } = s
  const lining = s.mode === 'edit' && s.tool === 'border' && m.type === 'worldMap'
  const painting = s.mode === 'edit' && s.tool === 'paint'
  const zonePanel = s.mode === 'edit' && (s.zone.row || s.tool === 'zone')
  const routePanel = s.mode === 'edit' && (s.road.row || s.tool === 'track')
  const plane = m.type === 'worldMap' && !!coordinateGrid(m)
  return (
    <aside className="ms-right">
      <button className="ms-minor" aria-label={t('속성 패널 닫기')} onClick={() => s.side('canvas')}>
        <X />
      </button>
      {s.mode === 'proof' && <ProofList s={s} />}
      {s.mode === 'print' && (
        <section className="ms-section">
          <h3>{t('학생용 미리보기')}</h3>
          <p>{t('글자와 경계가 또렷한지 확인하세요. 편집용 표시와 조작점은 보이지 않습니다.')}</p>
          <button className="ms-field" onClick={() => s.setMode('edit')}>
            {t('편집으로 돌아가기')}
          </button>
        </section>
      )}
      {s.mode === 'edit' && s.section && (
        <section className="ms-section">
          <button className="ms-field" onClick={() => s.openSection(true)}>
            <Mountain />
            {t('지형 단면도 만들기')}
          </button>
          <p>
            {t('지점 간 거리 약 {0} km · 고도 자료 입력', s.section.distance.toLocaleString(localeTag(), { maximumFractionDigits: 4 }))}
          </p>
        </section>
      )}
      {routePanel && <RoutePanel s={s} />}
      {zonePanel && <ZonePanel s={s} />}
      {painting && <PaintPanel s={s} />}
      {lining && <BoundaryPanel s={s} m={m} />}
      {!lining && !painting && !routePanel && !zonePanel && s.mode !== 'print' && (
        <>
          {m.categories && s.tool === 'select' && !plane && (
            <section className="ms-section">
              <button className="ms-field" onClick={() => s.paint.open()}>
                <Pipette />
                {t('색과 무늬 편집 · {0}개 분류', m.categories.groups.length)}
              </button>
            </section>
          )}
          {s.mode === 'edit' && s.tool === 'select' && !s.ids.length && s.m.zones?.length ? (
            <ZoneList s={s} />
          ) : null}
          {s.tool === 'stamp' && (
            <section className="ms-section ms-stamping">
              <h3>
                {t('다음 기호 ')}<b>{s.next}</b>
              </h3>
              <SymbolChoice s={s} />
              <Toggle checked={s.paintOnStamp} change={s.stampFill}>
                {t('지역도 함께 칠하기')}
              </Toggle>
              <button className="ms-field" onClick={() => s.setTool('select')}>
                <Check />
                {t('기호 찍기 완료')}
              </button>
            </section>
          )}
          {m.type === 'koreaMap' && !!m.lenses?.length && !ids.length && <LensControls s={s} m={m} />}
          {m.type === 'koreaMap' && m.districtView && !ids.length && <DistrictControls m={m} s={s} />}
          {ids.length ? (
            <>
              <section className="ms-section ms-selection">
                <h3>
                  {ids.length === 1 ? s.title(ids[0], true) : t('{0}곳 선택', ids.length)}
                  <button onClick={() => s.select([])} data-ui-hint="" aria-description={t('선택 해제')} aria-label={t('지도 선택 해제')}>
                    <X />
                  </button>
                </h3>
                {!plane && (
                  <button className="ms-field" onClick={s.enlargeSelection} disabled={!s.atlas.ready}>
                    <ZoomIn />
                    {s.enlargeLabel}
                  </button>
                )}
                {s.canEnclose && (
                  <button className="ms-field" onClick={s.enclose}>
                    <CircleDashed />
                    {t('점선으로 묶기')}
                  </button>
                )}
                {s.canSheet && (
                  <button className="ms-field" disabled={!s.atlas.ready} onClick={() => s.worksheet(true)}>
                    <Table2 />
                    {t('지도와 자료표 만들기')}
                  </button>
                )}
                {s.canCompare && (
                  <button className="ms-field" disabled={!s.atlas.ready} onClick={() => s.choices(true)}>
                    <Columns3 />
                    {t('비교 보기 만들기')}
                  </button>
                )}
                {ids.length > 1 && <OrderList s={s} />}
                {ids.length > 1 && <small>{t('왼쪽 손잡이를 끌면 기호를 넣을 순서가 바뀝니다.')}</small>}
              </section>
              {s.regions.length > 0 && <RegionStyle s={s} />}
              {s.points.length > 0 && <WindPanel s={s} />}
              {s.points.length > 0 && <PiePanel s={s} />}
              {s.points.length > 0 && <PinScalePanel s={s} />}
              {s.points.length > 0 && <PointStyle s={s} m={m} />}
              {s.tool !== 'stamp' && <Labels s={s} />}
              <button
                className="ms-danger ms-delete"
                disabled={!ids.some((id) => s.marked.includes(id))}
                onClick={() => s.remove()}
              >
                <Trash2 />
                {t('선택한 표시 지우기')}
              </button>
            </>
          ) : (
            s.tool !== 'stamp' &&
            !s.districts.length && (
              <section className="ms-section">
                {plane ? (
                  <>
                    <h3>{t('좌표로 지점 표시')}</h3>
                    <p>
                      {t('좌표망을 눌러 지점을 찍으세요. 눈금 글자는 끌어서 옮기거나 두 번 클릭해 바꿀 수 있습니다.')}
                    </p>
                    <button className="ms-primary" onClick={() => s.setTool('point')}>
                      {t('지점 찍기 · P')}
                    </button>
                  </>
                ) : (
                  <>
                    <h3>{t('지역 표시')}</h3>
                    <p>
                      {t('지도를 누르거나 왼쪽에서 지명을 검색하세요. 여러 곳을 선택해 기호와 음영을 한 번에 넣을 수 있습니다.')}
                    </p>
                    <button className="ms-primary" onClick={() => s.setTool('stamp')}>
                      <ListOrdered />
                      {t('순서대로 기호 찍기')}
                    </button>
                  </>
                )}
                {s.symbols.length > 0 && (
                  <button className="ms-field" onClick={() => s.arrange(true)}>
                    <WandSparkles />
                    {t('전체 기호 위치 정리')}
                  </button>
                )}
              </section>
            )
          )}
          {!s.ids.length && !!m.pins?.length && (
            <>
              <WindPanel s={s} />
              <PiePanel s={s} />
              <PinScalePanel s={s} />
            </>
          )}
          {m.type === 'worldMap' && !plane && <DetailControls m={m} s={s} />}
          {m.type === 'koreaMap' && (!m.districtView || !!ids.length) && <DistrictControls m={m} s={s} />}
          <MapAppearance s={s} />
          {!plane && <MapClassesPanel s={s} />}
          {(plane ? !!m.pins?.length : !!rowsOf(m).length) && (
            <details className="ms-accordion">
              <summary>
                <ChevronDown />
                {t('기호 관리')}<small>{t('{0}개', s.symbols.length)}</small>
              </summary>
              <section className="ms-section">
                <button className="ms-field" disabled={!s.symbols.length} onClick={() => s.select(s.symbols)}>
                  {t('기호 모두 선택')}
                </button>
                <button
                  className="ms-field"
                  onClick={() =>
                    s.change(
                      patchRows(
                        m,
                        s.marked.filter((id) => pinIndex(id) < 0),
                        (r) => ({ ...r, dx: 0, dy: 0, leader: false }),
                      ),
                    )
                  }
                >
                  {t('지역 기호 위치 초기화')}
                </button>
              </section>
            </details>
          )}
        </>
      )}
    </aside>
  )
}
