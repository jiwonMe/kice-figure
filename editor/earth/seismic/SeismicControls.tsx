import { t } from '../../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { fitStudy, arrangeCaptions } from '../../../src/earth/seismic/fit'
import { Scan, Tags, CircleDot, Plus, LocateFixed, RotateCcw, Unlink2, RotateCw } from 'lucide-react'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { Section, Numeric } from '../../properties/PropertyControls'
import { OffsetFields } from '../../properties/OffsetFields'
import { Toggle } from '../../properties/DialFields'
import { Spreadsheet } from '../../charts/Spreadsheet'
import type { SeismicMapMark as MapMark } from '../../../src/earth/seismic/types'
import { stationLimit } from '../../../src/earth/seismic/types'
import {
  addStation,
  replaceStation,
  baseDistance,
  siteKey,
  rimKey,
  stationOf,
  captionKey,
} from '../../../src/earth/seismic/parts'
import { stationSheet } from '../../../src/earth/seismic/sheet'
import { moveStudy, setStudy } from '../../../src/earth/seismic/edit'
import { canRestore, study, studyWarning } from '../../../src/earth/seismic/geometry'
import { mapCaptions } from '../../../src/earth/seismic/layout'
import { roundDistance } from '../../../src/maps/map-scale'
import { StationFields, CandidateFields } from './StationFields'
import './inspector.css'

function Construction(props: ScienceProps<MapMark>) {
  const { mark: m, base, focusPart, selectPart, update } = props
  const c = m.construction,
    g = study(m),
    warning = studyWarning(m),
    message = warning && t(warning)
  const fs = m.fontSize ?? 21
  const two = c?.stations.length === 2
  const fields = controls(props),
    { num, toggle, set } = fields
  const solve = (count: number) => {
    const ids = m.stations.slice(0, count).map((s) => s.id)
    selectPart('quakePoint', setStudy(m, ids))
  }
  if (!c)
    return (
      <Section name={t('거리 원 작도')}>
        <div className="science-row">
          <button disabled={m.stations.length < 2} onClick={() => solve(2)}>
            <CircleDot />{t('두 원의 교점')}
          </button>
          <button disabled={m.stations.length < 3} onClick={() => solve(3)}>
            <LocateFixed />
            {t('진앙 찾기')}
          </button>
        </div>
        <p className="science-help">
          {t('관측소를 두세 곳 놓으세요. Shift로 원하는 관측소를 고른 뒤 우클릭하면 해당 지점만으로 작도합니다.')}
        </p>
      </Section>
    )
  const point = g?.point
  const linked = (name: string, value: number, kind: 'x' | 'y' | 'depth') => (
    <Numeric
      name={name}
      value={+value.toFixed(5)}
      bounds={[kind === 'depth' ? 0 : -8000, 8000, 0.01]}
      change={(n, k) => {
        if (point)
          update(
            [
              [
                base,
                moveStudy(m, kind === 'depth' ? point : { ...point, [kind]: n }, kind === 'depth' ? n : undefined),
              ],
            ],
            k ?? JSON.stringify([...base, 'construction', kind]),
          )
      }}
    />
  )
  return (
    <Section name={two ? t('두 원의 교점') : t('세 관측소의 진앙')}>
      <div className="science-row">
        <button
          onClick={() => selectPart('quakePoint')}
          aria-pressed={focusPart === 'quakePoint'}
          disabled={!point}
        >
          <LocateFixed />
          {c.stations.join(' · ')}
        </button>
        {two && (
          <button aria-label={t('반대 교점')} onClick={() => set(['construction', 'side'], c.side === -1 ? 1 : -1)}>
            <RotateCw />
            {t('반대쪽')}
          </button>
        )}
        <button
          data-ui-hint="" aria-description={t('작도 해제')}
          aria-label={t('작도선 제거')}
          onClick={() => {
            const next = { ...m }
            delete next.construction
            selectPart('', next)
          }}
        >
          <Unlink2 />
        </button>
      </div>
      {message && (
        <div className="quake-warning" role="status">
          <span>{message}</span>
          {canRestore(m) && (
            <button onClick={() => selectPart('quakePoint', setStudy(m, c.stations, true))}>
              <RotateCcw />
              {t('거리 다시 맞추기')}
            </button>
          )}
        </div>
      )}
      {point && (
        <>
          <div className="q-twin">
            {linked(two ? t('교점 X') : t('진앙 X'), point.x, 'x')}
            {linked(two ? t('교점 Y') : t('진앙 Y'), point.y, 'y')}
          </div>
          {g.depth != null && linked(t('진원 깊이 (km)'), g.depth, 'depth')}
          <p className="science-help">
            {two ? t('교점을 끌면 거리 두 개가 바뀝니다.') : t('진앙을 끌면 깊이를 유지하면서 거리 세 개가 바뀝니다.')}
          </p>
        </>
      )}
      <OffsetFields
        p={['construction', 'label']}
        value={c.label}
        label={two ? t('교점 이름') : t('진앙 이름')}
        fs={fs}
        dy={-fs * 0.85}
        fields={fields}
        leader
        circle
      />
      {toggle(['construction', 'chord'], t('공통현 표시'), true)}
      {two && (
        <OffsetFields
          p={['construction', 'foot']}
          value={c.foot}
          label={t('수선의 발')}
          fs={fs}
          dx={fs * 0.62}
          dy={fs * 0.58}
          fields={fields}
          leader
        />
      )}
      <details className="science-detail">
        <summary>{t('기준 관측소와 작도선')}</summary>
        {c.stations.map((value, i) => (
          <label key={i} className="science-select">
            <span>{t('{0}번 관측소', i + 1)}</span>
            <SearchSelect
              aria-label={t('{0}번 관측소', i + 1)}
              value={value}
              onValueChange={(picked) => {
                const ids = c.stations.slice(),
                  slot = ids.indexOf(picked)
                if (slot !== -1) ids[slot] = value
                ids[i] = picked
                const next = setStudy(m, ids)
                fields.change({ ...next, construction: { ...c, stations: ids } })
              }}
            >
              {m.stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id}
                  {s.label?.text && s.label.text !== s.id ? ' · ' + s.label.text : ''}
                </option>
              ))}
            </SearchSelect>
          </label>
        ))}
        {toggle(['construction', 'baseline'], t('관측소 연결선'))}
        {toggle(['construction', 'rays'], two ? t('교점 연결선') : t('진앙 연결선'))}
        {num(['construction', 'lineWidth'], t('작도선 굵기'), (m.strokeWidth ?? 1.3) * 0.68, 0.1, 20, 0.01)}
      </details>
    </Section>
  )
}
function Appearance(props: ScienceProps<MapMark>) {
  const { mark: m } = props
  const fs = m.fontSize ?? 21
  const bar = m.scaleBar
  const { num, toggle, set, clear } = controls(props)
  return (
    <>
      <Section name={t('축척과 방위표')}>
        {num(['kmScale'], t('1 km당 길이'), 3, 0.001, 1000, 0.001)}
        <Toggle
          label={t('축척 표시')}
          checked={!!bar}
          onChange={(b) =>
            b
              ? set(['scaleBar'], {
                  x: fs,
                  y: m.height - fs,
                  km: roundDistance((m.width * 0.15) / m.kmScale),
                  fontSize: fs * 0.8,
                })
              : clear(['scaleBar'])
          }
        />
        {bar && (
          <>
            {num(['scaleBar', 'km'], t('막대 거리 (km)'), 20, 0.01, 10000, 0.01)}
            {toggle(['scaleBar', 'compact'], t('축척 거리만 표시'))}
            {num(['scaleBar', 'fontSize'], t('축척 글자'), 15, 3, 120)}
          </>
        )}
        <Toggle
          label={t('방위표')}
          checked={!!m.north}
          onChange={(b) => (b ? set(['north'], { x: fs, y: fs * 2.75, height: fs * 1.85 }) : clear(['north']))}
        />
        {m.north && num(['north', 'height'], t('방위표 높이'), 40, 3, 400)}
      </Section>
      <Section name={t('관측도 모양')}>
        {num(['fontSize'], t('기본 글자 크기'), fs, 2, 120)}
        {num(['dotRadius'], t('점 반지름'), fs * 0.18, 0.1, 100)}
        {num(['strokeWidth'], t('기본 선 굵기'), 1.3, 0.1, 30, 0.01)}
        <Toggle
          label={t('외곽선')}
          checked={!!m.frameWidth}
          onChange={(b) => (b ? set(['frameWidth'], m.strokeWidth ?? 1.3) : clear(['frameWidth']))}
        />
        {m.frameWidth && (
          <>
            {num(['frameWidth'], t('외곽선 굵기'), 1.3, 0.1, 30, 0.01)}
            <div className="q-twin">
              {num(['width'], t('너비'), 300, 5, 8000)}
              {num(['height'], t('높이'), 250, 5, 8000)}
            </div>
          </>
        )}
      </Section>
    </>
  )
}
export function SeismicControls(props: ScienceProps<MapMark>) {
  const { mark: m, base, focusPart, selectPart, update, dataTab } = props
  const i = stationOf(m, focusPart)
  const note = focusPart?.startsWith('quakeText:')
    ? mapCaptions(m).find((q) => captionKey(q.path) === focusPart)
    : undefined
  const feature = focusPart === 'quakeNorth' || focusPart === 'quakeBar'
  const pair = focusPart?.startsWith('quakePair') || note?.path[0] === 'candidates'
  const selected = focusPart === 'quakePoint' || focusPart === 'quakeFoot' || note?.path[0] === 'construction'
  const add = () => {
    const q = addStation(m)
    if (q) selectPart(q.key, q.next)
  }
  if (dataTab)
    return (
      <Section name={t('관측 자료')}>
        <p className="science-help">
          {t('표에 여러 행을 붙여 넣을 수 있습니다. 거리를 비우면 원이 사라집니다. 동쪽이 0°, 북쪽이 90°입니다.')}
        </p>
        <Spreadsheet title={t('지진 관측표')} sheet={stationSheet(m, base)} update={update} />
      </Section>
    )
  const list = (
    <Section name={t('관측소 · {0}', m.stations.length)}>
      <div className="quake-list" role="group" aria-label={t('관측소 목록')}>
        {m.stations.map((s, j) => (
          <div key={s.id} data-selected={i === j}>
            <button aria-pressed={i === j} data-ui-hint="" aria-description={t('{0} 관측소 선택', s.id)} onClick={() => selectPart(siteKey(j))}>
              <CircleDot />
              <span>{s.label?.text || s.id}</span>
            </button>
            <button
              data-ui-hint="" aria-description={s.distance ? t('{0} 거리 조절', s.id) : t('{0} 거리 원 추가', s.id)}
              onClick={() =>
                s.distance
                  ? selectPart(rimKey(j))
                  : selectPart(rimKey(j), replaceStation(m, j, { ...s, distance: baseDistance(m) }))
              }
            >
              {s.distance ? (
                +s.distance.toFixed(2) + ' km'
              ) : (
                <>
                  <Plus />
                  {t('거리')}
                </>
              )}
            </button>
          </div>
        ))}
      </div>
      <div className="science-row">
        <button disabled={m.stations.length >= stationLimit} onClick={add}>
          <Plus />
          {t('관측소 추가')}
        </button>
        <button data-ui-hint="" aria-description={t('모든 거리 원을 도판에 맞추고 라벨 정리')} onClick={() => selectPart('', fitStudy(m))}>
          <Scan />
          {t('맞춤')}
        </button>
        <button data-ui-hint="" aria-description={t('관측소를 그대로 두고 라벨만 정리')} onClick={() => selectPart('', arrangeCaptions(m))}>
          <Tags />
          {t('라벨 정리')}
        </button>
      </div>
    </Section>
  )
  return (
    <>
      {feature && <Appearance {...props} />}
      {i >= 0 && <StationFields i={i} {...props} />}
      {pair && <CandidateFields {...props} />}
      {selected && <Construction {...props} />}
      {list}
      {!selected && <Construction {...props} />}
      {!pair && <CandidateFields {...props} />}
      {!feature && <Appearance {...props} />}
    </>
  )
}
