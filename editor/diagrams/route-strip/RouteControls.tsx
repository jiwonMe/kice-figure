import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Route,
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
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields } from '../../properties/OffsetFields'
import './strip.css'

type Props = ScienceProps<Strip>
function title(row: RouteRow) {
  const name = (i: number) => row.stops.at(i)?.label?.text || row.stops.at(i)?.caption?.text || row.stops.at(i)!.id
  return row.reverse ? name(-1) + ' ← ' + name(0) : name(0) + ' → ' + name(-1)
}
function Rows({ m, i, choose }: { m: Strip; i: number; choose: (i: number) => void }) {
  if (m.rows.length === 1) return null
  return (
    <div className="rs-rows">
      {m.rows.map((r, n) => (
        <button key={r.id} aria-pressed={n === i} onClick={() => choose(n)} title={'경로 ' + (n + 1) + ' 선택'}>
          <span>{n + 1}</span>
          <span>{title(r)}</span>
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
        title={'경로 ' + (i + 1) + ' 지점표'}
        sheet={routeSheet(m, base, i)}
        update={update}
      />
      <p className="science-help">
        출발지부터 지점명과 직전 구간 거리를 차례로 붙여넣으세요. 첫 줄의 거리는 비웁니다. 위치를 비우면 자동
        배치됩니다.
      </p>
      <p className="science-help">
        지점명은 양 끝의 원 안과 경유지 위에 표시됩니다. 보조 글자는 반대쪽 자리입니다.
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
  const name = !j ? '출발지' : end ? '도착지' : '경유지 ' + j
  const dist = !!j && (
    <InspectorText
      key={s.id}
      name="앞 구간 거리"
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
      <Section name={j + '번째 구간'}>
        {dist}
        <div className="science-row">
          <button onClick={() => selectPart(stopKey(i, j - 1))}>
            <ArrowLeft />앞 지점
          </button>
          <button onClick={() => selectPart(stopKey(i, j))}>
            다음 지점
            <ArrowRight />
          </button>
        </div>
        <div className="science-row">
          <button disabled={stops.length >= routeStops} onClick={add}>
            <MapPinPlus />이 구간에 경유지 추가
          </button>
        </div>
        {s.distance && (
          <details className="science-detail">
            <summary>거리 글자 배치</summary>
            {num([...p, 'distance', 'dx'], '가로 이동', 0)}
            {num(
              [...p, 'distance', 'dy'],
              '세로 이동',
              g.rows[i].labels.find((q) => q.j === j && q.field === 'distance')?.dy ?? 0,
            )}
            {num([...p, 'distance', 'fontSize'], '거리 글자 크기', g.fs * 0.92, 1, 160)}
            {toggle([...p, 'distance', 'knockout'], '뒤쪽 선 가리기')}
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
            label={k === 'label' ? '원 안 글자' : '지점명'}
            fs={g.fs * (k === 'label' ? 1 : 0.86)}
          />
        )
      })}
      {dist}
      {!end && (
        <Numeric
          name="출발지에서 %"
          bounds={[stops[j - 1].at * 100 + 0.001, stops[j + 1].at * 100 - 0.001, 0.1]}
          value={+(at * 100).toFixed(4)}
          change={(v, key) =>
            update([[base, patchStop(m, i, j, { at: v / 100 })]], key ?? JSON.stringify([...p, 'at']))
          }
        />
      )}
      {!!s.caption && toggle([...p, 'below'], '지점명을 아래에')}
      {num([...p, 'radius'], '이 지점 반지름', radius, 1, 200)}
      {text([...p, 'fill'], '지점 색', fill)}
      <div className="science-row">
        {!end && s.at != null && (
          <button onClick={() => clear([...p, 'at'])}>
            <RotateCcw />
            위치 자동
          </button>
        )}
        {!end && (
          <button className="remove" onClick={() => selectPart(rowKey(i), removeRouteStripPart(m, stopKey(i, j)))}>
            <Trash2 />
            경유지 삭제
          </button>
        )}
        {end && (
          <button onClick={() => selectPart(rowKey(i))}>
            <Route />
            경로 편집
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
  const j = part && part.kind !== 'row' ? part.j : undefined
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
      {j != null && <Stop i={i} j={j} props={props} geometry={g} />}
      <Section name={m.rows.length === 1 ? '이동 경로' : '경로 비교'}>
        <Rows m={m} i={i} choose={(n) => selectPart(rowKey(n))} />
        <div className="rs-stops">
          {row.stops.map((s, k) => (
            <div key={s.id}>
              <button
                aria-pressed={j === k && part?.kind !== 'leg'}
                onClick={() => selectPart(stopKey(i, k))}
                title={'경로 ' + (i + 1) + ' 지점 ' + (k + 1) + ' 선택'}
              >
                <span style={{ background: r.stops[k].fill }} />
                <span>{s.caption?.text || s.label?.text || s.id}</span>
              </button>
              {k > 0 && (
                <button
                  aria-pressed={part?.kind === 'leg' && k === j}
                  onClick={() => selectPart(legKey(i, k))}
                  title={k + '번째 구간 편집'}
                >
                  {s.distance?.text || '거리 입력'}
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="science-row">
          <button
            onClick={() => apply(insertStop(m, i, insert))}
            disabled={r.stops.length >= routeStops}
            title={insert + '번째 구간에 경유지 추가'}
          >
            <MapPinPlus />
            경유지 추가
          </button>
          <button onClick={() => apply(addRoute(m, i, true))} disabled={m.rows.length >= routeRows}>
            <Copy />
            경로 복제
          </button>
        </div>
        <div className="science-row">
          <button disabled={m.rows.length >= routeRows} onClick={() => apply(addRoute(m, i))}>
            <Plus />빈 경로 추가
          </button>
          {m.rows.length > 1 && (
            <button
              className="remove"
              onClick={() => selectPart(rowKey(Math.max(0, i - 1)), removeRouteStripPart(m, rowKey(i)))}
            >
              <Trash2 />
              경로 삭제
            </button>
          )}
        </div>
        <p className="science-help">
          원은 좌우로, 경로는 위아래로 끕니다. 글자를 더블클릭하거나 데이터 탭에 지점표를 붙여넣으세요.
        </p>
      </Section>
      <Section name={'경로 ' + (i + 1) + ' 배치' + (routeTotal(row) ? ' · ' + routeTotal(row) : '')}>
        {r.stops.length > 2 && (
          <>
            <div className="science-row">
              <button aria-pressed={!pinned && row.spacing !== 'distance'} onClick={() => change(spaceRow(m, i))}>
                같은 간격
              </button>
              <button
                disabled={!canScale}
                aria-pressed={!pinned && row.spacing === 'distance'}
                onClick={() => change(spaceRow(m, i, 'distance'))}
              >
                거리 비례
              </button>
            </div>
            {pinned && (
              <p className="science-help">
                경유지 위치를 직접 정했습니다. 배치 방식을 누르면 수동 위치를 해제합니다.
              </p>
            )}
            {!canScale && (
              <p className="science-help">
                거리 비례 배치는 각 구간을 같은 단위의 양수로 입력하면 쓸 수 있습니다.
              </p>
            )}
          </>
        )}
        {toggle(['rows', i, 'reverse'], '오른쪽에서 출발')}
        {num(['rows', i, 'dy'], '경로 세로 이동', 0, -2000, 2000)}
        {text(['rows', i, 'fill'], '화살표 색', 'white')}
      </Section>
      <Section name="전체 크기">
        {num(['width'], '경로 너비', m.width, 1, 4000)}
        {fit > m.width + 0.1 && (
          <div className="science-row">
            <button disabled={fit > 10000} onClick={() => change({ ...m, width: fit })}>
              <UnfoldHorizontal />
              글자에 맞게 폭 넓히기 · {Math.ceil(fit)}
            </button>
          </div>
        )}
        {m.rows.length > 1 && num(['rowGap'], '경로 간격', g.gap, 1, 1000)}
        {num(['height'], '화살표 두께', g.height, 1, 200)}
        {num(['headLength'], '화살촉 길이', m.headLength ?? g.height * 0.72, 1, 200)}
        {num(['headWidth'], '화살촉 폭', g.headWidth, g.height, 400)}
        {num(['endRadius'], '양 끝 반지름', g.endRadius, 1, 200)}
        {num(['stopRadius'], '경유지 반지름', g.stopRadius, 1, 200)}
        {num(['fontSize'], '기본 글자 크기', g.fs, 1, 180)}
        {num(['strokeWidth'], '윤곽 굵기', g.sw, 0.1, 20)}
      </Section>
    </>
  )
}
