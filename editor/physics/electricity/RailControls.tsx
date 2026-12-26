import { localizedSheet } from '../localized-sheet'
import { t as tr } from '../../../src/i18n/index'
import { Toggle } from '../../properties/DialFields'
import { Plus, Trash2, ArrowLeftRight } from 'lucide-react'
import type { RailCircuitMark, RailProbe } from '../../../src/physics/electricity/rail-types'
import { railLayout } from '../../../src/physics/electricity/rail-geometry'
import { addRod, changeTrack, railPart, railSheet, removeRailPart } from '../../../src/physics/electricity/rail-edit'
import { degrees } from '../../../src/earth/orbit-geometry'
import type { Path } from '../../model'
import { Section, Numeric } from '../../properties/PropertyControls'
import { Pick, controls, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields } from '../../properties/OffsetFields'
import { Spreadsheet } from '../../charts/Spreadsheet'

export function RailControls(props: ScienceProps<RailCircuitMark>) {
  const { mark: m, base, dataTab, update, focusPart, selectPart } = props
  const fields = controls(props),
    { num, set, clear, toggle, change, text } = fields
  const { fs, radial } = railLayout(m),
    { track: t, step: s, resistor: r } = m
  const key = focusPart && railPart(m, focusPart) ? focusPart : 'track'
  const { kind, i } = railPart(m, key)!
  const options: [string, string][] = [['track', tr('레일과 단차')]]
  for (const q of m.rods) options.push(['rods:' + q.id, tr('막대 {0}', q.id)])
  if (r) options.push(['resistor', tr('저항')])
  m.measures?.forEach((d, j) =>
    options.push(['measures:' + j, tr('치수 {0}{1}', (j + 1), (d.label ? ' · ' + d.label.text : ''))]),
  )
  const more = (
    <div className="science-row">
      <button
        onClick={() => {
          const { next, key } = addRod(m)
          selectPart(key, next)
        }}
      >
        <Plus />
        {tr('막대 추가')}
      </button>
      <button
        onClick={() => {
          const list = m.measures ?? []
          selectPart('measures:' + list.length, { ...m, measures: [...list, { at: 0.1, label: { text: '*l*' } }] })
        }}
      >
        <Plus />
        {tr('치수 추가')}
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {more}
        <Spreadsheet title={tr('막대 위치와 굵기')} sheet={localizedSheet(railSheet(m, base))} update={update} />
        <p className="science-help">
          {tr('위치 0은 레일의 시작점, 1은 끝점입니다. 원호 위에서는 반시계 방향으로 증가합니다.')}
        </p>
      </>
    )
  const enabled = (p: Path, label: string, value: unknown, init: unknown) => (
    <Toggle label={label} checked={!!value} onChange={(v) => (v ? set(p, init) : clear(p))} />
  )
  const remove = (label: string, disabled = false) => (
    <div className="science-row">
      <button onClick={() => selectPart('track')}>{tr('레일 편집')}</button>
      <button className="remove" disabled={disabled} onClick={() => selectPart('track', removeRailPart(m, key))}>
        <Trash2 />
        {tr('{0} 삭제', label)}
      </button>
    </div>
  )
  const at = (p: Path, label: string) => num([...p, 'at'], label, 0.5, 0, 1, 0.001)
  function probe(p: Path, q?: RailProbe) {
    const a = [...p, 'probe']
    return (
      <>
        {enabled(a, tr('기준점 표시'), q, { at: 0.5, label: { text: 'p' } })}
        {q && (
          <>
            {at(a, tr('기준점 위치'))}
            {num([...a, 'radius'], tr('점 반지름'), fs * 0.15, 0.1, 60)}
            <OffsetFields
              fields={fields}
              p={[...a, 'label']}
              value={q.label}
              label={tr('기준점 표기')}
              fs={fs}
              dx={fs * 0.58}
            />
          </>
        )}
      </>
    )
  }
  function track() {
    return (
      <>
        <p className="science-help">
          {tr('막대를 끌면 두 레일의 접점을 따라 움직입니다. Shift를 누르면 {0} 간격으로 맞춥니다.', radial ? '15°' : tr('전체 길이의 10%'))}
        </p>
        <Pick
          label={tr('레일 모양')}
          value={t.kind}
          options={[
            ['linear', tr('평행 직선')],
            ['radial', tr('동심 원호')],
          ]}
          change={(v) => change(changeTrack(m, v as typeof t.kind))}
        />
        {t.kind === 'linear' ? (
          num(['track', 'length'], tr('길이'), t.length, 1, 2000)
        ) : (
          <>
            {num(['track', 'innerRadius'], tr('안쪽 반지름'), t.innerRadius, 1, 600)}
            {num(['track', 'start'], tr('시작 각도'), 0, -360, 360)}
            {num(['track', 'sweep'], tr('중심각'), t.sweep, 0.1, 359.9)}
          </>
        )}
        {num(['gap'], s ? tr('첫 구간 간격') : tr('레일 간격'), m.gap, 1, 800)}
        {enabled(['step'], tr('단차'), s, { at: 0.5, gap: m.gap * 1.5 })}
        {s && (
          <>
            {num(['step', 'at'], tr('단차 위치'), 0.5, 0.001, 0.999, 0.001)}
            {num(['step', 'gap'], tr('둘째 구간 간격'), s.gap, 1, 800)}
            {enabled(['step', 'square'], tr('직각 표시'), s.square, fs * 0.52)}
            {s.square && num(['step', 'square'], tr('직각 크기'), s.square, 0.1, 160)}
            {probe(['step'], s.probe)}
          </>
        )}
        {enabled(['resistor'], tr('저항 연결'), r, { length: fs * 1.6, label: { text: '저항' } })}
        {r && (
          <div className="science-row">
            <button onClick={() => selectPart('resistor')}>{tr('저항 편집')}</button>
          </div>
        )}
        {num(['strokeWidth'], tr('레일 굵기'), 2.5, 0.1, 30)}
        {num(['fontSize'], tr('글자 크기'), fs, 1, 120)}
        {num(['x'], tr('전체 기준 X'))}
        {num(['y'], tr('전체 기준 Y'))}
      </>
    )
  }
  function rod() {
    const q = m.rods[i],
      p = ['rods', i],
      v = q.velocity,
      u = q.turn
    const V = [...p, 'velocity'],
      U = [...p, 'turn'],
      a = [...p, 'angle']
    return (
      <>
        <Section name={tr('{0} 막대', q.id)}>
          {at(p, tr('레일 위 위치'))}
          {t.kind === 'radial' && (
            <Numeric
              name={tr('시작점과의 각도')}
              value={q.at * t.sweep}
              bounds={[0, t.sweep, 0.1]}
              change={(v) => set([...p, 'at'], v / t.sweep, true)}
            />
          )}
          {num([...p, 'thickness'], tr('막대 굵기'), fs * 0.24, 0.1, 120)}
          {num([...p, 'overhang'], tr('막대 여분'), fs * 0.36, 0, 250)}
          {num([...p, 'strokeWidth'], tr('윤곽선'), 1.08, 0.1, 30)}
          {text([...p, 'fill'], tr('막대 색'), '#ccc')}
          <OffsetFields
            fields={fields}
            p={[...p, 'label']}
            value={q.label}
            label={tr('막대 이름')}
            fs={fs}
            dy={-fs * 0.71}
            leader
          />
          {q.label && num([...p, 'labelAt'], tr('이름 연결점'), 1, 0, 1, 0.01)}
          {enabled([...p, 'square'], tr('직각 표시'), q.square, fs * 0.5)}
          {q.square && (
            <>
              {num([...p, 'square'], tr('직각 크기'), q.square, 0.1, 100)}
              {toggle([...p, 'upperOnly'], radial ? tr('바깥쪽에만 표시') : tr('윗면에만 표시'))}
            </>
          )}
          {probe(p, q.probe)}
          {remove(tr('막대'), m.rods.length === 1)}
        </Section>
        <Section name={tr('이동과 회전')}>
          {enabled(V, tr('속도 화살표'), v, { length: fs * 1.5, label: { text: '*v*' } })}
          {v && (
            <>
              {toggle([...V, 'reverse'], tr('반대 방향'))}
              {num([...V, 'length'], tr('화살표 길이'), v.length, 0.1, 800)}
              {num([...V, 'gap'], tr('시작 간격'), fs * 0.4, 0, 400)}
              {num([...V, 'strokeWidth'], tr('화살표 굵기'), 1.98, 0.1, 20)}
              {num([...V, 'headSize'], tr('화살촉 크기'), fs * 0.46, 0.1, 150)}
              <OffsetFields
                fields={fields}
                p={[...V, 'label']}
                value={v.label}
                label={tr('속도 표기')}
                fs={fs}
                dy={-fs * 0.6}
              />
            </>
          )}
          {t.kind === 'radial' && (
            <>
              {enabled(a, tr('각도 표시'), q.angle, { radius: t.innerRadius * 0.51, label: { text: '*θ*' } })}
              {q.angle && (
                <>
                  {num([...a, 'radius'], tr('표시 반지름'), q.angle.radius, 0.1, 600)}
                  <OffsetFields
                    fields={fields}
                    p={[...a, 'label']}
                    value={q.angle.label}
                    label={tr('각도 표기')}
                    fs={fs}
                    dx={fs * 0.5}
                  />
                </>
              )}
            </>
          )}
          {enabled(U, tr('회전 화살표'), u, { radius: fs * 1.9, start: -30, sweep: 60, label: { text: '*ω*' } })}
          {u && (
            <>
              {num([...U, 'at'], tr('회전 중심'), 0.8, 0, 1, 0.01)}
              {num([...U, 'radius'], tr('회전 반지름'), u.radius, 0.1, 600)}
              {num([...U, 'start'], tr('막대 기준 각도'), u.start, -360, 360)}
              <Numeric
                name={tr('회전각')}
                value={Math.abs(u.sweep)}
                bounds={[0.1, 359.9, 0.1]}
                change={(v) => set([...U, 'sweep'], Math.sign(u.sweep) * v, true)}
              />
              <div className="science-row">
                <button onClick={() => set(U, { ...u, start: degrees(u.start + u.sweep), sweep: -u.sweep })}>
                  <ArrowLeftRight />
                  {tr('회전 방향 전환')}
                </button>
              </div>
              {num([...U, 'strokeWidth'], tr('회전선 굵기'), 0.94, 0.1, 20)}
              {num([...U, 'headSize'], tr('회전 화살촉'), fs * 0.41, 0.1, 150)}
              <OffsetFields
                fields={fields}
                p={[...U, 'label']}
                value={u.label}
                label={tr('회전 표기')}
                fs={fs}
                dy={-fs * 0.59}
              />
            </>
          )}
        </Section>
      </>
    )
  }
  const d = m.measures?.[i],
    D = ['measures', i]
  return (
    <>
      <Section name={tr('도체 막대와 레일')}>
        <Pick label={tr('편집할 부분')} value={key} options={options} change={(v) => selectPart(v)} />
        {more}
      </Section>
      <div key={key}>
        {kind === 'track' && <Section name={tr('레일')}>{track()}</Section>}
        {kind === 'rods' && rod()}
        {kind === 'resistor' && r && (
          <Section name={tr('저항')}>
            {!radial && s && (
              <Toggle
                label={tr('단차 위치에 맞춤')}
                checked={r.at === undefined}
                onChange={(v) => (v ? clear(['resistor', 'at']) : set(['resistor', 'at'], s.at))}
              />
            )}
            {!radial && (!s || r.at !== undefined) && at(['resistor'], tr('저항 위치'))}
            {num(['resistor', 'offset'], tr('연결선 길이'), radial ? fs * 0.87 : 0, -300, 300)}
            {num(['resistor', 'length'], tr('저항 길이'), r.length, 0.1, t.kind === 'linear' ? t.length : m.gap)}
            {num(['resistor', 'turns'], tr('굴곡 수'), 3, 1, 20, 1)}
            {num(['resistor', 'amplitude'], tr('굴곡 높이'), fs * 0.28, 0.1, 80)}
            {num(['resistor', 'strokeWidth'], tr('저항 굵기'), m.strokeWidth ?? 2.5, 0.1, 30)}
            <OffsetFields
              fields={fields}
              p={['resistor', 'label']}
              value={r.label}
              label={tr('저항 표기')}
              fs={fs}
              dy={fs * 0.99}
            />
            {remove(tr('저항'))}
          </Section>
        )}
        {kind === 'measures' && d && (
          <Section name={tr('레일 간격 치수 {0}', (i + 1))}>
            {at(D, tr('치수 위치'))}
            {num([...D, 'headSize'], tr('화살촉 크기'), d.headSize ?? fs * 0.42, 0.1, 100)}
            {num([...D, 'strokeWidth'], tr('선 굵기'), 0.94, 0.1, 30)}
            <OffsetFields fields={fields} p={[...D, 'label']} value={d.label} label={tr('치수 표기')} fs={fs} />
            {remove(tr('치수'))}
          </Section>
        )}
      </div>
    </>
  )
}
