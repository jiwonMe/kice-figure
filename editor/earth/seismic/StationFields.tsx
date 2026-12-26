import { t } from '../../../src/i18n/index'
import { CircleDashed, CopyPlus, MessageSquareText, MoveUpRight, Ruler, Trash2, Waypoints } from 'lucide-react'
import type { SeismicMapMark as MapMark } from '../../../src/earth/seismic/types'
import { stationLimit } from '../../../src/earth/seismic/types'
import {
  baseDistance,
  cardKey,
  clearDistance,
  copyStations,
  pairAt,
  replaceStation,
  rimKey,
  siteKey,
  toggleCard,
} from '../../../src/earth/seismic/parts'
import { removeStation } from '../../../src/earth/seismic/edit'
import { setMeasurement } from '../../../src/earth/seismic/actions'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { Section } from '../../properties/PropertyControls'
import { OffsetFields } from '../../properties/OffsetFields'

export function StationFields({ i, ...props }: ScienceProps<MapMark> & { i: number }) {
  const { mark: m, selectPart, focusPart } = props
  const fields = controls(props),
    { text, num, choose, change, clear } = fields
  const s = m.stations[i],
    fs = m.fontSize ?? 21,
    card = s.card
  const p = ['stations', i],
    box = [...p, 'card']
  const label = s.label?.text ?? s.id
  const frame = (
    <Section name={t('관측 정보 상자')}>
      {card && (
        <>
          {text([...box, 'text'], t('관측 정보'))}
          {s.distance && <p className="science-help">{t('{거리}를 넣으면 원의 크기에 맞춰 숫자가 바뀝니다.')}</p>}
          {num([...box, 'width'], t('상자 너비'), fs * 9, 10, 2000)}
          {num([...box, 'fontSize'], t('상자 글자'), fs, 2, 150)}
          {choose([...box, 'align'], t('정렬'), { left: t('왼쪽'), center: t('가운데'), right: t('오른쪽'), justify: t('양쪽') })}
          {choose([...box, 'connector'], t('지시선'), {
            line: t('직선'),
            dashed: t('점선'),
            elbow: t('직각'),
            wedge: t('말풍선'),
          })}
          {card.connector === 'wedge' && num([...box, 'tailWidth'], t('꼬리 폭'), fs * 0.72, 0.1, 200)}
          <details className="science-detail">
            <summary>{t('상자 위치와 여백')}</summary>
            {num([...box, 'dx'], t('가로 이동'), 0, -2000, 2000)}
            {num([...box, 'dy'], t('세로 이동'), 0, -2000, 2000)}
            {num([...box, 'leading'], t('줄 간격'), fs * 1.3, 1, 200)}
            {num([...box, 'paddingX'], t('좌우 여백'), fs * 0.58, 0, 200)}
            {num([...box, 'paddingY'], t('상하 여백'), fs * 0.42, 0, 200)}
            {num([...box, 'corner'], t('모서리'), 0, 0, 200)}
            {text([...box, 'fill'], t('상자 색상'), '#ffffff')}
          </details>
        </>
      )}
    </Section>
  )
  const cardFocused = focusPart === cardKey(i)
  return (
    <>
      {card && cardFocused && frame}
      <Section name={t('{0} 관측소', s.id)}>
        <OffsetFields
          fields={fields}
          label={t('관측소 이름')}
          p={[...p, 'label']}
          value={s.label}
          fs={fs}
          dx={fs * 0.82}
          leader
          circle
        />
        <div className="q-twin">
          {num([...p, 'x'], t('관측소 X'), 0, -4000, 4000)}
          {num([...p, 'y'], t('관측소 Y'), 0, -4000, 4000)}
        </div>
        <div className="science-row">
          <button
            aria-pressed={!!s.distance}
            onClick={() =>
              s.distance
                ? selectPart(siteKey(i), clearDistance(m, i))
                : selectPart(rimKey(i), replaceStation(m, i, { ...s, distance: baseDistance(m) }))
            }
          >
            <CircleDashed />
            {t('거리 원')}
          </button>
          <button
            aria-pressed={!!card}
            onClick={() => selectPart(card ? siteKey(i) : cardKey(i), toggleCard(m, i))}
          >
            <MessageSquareText />
            {t('정보 상자')}
          </button>
          <button
            data-ui-hint="" aria-label={t('관측소 복제')}
            disabled={m.stations.length >= stationLimit}
            onClick={() => {
              const q = copyStations(m, [i])
              if (q) selectPart(q.keys[0], q.next)
            }}
          >
            <CopyPlus />
          </button>
          <button
            className="remove"
            data-ui-hint="" aria-label={t('관측소 삭제')}
            disabled={m.stations.length <= 1}
            onClick={() => selectPart('', removeStation(m, s.id))}
          >
            <Trash2 />
          </button>
        </div>
        {s.distance != null && (
          <>
            {num([...p, 'distance'], t('진원 거리 (km)'), 0, 0.001, 10000, 0.01)}
            {num([...p, 'bearing'], t('방향 (°)'), 45, -360, 360)}
            <div className="science-row">
              <button aria-pressed={!!s.measure} onClick={() => change(setMeasurement(m, i))}>
                <Ruler />
                {t('거리 호')}
              </button>
              <button
                aria-pressed={!!s.ringLabel}
                onClick={() =>
                  s.ringLabel ? clear([...p, 'ringLabel']) : fields.set([...p, 'ringLabel'], { text: label })
                }
              >
                <MoveUpRight />{t('원 이름')}
              </button>
            </div>
            {s.measure && (
              <>
                {num([...p, 'measure', 'bend'], t('호 높이'), -fs * 0.75, -1000, 1000)}
                <OffsetFields
                  p={[...p, 'measure', 'label']}
                  value={s.measure.label}
                  fs={fs}
                  fields={fields}
                  label={t('거리 표시')}
                />
              </>
            )}
            {s.ringLabel && (
              <OffsetFields
                p={[...p, 'ringLabel']}
                value={s.ringLabel}
                fs={fs}
                fields={fields}
                label={t('원 표기')}
                leader
              />
            )}
          </>
        )}
        <div className="science-row">
          <button onClick={() => selectPart('quakePair:0', pairAt(m, i))}>
            <Waypoints />
            {t('다른 두 위치 비교')}
          </button>
        </div>
        <p className="science-help">{t('Alt를 누르고 관측소를 끌면 진앙을 고정한 채 거리가 바뀝니다.')}</p>
      </Section>
      {card && !cardFocused && frame}
    </>
  )
}
export function CandidateFields(props: ScienceProps<MapMark>) {
  const { mark: m, selectPart } = props
  const pair = m.candidates
  if (!pair) return null
  const root = controls(props),
    { num, choose } = root
  // Creating the second caption first must still produce a dense JSON array.
  const fields = {
    ...root,
    set: ((path, value, merge) => {
      const key = path[1],
        i = path[2]
      if (
        (key === 'labels' || key === 'notes') &&
        typeof i === 'number' &&
        path[3] === 'text' &&
        !pair[key]?.[i]
      ) {
        const cells = pair[key]?.slice() ?? []
        while (cells.length < i) cells.push({ text: '' })
        cells.push({ text: String(value) })
        return root.set(['candidates', key], cells, merge)
      }
      root.set(path, value, merge)
    }) as typeof root.set,
  }
  const fs = m.fontSize ?? 21
  return (
    <Section name={t('대칭인 진앙 후보')}>
      {choose(
        ['candidates', 'station'],
        t('기준 관측소'),
        Object.fromEntries(m.stations.map((s) => [s.id, s.label?.text || s.id])),
      )}
      {num(['candidates', 'distance'], t('후보 거리 (km)'), 20, 0.001, 10000, 0.01)}
      {num(['candidates', 'bearing'], t('후보 방향 (°)'), 90, -360, 360)}
      {num(['candidates', 'radius'], t('별 크기'), fs * 0.27, 0.1, 200)}
      {[0, 1].map((j) => (
        <details className="science-detail" key={j}>
          <summary>{t('후보 {0} 표기', j + 1)}</summary>
          <OffsetFields
            p={['candidates', 'labels', j]}
            value={pair.labels?.[j]}
            label={t('후보 이름')}
            fs={fs}
            fields={fields}
            dx={fs * 0.83}
            dy={(j ? 1 : -1) * fs * 0.6}
            leader
            circle
          />
          <OffsetFields
            p={['candidates', 'notes', j]}
            value={pair.notes?.[j]}
            label={t('거리 표기')}
            fs={fs}
            fields={fields}
            dx={fs * 1.55}
          />
        </details>
      ))}
      <div className="science-row">
        <button
          className="remove"
          onClick={() => {
            const next = { ...m }
            delete next.candidates
            selectPart('', next)
          }}
        >
          <Trash2 />
          {t('후보 제거')}
        </button>
      </div>
    </Section>
  )
}
