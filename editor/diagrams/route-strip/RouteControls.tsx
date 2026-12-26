import { t } from '../../../src/i18n/index'
import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Route,
  Merge,
  Circle,
  Square,
  Split,
  Plus,
  Trash2,
  Copy,
  UnfoldHorizontal,
  RotateCcw,
  MapPinPlus,
} from 'lucide-react'
import {
  type RouteStripMark as Strip,
  type RouteRow,
  routeRows,
  routeStops,
} from '../../../src/diagrams/route-strip/types'
import {
  addRoute,
  toggleRouteHub,
  hubKey,
  patchStop,
  insertStop,
  routeStripPart,
  removeRouteStripPart,
  spaceRow,
  rowKey,
  legKey,
  stopKey,
  type RouteChange,
} from '../../../src/diagrams/route-strip/edit'
import { routeTotal, routeWeights } from '../../../src/diagrams/route-strip/distance'
import { routeLayout, fitRouteWidth, type RouteLayout } from '../../../src/diagrams/route-strip/layout'
import { routeSheet } from '../../../src/diagrams/route-strip/sheet'
import { Spreadsheet } from '../../charts/Spreadsheet'
import { InspectorText, Numeric, Section } from '../../properties/PropertyControls'
import { Toggle } from '../../properties/DialFields'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields } from '../../properties/OffsetFields'
import './strip.css'

type Props = ScienceProps<Strip>
function title(row: RouteRow, m: Strip) {
  const name = (i: number) => row.stops.at(i)?.label?.text || row.stops.at(i)?.caption?.text || row.stops.at(i)!.id
  if (m.hub) return name(0) + (row.reverse ? ' ← ' : ' → ') + m.hub.label.text
  return row.reverse ? name(-1) + ' ← ' + name(0) : name(0) + ' → ' + name(-1)
}
function Rows({ m, i, choose }: { m: Strip; i: number; choose: (i: number) => void }) {
  if (m.rows.length === 1) return null
  return (
    <div className="rs-rows">
      {m.rows.map((r, n) => (
        <button key={r.id} aria-pressed={n === i} onClick={() => choose(n)} data-ui-hint="" aria-description={t('경로 {0} 선택', (n + 1))}>
          <span>{n + 1}</span>
          <span>{title(r, m)}</span>
          <span>{routeTotal(r)}</span>
        </button>
      ))}
    </div>
  )
}
function DataPanel({ initial, mark: m, base, update }: Props & { initial: number }) {
  const [current, choose] = useState(initial)
  const i = Math.min(current, m.rows.length - 1)
  return (
    <>
      <Rows m={m} i={i} choose={choose} />
      <Spreadsheet
        key={m.rows[i].id}
        title={t('경로 {0} 지점표', (i + 1))}
        sheet={routeSheet(m, base, i)}
        update={update}
      />
      <p className="science-help">
        {t('출발지부터 지점명과 직전 구간 거리를 차례로 붙여넣으세요. 첫 줄의 거리는 비웁니다. 위치를 비우면 자동 배치됩니다.')}
      </p>
      <p className="science-help">
        {m.hub
          ? t('마지막 지점명은 비워 두면 공통 도착지로 연결됩니다. 이름을 입력하면 합류점에도 기호가 생깁니다.')
          : t('지점명은 양 끝의 원 안과 경유지 위에 표시됩니다. 보조 글자는 반대쪽 자리입니다.')}
      </p>
    </>
  )
}
function Stop({ i, j, geometry: g, props }: { i: number; j: number; geometry: RouteLayout; props: Props }) {
  const { mark: m, update, base, selectPart, focusPart } = props
  const fields = controls(props),
    { num, toggle, text, clear } = fields
  const { stops } = g.rows[i],
    { end, at, spec: s, radius, fill } = stops[j]
  const p = ['rows', i, 'stops', j]
  const part = routeStripPart(m, focusPart)
  const leg = part?.kind === 'leg' || (part?.kind === 'text' && part.field === 'distance')
  const name = !j ? t('출발지') : end ? (m.hub ? t('합류점') : t('도착지')) : t('경유지 {0}', j)
  const dist = !!j && (
    <InspectorText
      key={s.id}
      name={t('앞 구간 거리')}
      value={s.distance?.text ?? ''}
      change={(v) =>
        update(
          [[base, patchStop(m, i, j, { distance: v ? { ...s.distance, text: v } : undefined })]],
          JSON.stringify([...base, ...p, 'distance']),
        )
      }
    />
  )
  const add = () => {
    const a = insertStop(m, i, j)
    if (a.key) selectPart(a.key, a.next)
  }
  if (leg)
    return (
      <Section name={t('{0}번째 구간', j)}>
        {dist}
        <div className="science-row">
          <button onClick={() => selectPart(stopKey(i, j - 1))}>
            <ArrowLeft />{t('앞 지점')}
          </button>
          <button onClick={() => selectPart(stopKey(i, j))}>
            {t('다음 지점')}
            <ArrowRight />
          </button>
        </div>
        <div className="science-row">
          <button disabled={stops.length >= routeStops} onClick={add}>
            <MapPinPlus />{t('이 구간에 경유지 추가')}
          </button>
        </div>
        {s.distance && (
          <details className="science-detail">
            <summary>{t('거리 글자 배치')}</summary>
            {num([...p, 'distance', 'dx'], t('가로 이동'), 0)}
            {num(
              [...p, 'distance', 'dy'],
              t('세로 이동'),
              g.rows[i].labels.find((q) => q.j === j && q.field === 'distance')?.dy ?? 0,
            )}
            {num([...p, 'distance', 'fontSize'], t('거리 글자 크기'), g.fs * 0.92, 1, 160)}
            {toggle([...p, 'distance', 'knockout'], t('뒤쪽 선 가리기'))}
          </details>
        )}
      </Section>
    )
  return (
    <Section name={name}>
      {(end ? (['label', 'caption'] as const) : (['caption', 'label'] as const)).map((k) => {
        return (
          <OffsetFields
            fields={fields}
            key={k}
            p={[...p, k]}
            value={s[k]}
            label={k === 'label' ? (g.hub?.squareStops ? t('기호 안 글자') : t('원 안 글자')) : t('지점명')}
            fs={g.fs * (k === 'label' ? 1 : 0.86)}
          />
        )
      })}
      {dist}
      {!end && (
        <Numeric
          name={t('출발지에서 %')}
          bounds={[stops[j - 1].at * 100 + 0.001, stops[j + 1].at * 100 - 0.001, 0.1]}
          value={+(at * 100).toFixed(4)}
          change={(v, key) =>
            update([[base, patchStop(m, i, j, { at: v / 100 })]], key ?? JSON.stringify([...p, 'at']))
          }
        />
      )}
      {!!s.caption && toggle([...p, 'below'], t('지점명을 아래에'))}
      {stops[j].bend ? (
        <p className="science-help">{t('기호 안 글자를 넣으면 이 위치에 합류점이 표시됩니다.')}</p>
      ) : (
        <>
          {num([...p, 'radius'], g.hub?.squareStops ? t('이 지점 반폭') : t('이 지점 반지름'), radius, 1, 200)}
          {text([...p, 'fill'], t('지점 색'), fill)}
        </>
      )}
      <div className="science-row">
        {!end && s.at != null && (
          <button onClick={() => clear([...p, 'at'])}>
            <RotateCcw />
            {t('위치 자동')}
          </button>
        )}
        {!end && (
          <button className="remove" onClick={() => selectPart(rowKey(i), removeRouteStripPart(m, stopKey(i, j)))}>
            <Trash2 />
            {t('경유지 삭제')}
          </button>
        )}
        {end && (
          <button onClick={() => selectPart(rowKey(i))}>
            <Route />
            {t('경로 편집')}
          </button>
        )}
      </div>
    </Section>
  )
}
export function RouteControls(props: Props) {
  const { mark: m, focusPart, selectPart, dataTab } = props
  const fields = controls(props),
    { num, text, toggle, change } = fields
  const part = routeStripPart(m, focusPart),
    i = part?.i ?? 0
  if (dataTab) return <DataPanel initial={i} {...props} />
  const j = part && part.kind !== 'row' && part.kind !== 'hub' ? part.j : undefined
  const g = routeLayout(m),
    r = g.rows[i],
    row = r.row
  const apply = ({ next, key }: RouteChange) => (key ? selectPart(key, next) : change(next))
  const fit = fitRouteWidth(m, g)
  const pinned = row.stops.some((q) => q.at != null)
  const canScale = !!routeWeights(row)
  const insert =
    j == null
      ? r.legs.reduce((b, l) => (l.room > b.room ? l : b)).j
      : Math.max(1, Math.min(r.stops.length - 1, j + (part?.kind === 'leg' ? 0 : 1)))
  return (
    <>
      {(g.hub || m.rows.length > 1) && (
        <Section name={t('공통 도착지')}>
          {g.hub && (
            <>
              {text(['hub', 'label', 'text'], t('도착지 이름'))}
              <div className="science-row" role="group" aria-label={t('지점 모양')}>
                <button aria-pressed={g.hub.squareStops} onClick={() => fields.set(['hub', 'squareStops'], true)}>
                  <Square />
                  {t('네모 지점')}
                </button>
                <button
                  aria-pressed={!g.hub.squareStops}
                  onClick={() => fields.set(['hub', 'squareStops'], false)}
                >
                  <Circle />
                  {t('원형 지점')}
                </button>
              </div>
              {num(['hub', 'radius'], t('도착지 반지름'), g.hub.radius, 1, 400)}
              {num(['hub', 'gap'], t('화살촉과 원 간격'), g.hub.gap, 0, 500)}
              <details className="science-detail">
                <summary>{t('거리와 위치')}</summary>
                {num(['hub', 'reach'], t('합류 구간 너비'), g.hub.reach, g.hub.minReach, 3000)}
                {num(['hub', 'dy'], t('중앙에서 세로 이동'), 0, -2000, 2000)}
                {num(['hub', 'label', 'fontSize'], t('이름 크기'), g.fs, 1, 200)}
                {text(['hub', 'fill'], t('도착지 색'), g.hub.fill)}
              </details>
            </>
          )}
          <div className="science-row">
            <button onClick={() => selectPart(m.hub ? rowKey(i) : hubKey, toggleRouteHub(m))}>
              {g.hub ? (
                <>
                  <Split />
                  {t('도착지 분리')}
                </>
              ) : (
                <>
                  <Merge />
                  {t('도착지 하나로 모으기')}
                </>
              )}
            </button>
          </div>
        </Section>
      )}
      {j != null && <Stop i={i} j={j} props={props} geometry={g} />}
      <Section name={m.rows.length === 1 ? t('이동 경로') : t('경로 비교')}>
        <Rows m={m} i={i} choose={(n) => selectPart(rowKey(n))} />
        <div className="rs-stops">
          {row.stops.map((s, k) => (
            <div key={s.id}>
              <button
                aria-pressed={j === k && part?.kind !== 'leg'}
                onClick={() => selectPart(stopKey(i, k))}
                data-ui-hint="" aria-description={t('경로 {0} 지점 {1} 선택', (i + 1), (k + 1))}
              >
                <span style={{ background: r.stops[k].fill }} />
                <span>{s.caption?.text || s.label?.text || (r.stops[k].bend ? t('합류점') : s.id)}</span>
              </button>
              {k > 0 && (
                <button
                  aria-pressed={part?.kind === 'leg' && k === j}
                  onClick={() => selectPart(legKey(i, k))}
                  data-ui-hint="" aria-description={t('{0}번째 구간 편집', k)}
                >
                  {s.distance?.text || t('거리 입력')}
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="science-row">
          <button
            onClick={() => apply(insertStop(m, i, insert))}
            disabled={r.stops.length >= routeStops}
            data-ui-hint="" aria-description={t('{0}번째 구간에 경유지 추가', insert)}
          >
            <MapPinPlus />
            {t('경유지 추가')}
          </button>
          <button onClick={() => apply(addRoute(m, i, true))} disabled={m.rows.length >= routeRows}>
            <Copy />
            {t('경로 복제')}
          </button>
        </div>
        <div className="science-row">
          <button disabled={m.rows.length >= routeRows} onClick={() => apply(addRoute(m, i))}>
            <Plus />{t('빈 경로 추가')}
          </button>
          {m.rows.length > 1 && (
            <button
              className="remove"
              onClick={() => selectPart(rowKey(Math.max(0, i - 1)), removeRouteStripPart(m, rowKey(i)))}
            >
              <Trash2 />
              {t('경로 삭제')}
            </button>
          )}
        </div>
        <p className="science-help">
          {t('지점은 좌우로, 경로는 위아래로 끕니다. 글자를 더블클릭하거나 데이터 탭에 지점표를 붙여넣으세요.')}
        </p>
      </Section>
      <Section name={t('경로 {0} 배치{1}', (i + 1), (routeTotal(row) ? ' · ' + routeTotal(row) : ''))}>
        {r.stops.length > 2 && (
          <>
            <div className="science-row">
              <button aria-pressed={!pinned && row.spacing !== 'distance'} onClick={() => change(spaceRow(m, i))}>
                {t('같은 간격')}
              </button>
              <button
                disabled={!canScale}
                aria-pressed={!pinned && row.spacing === 'distance'}
                onClick={() => change(spaceRow(m, i, 'distance'))}
              >
                {t('거리 비례')}
              </button>
            </div>
            {pinned && (
              <p className="science-help">
                {t('경유지 위치를 직접 정했습니다. 배치 방식을 누르면 수동 위치를 해제합니다.')}
              </p>
            )}
            {!canScale && (
              <p className="science-help">
                {t('거리 비례 배치는 각 구간을 같은 단위의 양수로 입력하면 쓸 수 있습니다.')}
              </p>
            )}
          </>
        )}
        {toggle(['rows', i, 'reverse'], m.hub ? t('공통 지점에서 출발') : t('오른쪽에서 출발'))}
        {num(['rows', i, 'dy'], t('경로 세로 이동'), 0, -2000, 2000)}
        {m.hub || g.line
          ? text(['rows', i, 'stroke'], t('경로 색'), '#111111')
          : text(['rows', i, 'fill'], t('화살표 색'), 'white')}
      </Section>
      {!g.hub && (
        <Section name={t('연결선')}>
          <Toggle
            label={t('화살촉 없는 측선')}
            checked={!!m.line}
            onChange={(v) => (v ? fields.set(['line'], { strokeWidth: g.sw }) : fields.clear(['line']))}
          />
          {g.line && (
            <>
              {num(['line', 'strokeWidth'], t('측선 굵기'), g.height, 0.1, 40)}
              <Toggle
                label={t('측선 점선')}
                checked={!!g.line.dash}
                onChange={(v) =>
                  v ? fields.set(['line', 'dash'], [g.fs * 0.28, g.fs * 0.16]) : fields.clear(['line', 'dash'])
                }
              />
              {g.line.dash && (
                <>
                  {num(['line', 'dash', 0], t('점선 길이'), g.fs * 0.28, 0.1, 100)}
                  {num(['line', 'dash', 1], t('점선 간격'), g.fs * 0.16, 0.1, 100)}
                </>
              )}
              <Toggle
                label={t('범례 테두리')}
                checked={!!g.box}
                onChange={(v) =>
                  v ? fields.set(['line', 'frame'], { strokeWidth: g.sw }) : fields.clear(['line', 'frame'])
                }
              />
              {g.box && (
                <>
                  {num(['line', 'frame', 'paddingX'], t('범례 좌우 여백'), g.box.px, 0, 1000)}
                  {num(['line', 'frame', 'paddingY'], t('범례 상하 여백'), g.box.py, 0, 1000)}
                  {num(['line', 'frame', 'strokeWidth'], t('테두리 굵기'), g.sw, 0.1, 30)}
                  {text(['line', 'frame', 'fill'], t('범례 바탕색'), 'white')}
                </>
              )}
            </>
          )}
        </Section>
      )}
      <Section name={t('전체 크기')}>
        {num(['width'], t('경로 너비'), m.width, 1, 4000)}
        {fit > m.width + 0.1 && (
          <div className="science-row">
            <button disabled={fit > 10000} onClick={() => change({ ...m, width: fit })}>
              <UnfoldHorizontal />
              {t('글자에 맞게 폭 넓히기 · {0}', Math.ceil(fit))}
            </button>
          </div>
        )}
        {m.rows.length > 1 && num(['rowGap'], t('경로 간격'), g.gap, 1, 1000)}
        {!g.line && (
          <>
            {num(g.hub ? ['hub', 'lineWidth'] : ['height'], t('화살표 두께'), g.height, 0.1, 200)}
            {num(
              g.hub ? ['hub', 'headLength'] : ['headLength'],
              t('화살촉 길이'),
              g.hub?.headLength ?? m.headLength ?? g.height * 0.72,
              1,
              200,
            )}
            {num(g.hub ? ['hub', 'headWidth'] : ['headWidth'], t('화살촉 폭'), g.headWidth, g.height, 400)}
          </>
        )}
        {num(['endRadius'], g.hub?.squareStops ? t('끝 지점 반폭') : t('양 끝 반지름'), g.endRadius, 1, 200)}
        {num(['stopRadius'], g.hub?.squareStops ? t('경유지 반폭') : t('경유지 반지름'), g.stopRadius, 1, 200)}
        {num(['fontSize'], t('기본 글자 크기'), g.fs, 1, 180)}
        {num(['strokeWidth'], t('윤곽 굵기'), g.sw, 0.1, 20)}
      </Section>
    </>
  )
}
