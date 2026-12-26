import { t } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import { ArrowLeftRight, Plus, Trash2 } from 'lucide-react'
import type { StateAnchor, StatePathMark } from '../../src/charts/state-types'
import { stateLayout } from '../../src/charts/state-geometry'
import {
  addStatePart,
  removeStatePart,
  statePart,
  stateSheet,
  splitProcess,
  validStateLinks,
} from '../../src/charts/state-edit'
import { bendProcess, reverseCurve } from '../../src/drawing/directed-curve'
import { scienceSheet } from '../../src/science-edit'
import { Section } from '../properties/PropertyControls'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { OffsetFields } from '../properties/OffsetFields'
import { MeasurementFields } from '../properties/MeasurementFields'
import { Spreadsheet } from './Spreadsheet'
import type { Path } from '../model'

export function StateControls(props: ScienceProps<StatePathMark>) {
  const { mark: m, base, update, focusPart, selectPart, dataTab } = props
  const fields = controls(props),
    { set, num, clear, toggle } = fields
  const layout = stateLayout(m),
    { points, paths, guides, fs } = layout
  const key = focusPart && statePart(m, focusPart) ? focusPart : 'origin'
  const { kind, i } = statePart(m, key)!
  const ids = points.map(({ point: p }): [string, string] => [
    p.id,
    p.label && p.label.text !== p.id ? p.id + ' · ' + p.label.text : p.id,
  ])
  const options: [string, string][] = [
    ['origin', t('그래프 전체')],
    ['xAxis', t('가로축')],
    ['yAxis', t('세로축')],
  ]
  ids.forEach(([id, name]) => options.push(['points:' + id, t('상태 {0}', name)]))
  paths.forEach(({ curve: c }) =>
    options.push(['paths:' + c.id, t('과정 {0} → {1}{2}', c.from, c.to, (c.label ? ' · ' + c.label.text : ''))]),
  )
  guides.forEach((_, j) => options.push(['guides:' + j, t('보조선 {0}', (j + 1))]))
  const title = options.find(([v]) => v === key)![1]
  function add(part: 'points' | 'paths' | 'guides') {
    const { next, key } = addStatePart(m, part, kind === 'points' ? m.points[i].id : undefined)
    selectPart(key, next)
  }
  const extras = (
    <div className="science-row">
      <button onClick={() => add('points')}>
        <Plus />
        {t('상태점')}
      </button>
      <button onClick={() => add('paths')} disabled={points.length < 2}>
        <Plus />
        {t('과정선')}
      </button>
      <button onClick={() => add('guides')}>
        <Plus />
        {t('치수선')}
      </button>
    </div>
  )
  const drop = (label: string, disabled = false) => (
    <div className="science-row">
      <button className="remove" disabled={disabled} onClick={() => selectPart('origin', removeStatePart(m, key))}>
        <Trash2 />
        {t('{0} 삭제', label)}
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {extras}
        <Spreadsheet title={t('상태점 좌표')} sheet={stateSheet(m, base)} update={update} />
        <p className="science-help">
          {t('X는 오른쪽, Y는 위쪽으로 증가합니다. 연결된 좌표를 바꾸면 같은 축의 값이 함께 바뀝니다.')}
        </p>
        {m.paths.length > 0 && (
          <Spreadsheet
            title={t('상태 변화 과정')}
            sheet={scienceSheet(
              m.paths,
              [...base, 'paths'],
              [
                { key: 'id', name: t('과정'), locked: true },
                { key: 'from', name: t('시작') },
                { key: 'to', name: t('끝') },
                { key: 'at', name: t('화살촉'), numeric: true, optional: true },
              ],
              (paths) => {
                for (const c of paths)
                  if ((c.at ?? 0) < 0 || (c.at ?? 0) > 1) throw Error(t('화살촉 위치를 0부터 1 사이로 입력하세요.'))
                stateLayout({ ...m, paths })
              },
            )}
            update={update}
          />
        )}
      </>
    )
  function anchorFields(a: StateAnchor, p: Path) {
    if (typeof a !== 'object' || !('state' in a)) return
    return (
      <>
        <Pick label={t('기준 상태')} options={ids} value={a.state} change={(id) => set([...p, 'state'], id)} />
        {fields.choose([...p, 'axis'], t('투영할 축'), { x: t('가로축'), y: t('세로축') })}
      </>
    )
  }
  function panel() {
    const p = [kind, i]
    switch (kind) {
      case 'origin':
        return (
          <>
            <p className="science-help">
              {t('점을 옮기거나 과정선을 끌어 휘어 보세요. 화살촉은 클릭하면 방향이 바뀌고 끌면 선을 따라 움직입니다.')}
            </p>
            <OffsetFields
              fields={fields}
              p={['origin']}
              value={m.origin}
              label={t('원점 표기')}
              fs={fs}
              dx={-fs * 0.47}
              dy={fs * 0.51}
            />
            {num(['x'], t('원점 X'))}
            {num(['y'], t('원점 Y'))}
            {num(['fontSize'], t('기본 글자 크기'), fs, 1, 120)}
            {num(['dot'], t('상태점 반지름'), fs * 0.163, 0, 50)}
            {num(['strokeWidth'], t('과정선 굵기'), 2.32, 0.1, 16)}
          </>
        )
      case 'xAxis':
      case 'yAxis': {
        const a = m[kind],
          h = kind === 'xAxis',
          r = (a.breakSize ?? fs * 0.47) / 2
        return (
          <>
            <OffsetFields
              fields={fields}
              p={[kind, 'title']}
              value={a.title}
              label={t('축 제목')}
              fs={fs * 0.88}
              dx={h ? -fs * 0.73 : -fs * 1.12}
              dy={h ? fs * 0.72 : fs * 0.47}
            />
            {num([kind, 'length'], t('축 길이'), a.length, (a.breakAt ?? 0) + r + fs * 0.65, 1500)}
            {num([h ? 'xUnit' : 'yUnit'], t('한 단위의 길이'), 1, 0.001, 300, 0.001)}
            {num([kind, 'headSize'], t('화살촉 크기'), fs * 0.56, 1, 100)}
            {num([kind, 'strokeWidth'], t('축 굵기'), 1.08, 0.1, 20)}
            <Toggle
              label={t('축 생략')}
              checked={a.breakAt !== undefined}
              onChange={(v) =>
                v ? set([kind, 'breakAt'], Math.max(r, Math.min(a.length * 0.25, fs))) : clear([kind, 'breakAt'])
              }
            />
            {a.breakAt !== undefined && (
              <>
                {num([kind, 'breakAt'], t('생략 위치'), fs, r, Math.max(r, a.length - r - fs * 0.65))}
                {num(
                  [kind, 'breakSize'],
                  t('기호 크기'),
                  fs * 0.47,
                  0.1,
                  Math.max(1, 2 * Math.min(a.breakAt, a.length - a.breakAt)),
                )}
              </>
            )}
          </>
        )
      }
      case 'points': {
        const item = points[i],
          s = item.point
        return (
          <>
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              value={s.label}
              label={t('상태 표기')}
              fs={fs}
              dy={-fs * 0.74}
              leader
            />
            {num([...p, 'dot'], t('점 반지름'), m.dot ?? fs * 0.163, 0, 60)}
            {(['x', 'y'] as const).map((axis) => {
              const h = axis === 'x',
                projection = h ? 'xGuide' : 'yGuide',
                g = s[projection],
                v = s[axis],
                owner = item[axis]
              const path = [...p, projection],
                name = h ? t('가로축') : t('세로축')
              const allowed = validStateLinks(m, i, axis)
              return (
                <div key={axis}>
                  <Pick
                    label={t('{0} 연결', name)}
                    options={[['', t('독립')], ...ids.filter(([id]) => allowed.some((a) => a.id === id))]}
                    value={typeof v === 'string' ? v : ''}
                    change={(id) => set([...p, axis], id || owner.value)}
                  />
                  {num(
                    ['points', owner.i, axis],
                    (h ? 'X' : 'Y') + (owner.i === i ? t(' 값') : t(' 값 · {0}와 공유', owner.id)),
                    owner.value,
                    -(h ? m.xAxis.length / layout.xUnit : m.yAxis.length / layout.yUnit),
                    2 * (h ? m.xAxis.length / layout.xUnit : m.yAxis.length / layout.yUnit),
                    0.001,
                  )}
                  <Toggle
                    label={t('{0} 보조선', name)}
                    checked={!!g}
                    onChange={(v) => (v ? set(path, {}) : clear(path))}
                  />
                  {g && (
                    <>
                      <OffsetFields
                        fields={fields}
                        p={[...path, 'label']}
                        value={g.label}
                        label={t('{0} 눈금 표기', name)}
                        fs={fs}
                        dx={h ? 0 : -fs * 0.7}
                        dy={h ? fs * 0.79 : 0}
                      />
                      {num([...path, 'strokeWidth'], t('{0} 보조선 굵기', name), 0.9, 0.1, 16)}
                    </>
                  )}
                </div>
              )
            })}
            <p className="science-help">
              {t('축을 다른 상태에 연결하면 해당 좌표를 함께 편집합니다. 독립을 선택하면 현재 위치에서 연결을 해제합니다.')}
            </p>
            {drop(t('상태점과 연결된 과정'), points.length === 1)}
          </>
        )
      }
      case 'paths': {
        const path = paths[i],
          c = path.curve
        const straight = () => {
          const next = { ...c }
          delete next.out
          delete next.in
          set(p, next)
        }
        return (
          <>
            <Pick
              label={t('출발 상태')}
              options={ids.filter(([id]) => id !== c.to)}
              value={c.from}
              change={(v) => set([...p, 'from'], v)}
            />
            <Pick
              label={t('도착 상태')}
              options={ids.filter(([id]) => id !== c.from)}
              value={c.to}
              change={(v) => set([...p, 'to'], v)}
            />
            <div className="science-row">
              <button onClick={() => set(p, reverseCurve(c))}>
                <ArrowLeftRight />
                {t('방향 전환')}
              </button>
              <button
                onClick={() => {
                  const { next, key } = splitProcess(m, i)
                  selectPart(key, next)
                }}
              >
                <Plus />
                {t('중간 상태')}
              </button>
            </div>
            <div className="science-row">
              <button onClick={straight} disabled={!c.in && !c.out}>
                {t('직선으로')}
              </button>
              <button onClick={() => set(p, bendProcess(path, 0.5, 0, -fs * 0.76))}>{t('위로 굽히기')}</button>
              <button onClick={() => set(p, bendProcess(path, 0.5, 0, fs * 0.76))}>{t('아래로 굽히기')}</button>
            </div>
            <p className="science-help">{t('접선 끝을 끌어 휘어짐을 바꾸세요. Shift를 누르면 15°씩 회전합니다.')}</p>
            {num([...p, 'strokeWidth'], t('굵기'), m.strokeWidth ?? 2.32, 0.1, 20)}
            <Toggle
              label={t('점선')}
              checked={!!c.dash}
              onChange={(v) => (v ? set([...p, 'dash'], [5, 3]) : clear([...p, 'dash']))}
            />
            {toggle([...p, 'arrow'], t('진행 방향 표시'), true)}
            {c.arrow !== false && (
              <>
                {num([...p, 'at'], t('화살촉 위치'), 0.5, 0, 1, 0.001)}
                {num([...p, 'headSize'], t('화살촉 크기'), fs * 0.49, 1, 100)}
              </>
            )}
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              label={t('과정 표기')}
              value={c.label}
              fs={fs}
              dy={-fs * 0.82}
              leader
            />
            {c.label && num([...p, 'labelAt'], t('표기 기준 위치'), path.at, 0, 1, 0.001)}
            {drop(t('과정선'))}
          </>
        )
      }
      case 'guides':
        return (
          <>
            <MeasurementFields
              fields={fields}
              p={p}
              ids={ids}
              value={m.guides![i]}
              position={layout.anchor}
              extra={anchorFields}
              fs={fs}
            />
            {drop(t('보조선'))}
          </>
        )
    }
  }
  return (
    <>
      <Section name={t('상태 변화 그래프')}>
        <Pick label={t('편집할 부분')} options={options} value={key} change={(v) => selectPart(v)} />
        {extras}
      </Section>
      <Section key={key} name={title}>
        {panel()}
      </Section>
    </>
  )
}
