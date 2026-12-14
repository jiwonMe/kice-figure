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
    ['origin', '그래프 전체'],
    ['xAxis', '가로축'],
    ['yAxis', '세로축'],
  ]
  ids.forEach(([id, name]) => options.push(['points:' + id, '상태 ' + name]))
  paths.forEach(({ curve: c }) =>
    options.push(['paths:' + c.id, '과정 ' + c.from + ' → ' + c.to + (c.label ? ' · ' + c.label.text : '')]),
  )
  guides.forEach((_, j) => options.push(['guides:' + j, '보조선 ' + (j + 1)]))
  const title = options.find(([v]) => v === key)![1]
  function add(part: 'points' | 'paths' | 'guides') {
    const { next, key } = addStatePart(m, part, kind === 'points' ? m.points[i].id : undefined)
    selectPart(key, next)
  }
  const extras = (
    <div className="science-row">
      <button onClick={() => add('points')}>
        <Plus />
        상태점
      </button>
      <button onClick={() => add('paths')} disabled={points.length < 2}>
        <Plus />
        과정선
      </button>
      <button onClick={() => add('guides')}>
        <Plus />
        치수선
      </button>
    </div>
  )
  const drop = (label: string, disabled = false) => (
    <div className="science-row">
      <button className="remove" disabled={disabled} onClick={() => selectPart('origin', removeStatePart(m, key))}>
        <Trash2 />
        {label} 삭제
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {extras}
        <Spreadsheet title="상태점 좌표" sheet={stateSheet(m, base)} update={update} />
        <p className="science-help">
          X는 오른쪽, Y는 위쪽으로 증가합니다. 연결된 좌표를 바꾸면 같은 축의 값이 함께 바뀝니다.
        </p>
        {m.paths.length > 0 && (
          <Spreadsheet
            title="상태 변화 과정"
            sheet={scienceSheet(
              m.paths,
              [...base, 'paths'],
              [
                { key: 'id', name: '과정', locked: true },
                { key: 'from', name: '시작' },
                { key: 'to', name: '끝' },
                { key: 'at', name: '화살촉', numeric: true, optional: true },
              ],
              (paths) => {
                for (const c of paths)
                  if ((c.at ?? 0) < 0 || (c.at ?? 0) > 1) throw Error('화살촉 위치를 0부터 1 사이로 입력하세요.')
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
        <Pick label="기준 상태" options={ids} value={a.state} change={(id) => set([...p, 'state'], id)} />
        {fields.choose([...p, 'axis'], '투영할 축', { x: '가로축', y: '세로축' })}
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
              점을 옮기거나 과정선을 끌어 휘어 보세요. 화살촉은 클릭하면 방향이 바뀌고 끌면 선을 따라 움직입니다.
            </p>
            <OffsetFields
              fields={fields}
              p={['origin']}
              value={m.origin}
              label="원점 표기"
              fs={fs}
              dx={-fs * 0.47}
              dy={fs * 0.51}
            />
            {num(['x'], '원점 X')}
            {num(['y'], '원점 Y')}
            {num(['fontSize'], '기본 글자 크기', fs, 1, 120)}
            {num(['dot'], '상태점 반지름', fs * 0.163, 0, 50)}
            {num(['strokeWidth'], '과정선 굵기', 2.32, 0.1, 16)}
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
              label="축 제목"
              fs={fs * 0.88}
              dx={h ? -fs * 0.73 : -fs * 1.12}
              dy={h ? fs * 0.72 : fs * 0.47}
            />
            {num([kind, 'length'], '축 길이', a.length, (a.breakAt ?? 0) + r + fs * 0.65, 1500)}
            {num([h ? 'xUnit' : 'yUnit'], '한 단위의 길이', 1, 0.001, 300, 0.001)}
            {num([kind, 'headSize'], '화살촉 크기', fs * 0.56, 1, 100)}
            {num([kind, 'strokeWidth'], '축 굵기', 1.08, 0.1, 20)}
            <Toggle
              label="축 생략"
              checked={a.breakAt !== undefined}
              onChange={(v) =>
                v ? set([kind, 'breakAt'], Math.max(r, Math.min(a.length * 0.25, fs))) : clear([kind, 'breakAt'])
              }
            />
            {a.breakAt !== undefined && (
              <>
                {num([kind, 'breakAt'], '생략 위치', fs, r, Math.max(r, a.length - r - fs * 0.65))}
                {num(
                  [kind, 'breakSize'],
                  '기호 크기',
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
              label="상태 표기"
              fs={fs}
              dy={-fs * 0.74}
              leader
            />
            {num([...p, 'dot'], '점 반지름', m.dot ?? fs * 0.163, 0, 60)}
            {(['x', 'y'] as const).map((axis) => {
              const h = axis === 'x',
                projection = h ? 'xGuide' : 'yGuide',
                g = s[projection],
                v = s[axis],
                owner = item[axis]
              const path = [...p, projection],
                name = h ? '가로축' : '세로축'
              const allowed = validStateLinks(m, i, axis)
              return (
                <div key={axis}>
                  <Pick
                    label={name + ' 연결'}
                    options={[['', '독립'], ...ids.filter(([id]) => allowed.some((a) => a.id === id))]}
                    value={typeof v === 'string' ? v : ''}
                    change={(id) => set([...p, axis], id || owner.value)}
                  />
                  {num(
                    ['points', owner.i, axis],
                    (h ? 'X' : 'Y') + (owner.i === i ? ' 값' : ' 값 · ' + owner.id + '와 공유'),
                    owner.value,
                    -(h ? m.xAxis.length / layout.xUnit : m.yAxis.length / layout.yUnit),
                    2 * (h ? m.xAxis.length / layout.xUnit : m.yAxis.length / layout.yUnit),
                    0.001,
                  )}
                  <Toggle
                    label={name + ' 보조선'}
                    checked={!!g}
                    onChange={(v) => (v ? set(path, {}) : clear(path))}
                  />
                  {g && (
                    <>
                      <OffsetFields
                        fields={fields}
                        p={[...path, 'label']}
                        value={g.label}
                        label={name + ' 눈금 표기'}
                        fs={fs}
                        dx={h ? 0 : -fs * 0.7}
                        dy={h ? fs * 0.79 : 0}
                      />
                      {num([...path, 'strokeWidth'], name + ' 보조선 굵기', 0.9, 0.1, 16)}
                    </>
                  )}
                </div>
              )
            })}
            <p className="science-help">
              축을 다른 상태에 연결하면 해당 좌표를 함께 편집합니다. 독립을 선택하면 현재 위치에서 연결을
              해제합니다.
            </p>
            {drop('상태점과 연결된 과정', points.length === 1)}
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
              label="출발 상태"
              options={ids.filter(([id]) => id !== c.to)}
              value={c.from}
              change={(v) => set([...p, 'from'], v)}
            />
            <Pick
              label="도착 상태"
              options={ids.filter(([id]) => id !== c.from)}
              value={c.to}
              change={(v) => set([...p, 'to'], v)}
            />
            <div className="science-row">
              <button onClick={() => set(p, reverseCurve(c))}>
                <ArrowLeftRight />
                방향 전환
              </button>
              <button
                onClick={() => {
                  const { next, key } = splitProcess(m, i)
                  selectPart(key, next)
                }}
              >
                <Plus />
                중간 상태
              </button>
            </div>
            <div className="science-row">
              <button onClick={straight} disabled={!c.in && !c.out}>
                직선으로
              </button>
              <button onClick={() => set(p, bendProcess(path, 0.5, 0, -fs * 0.76))}>위로 굽히기</button>
              <button onClick={() => set(p, bendProcess(path, 0.5, 0, fs * 0.76))}>아래로 굽히기</button>
            </div>
            <p className="science-help">접선 끝을 끌어 휘어짐을 바꾸세요. Shift를 누르면 15°씩 회전합니다.</p>
            {num([...p, 'strokeWidth'], '굵기', m.strokeWidth ?? 2.32, 0.1, 20)}
            <Toggle
              label="점선"
              checked={!!c.dash}
              onChange={(v) => (v ? set([...p, 'dash'], [5, 3]) : clear([...p, 'dash']))}
            />
            {toggle([...p, 'arrow'], '진행 방향 표시', true)}
            {c.arrow !== false && (
              <>
                {num([...p, 'at'], '화살촉 위치', 0.5, 0, 1, 0.001)}
                {num([...p, 'headSize'], '화살촉 크기', fs * 0.49, 1, 100)}
              </>
            )}
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              label="과정 표기"
              value={c.label}
              fs={fs}
              dy={-fs * 0.82}
              leader
            />
            {c.label && num([...p, 'labelAt'], '표기 기준 위치', path.at, 0, 1, 0.001)}
            {drop('과정선')}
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
            {drop('보조선')}
          </>
        )
    }
  }
  return (
    <>
      <Section name="상태 변화 그래프">
        <Pick label="편집할 부분" options={options} value={key} change={(v) => selectPart(v)} />
        {extras}
      </Section>
      <Section key={key} name={title}>
        {panel()}
      </Section>
    </>
  )
}
