import { Toggle } from '../../properties/DialFields'
import { ArrowLeftRight, CopyPlus, Plus, Trash2 } from 'lucide-react'
import type { InductionLoopMark, LoopSite } from '../../../src/physics/electricity/induction-types'
import { inductionLayout, frameSides } from '../../../src/physics/electricity/induction-geometry'
import {
  changeLoopKind,
  convertLoop,
  inductionPart,
  inductionSheet,
  removeInductionPart,
  repeatPosition,
} from '../../../src/physics/electricity/induction-edit'
import { degrees } from '../../../src/earth/orbit-geometry'
import { Section, Numeric } from '../../properties/PropertyControls'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields } from '../../properties/OffsetFields'
import { Spreadsheet } from '../../charts/Spreadsheet'
import { loopEdgeNames } from './induction-handles'
import type { Path } from '../../model'

export function InductionControls(props: ScienceProps<InductionLoopMark>) {
  const { mark: m, focusPart, selectPart, dataTab, base, update } = props
  const fields = controls(props),
    { num, toggle, text, set, clear, change } = fields
  const { positions, fs } = inductionLayout(m),
    s = m.shape
  const key = focusPart && inductionPart(m, focusPart) ? focusPart : 'shape'
  const { kind, i } = inductionPart(m, key)!
  const path = ['positions', i],
    f = positions[i],
    p = f.pose
  const options: [string, string][] = [['shape', '고리 모양 · 모든 위치']]
  positions.forEach(({ pose: v }) => options.push(['positions:' + v.id, v.id + (v.dash ? ' · 점선' : ' · 실선')]))
  const sides: [string, string][] = frameSides.map((v) => [v, loopEdgeNames[v]])
  const edges: [string, string][] = [
    ['center', '중심'],
    ...f.edges.map(({ name }): [string, string] => [name, loopEdgeNames[name]]),
  ]
  const nextPosition = (
    <div className="science-row">
      <button
        onClick={() => {
          const { next, key } = repeatPosition(m, i)
          selectPart(key, next)
        }}
      >
        <CopyPlus />
        다음 위치 추가
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {nextPosition}
        <Spreadsheet title="고리의 위치와 회전" sheet={inductionSheet(m, base)} update={update} />
        <p className="science-help">
          가로와 세로는 기준점으로부터 오른쪽과 아래쪽 거리입니다. 각도는 반시계 방향으로 증가합니다.
        </p>
      </>
    )
  function site(q: LoopSite, a: Path, label: string) {
    return (
      <>
        <Pick label={label} value={q.edge} options={edges} change={(v) => set([...a, 'edge'], v)} />
        {q.edge !== 'center' && num([...a, 'at'], '변 위 위치', 0.5, 0, 1, 0.01)}
      </>
    )
  }
  const attachment = s.kind === 'frame' ? 'right' : 'arc'
  const togglePart = (k: string, name: string, checked: boolean, init: unknown, a: Path = path) => (
    <Toggle label={name} checked={checked} onChange={(v) => (v ? set([...a, k], init) : clear([...a, k]))} />
  )
  const addSquare = () => {
    const squares = [...(p.squares ?? []), { edge: attachment, at: 1, size: fs * 0.44, angle: 90 }]
    set([...path, 'squares'], squares)
  }
  function shared() {
    return (
      <>
        <p className="science-help">
          한 위치에서 크기를 바꾸면 모든 고리가 함께 바뀝니다. 고리의 중심이나 선을 끌면 해당 위치만 이동합니다.
        </p>
        <Pick
          label="고리 모양"
          value={s.kind}
          options={[
            ['frame', '사각형'],
            ['sector', '부채꼴·이중 원호'],
            ['ring', '원형'],
          ]}
          change={(v) => change(changeLoopKind(m, v as typeof s.kind))}
        />
        {s.kind === 'frame' ? (
          <>
            {num(['shape', 'width'], '너비', s.width, 1, 1600)}
            {num(['shape', 'height'], '높이', s.height, 1, 1600)}
            <Toggle
              label="오른쪽 파임"
              checked={!!s.notch}
              onChange={(v) => {
                const shape = { ...s }
                if (v) shape.notch = { depth: 0.5, top: 1 / 3, bottom: 2 / 3 }
                else delete shape.notch
                change(convertLoop(m, shape))
              }}
            />
            {s.notch && (
              <>
                {num(['shape', 'notch', 'depth'], '파인 깊이', 0.5, 0.01, 0.99, 0.01)}
                {num(['shape', 'notch', 'top'], '파임 시작', 0.33, 0.01, s.notch.bottom - 0.01, 0.01)}
                {num(['shape', 'notch', 'bottom'], '파임 끝', 0.67, s.notch.top + 0.01, 0.99, 0.01)}
              </>
            )}
            {togglePart(
              'sensor',
              'LED 연결',
              !!s.sensor,
              {
                text: 'A',
                width: s.width * 0.6,
                height: fs * 1.03,
                label: { text: 'LED', leader: true, dy: -fs * 1.45 },
              },
              ['shape'],
            )}
            {s.sensor && (
              <>
                {text(['shape', 'sensor', 'text'], 'LED 이름')}
                {num(['shape', 'sensor', 'at'], '윗변 위치', 0.5, 0, 1, 0.01)}
                {num(['shape', 'sensor', 'width'], 'LED 너비', s.sensor.width, 1, 400)}
                {num(['shape', 'sensor', 'height'], 'LED 높이', s.sensor.height, 1, 200)}
                <OffsetFields
                  fields={fields}
                  p={['shape', 'sensor', 'label']}
                  value={s.sensor.label}
                  label="LED 표기"
                  fs={fs}
                  dy={-fs * 1.4}
                  leader
                />
              </>
            )}
          </>
        ) : (
          <>
            {num(['shape', 'radius'], '반지름', s.radius, 1, 800)}
            {s.kind === 'sector' && (
              <>
                {num(['shape', 'sweep'], '중심각', s.sweep, 0.1, 359.9)}
                <Toggle
                  label="반대편 원호"
                  checked={!!s.returnRadius}
                  onChange={(v) => {
                    const shape = { ...s }
                    if (v) shape.returnRadius = s.radius * 0.65
                    else delete shape.returnRadius
                    change(convertLoop(m, shape))
                  }}
                />
                {s.returnRadius && num(['shape', 'returnRadius'], '반대편 반지름', s.returnRadius, 1, 800)}
              </>
            )}
          </>
        )}
        {num(['strokeWidth'], '도선 굵기', 2.6, (m.coreWidth ?? 0) + 0.1, 60)}
        {num(['coreWidth'], '도선 내부 굵기', 0, 0, Math.max(0, (m.strokeWidth ?? 2.6) - 0.1))}
        {!!m.coreWidth && text(['fill'], '내부 색', 'white')}
        {num(['fontSize'], '글자 크기', fs, 1, 120)}
        {num(['x'], '전체 기준 X')}
        {num(['y'], '전체 기준 Y')}
      </>
    )
  }
  function movement() {
    const v = p.velocity,
      u = p.rotation
    const a = [...path, 'velocity'],
      b = [...path, 'rotation']
    return (
      <>
        {togglePart('velocity', '속도 화살표', !!v, {
          ...(!p.marker && { site: { edge: attachment } }),
          length: fs * 1.57,
          gap: fs * 0.4,
          angle: 0,
          label: { text: '*v*' },
        })}
        {v && (
          <>
            <Toggle
              label="시작점 따로 지정"
              checked={!!v.site}
              onChange={(on) =>
                on
                  ? set([...a, 'site'], { edge: p.marker?.edge ?? attachment, at: p.marker?.at ?? 0.5 })
                  : clear([...a, 'site'])
              }
            />
            {v.site && site(v.site, [...a, 'site'], '화살표 시작점')}
            {num([...a, 'angle'], '속도 방향', 0, -360, 360)}
            {num([...a, 'length'], '화살표 길이', v.length, 0.1, 800)}
            {num([...a, 'gap'], '시작 간격', 0, -200, 200)}
            {num([...a, 'strokeWidth'], '화살표 굵기', 1.67, 0.1, 15)}
            {num([...a, 'headSize'], '화살촉 크기', fs * 0.48, 0.1, 100)}
            <OffsetFields
              fields={fields}
              p={[...a, 'label']}
              value={v.label}
              label="속도 표기"
              fs={fs}
              dy={-fs * 0.57}
            />
          </>
        )}
        {togglePart('rotation', '회전 화살표', !!u, { radius: fs * 0.87, start: 135, sweep: 189 })}
        {u && (
          <>
            {num([...b, 'radius'], '화살표 반지름', u.radius, 1, 800)}
            {num([...b, 'start'], '시작 각도', u.start, -360, 360)}
            <Numeric
              name="회전각"
              value={Math.abs(u.sweep)}
              bounds={[0.1, 359.9, 0.1]}
              change={(v) => set([...b, 'sweep'], Math.sign(u.sweep) * v, true)}
            />
            <div className="science-row">
              <button onClick={() => set(b, { ...u, start: degrees(u.start + u.sweep), sweep: -u.sweep })}>
                <ArrowLeftRight />
                회전 방향 전환
              </button>
            </div>
            {num([...b, 'strokeWidth'], '회전선 굵기', 1.03, 0.1, 15)}
            {num([...b, 'headSize'], '화살촉 크기', fs * 0.41, 0.1, 100)}
            <OffsetFields
              fields={fields}
              p={[...b, 'label']}
              value={u.label}
              label="회전 표기"
              fs={fs}
              dy={-fs * 0.65}
            />
          </>
        )}
      </>
    )
  }
  function notes() {
    const marker = [...path, 'marker'],
      label = [...path, 'callout']
    return (
      <>
        {togglePart('marker', '기준점 표시', !!p.marker, { edge: attachment, label: { text: 'p' } })}
        {p.marker && (
          <>
            {site(p.marker, marker, '기준점 연결')}
            {num([...marker, 'radius'], '점 반지름', fs * 0.158, 0, 50)}
            <OffsetFields
              fields={fields}
              p={[...marker, 'label']}
              value={p.marker.label}
              label="기준점 표기"
              fs={fs}
              dx={-fs * 0.59}
              leader
            />
          </>
        )}
        {togglePart('callout', '고리 이름 표시', !!p.callout, {
          edge: s.kind === 'frame' ? 'top' : 'arc',
          label: { text: '금속 고리', leader: true, dy: -fs * 1.7 },
        })}
        {p.callout && (
          <>
            {site(p.callout, label, '지시선 연결')}
            <OffsetFields
              fields={fields}
              p={[...label, 'label']}
              value={p.callout.label}
              label="고리 이름"
              fs={fs}
              dy={-fs * 1.4}
              leader
            />
          </>
        )}
        <div className="science-row">
          {s.kind === 'frame' && (
            <button
              onClick={() =>
                set(
                  [...path, 'dimensions'],
                  [...(p.dimensions ?? []), { side: 'bottom', distance: fs, label: { text: '*d*' } }],
                )
              }
            >
              <Plus />
              치수선
            </button>
          )}
          <button onClick={addSquare}>
            <Plus />
            직각
          </button>
        </div>
        {p.dimensions?.map((d, j) => {
          const t = [...path, 'dimensions', j]
          return (
            <details key={j} className="science-detail">
              <summary>
                {loopEdgeNames[d.side]} 치수선 {j + 1}
              </summary>
              <Pick label="측정할 변" options={sides} value={d.side} change={(v) => set([...t, 'side'], v)} />
              {num([...t, 'distance'], '변에서 거리', d.distance, -500, 500)}
              {toggle([...t, 'curved'], '곡선 표시')}
              {!d.curved && num([...t, 'extension'], '양끝 보조선', fs * 0.27, 0, 100)}
              {num([...t, 'strokeWidth'], '선 굵기', 0.87, 0.1, 16)}
              <OffsetFields fields={fields} p={[...t, 'label']} value={d.label} label="길이 표기" fs={fs} />
              <div className="science-row">
                <button
                  onClick={() =>
                    set(
                      [...path, 'dimensions'],
                      p.dimensions!.filter((_, k) => k !== j),
                    )
                  }
                >
                  치수선 삭제
                </button>
              </div>
            </details>
          )
        })}
        {p.squares?.map((v, j) => {
          const a = [...path, 'squares', j]
          return (
            <details key={j} className="science-detail">
              <summary>직각 기호 {j + 1}</summary>
              {site(v, a, '연결할 변')}
              {num([...a, 'size'], '기호 크기', v.size, 0.1, 100)}
              {num([...a, 'angle'], '기호 각도', 0, -360, 360)}
              <div className="science-row">
                <button
                  onClick={() =>
                    set(
                      [...path, 'squares'],
                      p.squares!.filter((_, k) => k !== j),
                    )
                  }
                >
                  직각 삭제
                </button>
              </div>
            </details>
          )
        })}
      </>
    )
  }
  return (
    <>
      <Section name="이동·회전하는 금속 고리">
        <Pick label="편집할 부분" value={key} options={options} change={(v) => selectPart(v)} />
        {nextPosition}
      </Section>
      {kind === 'shape' ? (
        <Section name="공통 모양">{shared()}</Section>
      ) : (
        <>
          <Section name={p.id + ' 위치'} key={key}>
            {num([...path, 'x'], '가로 위치', 0, -1600, 1600)}
            {num([...path, 'y'], '세로 위치', 0, -1600, 1600)}
            {num([...path, 'angle'], '고리 회전', 0, -360, 360)}
            {togglePart('dash', '점선 표시', !!p.dash, [fs * 0.28, fs * 0.16])}
            {p.dash && (
              <>
                {num([...path, 'dash', 0], '점선 길이', fs * 0.28, 0.1, 100)}
                {num([...path, 'dash', 1], '점선 간격', fs * 0.16, 0.1, 100)}
              </>
            )}
            <div className="science-row">
              <button onClick={() => selectPart('shape')}>공통 모양 편집</button>
              <button
                className="remove"
                disabled={positions.length === 1}
                onClick={() => selectPart('shape', removeInductionPart(m, key))}
              >
                <Trash2 />이 위치 삭제
              </button>
            </div>
          </Section>
          <Section name="이동과 회전">{movement()}</Section>
          <Section name="기준점과 치수">{notes()}</Section>
        </>
      )}
    </>
  )
}
