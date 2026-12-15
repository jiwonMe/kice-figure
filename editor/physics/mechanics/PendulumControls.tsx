import { Toggle } from '../../properties/DialFields'
import { Plus, ArrowLeftRight, Trash2 } from 'lucide-react'
import type { PendulumMark } from '../../../src/physics/mechanics/pendulum-types'
import { pendulumLayout } from '../../../src/physics/mechanics/pendulum-geometry'
import { addBob, pendulumPart, removePendulumPart, pendulumSheet } from '../../../src/physics/mechanics/pendulum-edit'
import type { Path } from '../../model'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { Section } from '../../properties/PropertyControls'
import { OffsetFields } from '../../properties/OffsetFields'
import { Spreadsheet } from '../../charts/Spreadsheet'

export function PendulumControls(props: ScienceProps<PendulumMark>) {
  const { mark: m, update, base, focusPart, selectPart, dataTab } = props
  const fields = controls(props),
    { num, text, set, toggle, clear } = fields
  const { positions: P, length: l, arc: a, vertical: v } = m,
    { fs, heights, positions } = pendulumLayout(m)
  const key = focusPart && pendulumPart(m, focusPart) ? focusPart : 'pivot'
  const { kind, i } = pendulumPart(m, key)!
  const options: [string, string][] = [['pivot', '회전축과 실']]
  const choices: [string, string][] = P.map((q) => [q.id, q.id + (q.ghost ? ' · 점선' : ' · 실선')])
  for (const [id, name] of choices) options.push(['positions:' + id, name])
  if (a) options.push(['arc', '원호 궤적'])
  heights.forEach((_, j) => options.push(['heights:' + j, '높이 ' + (j + 1)]))
  const add = () => {
    const { next, key } = addBob(m)
    selectPart(key, next)
  }
  const extra = (
    <div className="science-row">
      <button onClick={add}>
        <Plus />추 위치
      </button>
      <button
        onClick={() => {
          const start = kind === 'positions' ? i : 0
          const y = positions[start].bob.y
          const other = positions.find((q, j) => j !== start && Math.abs(q.bob.y - y) > 0.1)
          const d = {
            from: P[start].id,
            to: other?.spec.id ?? l + fs * 2,
            x: Math.max(...positions.map((q) => q.bob.x)) + fs * 1.6,
            label: { text: '*h*' },
          }
          selectPart('heights:' + heights.length, { ...m, heights: [...(m.heights ?? []), d] })
        }}
      >
        <Plus />
        높이 치수
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {extra}
        <Spreadsheet title="추의 위치와 크기" sheet={pendulumSheet(m, base)} update={update} />
        <p className="science-help">
          수직 아래가 0°입니다. 왼쪽은 음수, 오른쪽은 양수로 입력하세요. 반지름을 비우면 공통 크기를 따릅니다.
        </p>
      </>
    )
  function optional(p: Path, label: string, value: unknown, init: unknown) {
    return <Toggle label={label} checked={value !== undefined} onChange={(on) => (on ? set(p, init) : clear(p))} />
  }
  function remove(name: string, disabled = false) {
    return (
      <div className="science-row">
        <button onClick={() => selectPart('pivot')}>진자 전체</button>
        <button
          disabled={disabled}
          className="remove"
          onClick={() => selectPart('pivot', removePendulumPart(m, key))}
        >
          <Trash2 />
          {name} 삭제
        </button>
      </div>
    )
  }
  function common() {
    return (
      <>
        <p className="science-help">
          추는 원호 위에서 움직입니다. 실 가운데를 끌면 모든 위치의 길이가 함께 바뀝니다.
        </p>
        {num(['length'], '실 길이', l, Math.max(1, 1 - (a?.offset ?? 0)), 1400)}
        {num(['radius'], '추 반지름', m.radius, 0.1, 100)}
        {num(['strokeWidth'], '선 굵기', 1.22, 0.1, 20)}
        {num(['fontSize'], '글자 크기', fs, 1, 100)}
        {num(['x'], '회전축 X')}
        {num(['y'], '회전축 Y')}
        {optional(['vertical'], '수직 기준선', v, {})}
        {v && (
          <>
            {num(['vertical', 'length'], '기준선 길이', l, 0.1, 1400)}
            {optional(['vertical', 'square'], '직각 표시', v.square, fs * 0.55)}
            {v.square !== undefined && num(['vertical', 'square'], '직각 방향과 크기', v.square, -100, 100)}
            {num(['vertical', 'strokeWidth'], '선 굵기', 0.96, 0.1, 20)}
          </>
        )}
        <div className="science-row">
          <button
            disabled={P.length < 2}
            onClick={() => selectPart('arc', a ? undefined : { ...m, arc: { from: P[0].id, to: P.at(-1)!.id } })}
          >
            {a ? '궤적 편집' : '궤적 추가'}
          </button>
        </div>
      </>
    )
  }
  function pose() {
    const q = P[i],
      p = ['positions', i],
      r = q.radius ?? m.radius,
      d = q.measure
    return (
      <>
        {num([...p, 'angle'], '수직선 기준 각도', q.angle, -180, 180)}
        {toggle([...p, 'ghost'], '점선으로 표시')}
        {toggle([...p, 'shaded'], '입체 음영')}
        {!q.shaded && text([...p, 'fill'], '추 색', 'white')}
        {optional([...p, 'dot'], '가운데 점', q.dot, r * 0.32)}
        {q.dot && num([...p, 'dot'], '점 반지름', q.dot, 0.1, 100)}
        {optional([...p, 'radius'], '이 위치만 크기 지정', q.radius, m.radius)}
        {q.radius && num([...p, 'radius'], '반지름', r, 0.1, 120)}
        {num([...p, 'ropeWidth'], '실 굵기', m.strokeWidth ?? 1.22, 0.1, 20)}
        {num([...p, 'strokeWidth'], '추 윤곽선', m.strokeWidth ?? 1.22, 0.1, 20)}
        <OffsetFields
          fields={fields}
          p={[...p, 'label']}
          value={q.label}
          label="추 이름"
          fs={fs}
          dy={r + fs * 0.59}
          leader
        />
        <OffsetFields
          fields={fields}
          p={[...p, 'caption']}
          value={q.caption}
          label="보조 표기"
          fs={fs}
          dy={-r - fs * 0.59}
          leader
        />
        {optional([...p, 'angleMark'], '각도 표시', q.angleMark, { radius: l * 0.23, label: { text: '*θ*' } })}
        {q.angleMark && (
          <>
            {num([...p, 'angleMark', 'radius'], '각도 호 반경', l * 0.23, 0.1, 600)}
            <OffsetFields
              fields={fields}
              p={[...p, 'angleMark', 'label']}
              value={q.angleMark.label}
              label="각도 기호"
              fs={fs}
              dy={fs * 0.72}
            />
          </>
        )}
        {optional([...p, 'measure'], '실 길이 표시', d, { bend: fs, label: { text: '*l*' } })}
        {d && (
          <>
            {num([...p, 'measure', 'bend'], '치수선 휨', fs, -400, 400)}
            <OffsetFields
              fields={fields}
              p={[...p, 'measure', 'label']}
              value={d.label}
              label="길이 기호"
              fs={fs}
            />
          </>
        )}
        {remove('추 위치', P.length <= 1)}
      </>
    )
  }
  function path() {
    if (!a) return null
    return (
      <>
        <Pick
          label="시작 위치"
          value={a.from}
          options={choices.filter(([id]) => id !== a.to)}
          change={(v) => set(['arc', 'from'], v)}
        />
        <Pick
          label="끝 위치"
          value={a.to}
          options={choices.filter(([id]) => id !== a.from)}
          change={(v) => set(['arc', 'to'], v)}
        />
        {toggle(['arc', 'arrow'], '진행 방향')}
        <div className="science-row">
          <button
            onClick={() =>
              set(['arc'], { ...a, from: a.to, to: a.from, trimStart: a.trimEnd ?? 0, trimEnd: a.trimStart ?? 0 })
            }
          >
            <ArrowLeftRight />
            시작과 끝 교환
          </button>
        </div>
        {num(['arc', 'offset'], '실 길이와의 차이', 0, 1 - l, 500)}
        {num(['arc', 'trimStart'], '앞부분 줄이기', 0, 0, 0.999 - (a.trimEnd ?? 0), 0.001)}
        {num(['arc', 'trimEnd'], '뒷부분 줄이기', 0, 0, 0.999 - (a.trimStart ?? 0), 0.001)}
        {num(['arc', 'strokeWidth'], '선 굵기', 0.94, 0.1, 30)}
        {a.arrow && num(['arc', 'headSize'], '화살촉 크기', fs * 0.48, 0.1, 120)}
        {remove('궤적')}
      </>
    )
  }
  function height() {
    const h = heights[i].spec,
      p = ['heights', i],
      direct = typeof h.to === 'number'
    return (
      <>
        <Pick
          label="시작 위치"
          value={h.from}
          options={choices.filter(([id]) => id !== h.to)}
          change={(v) => set([...p, 'from'], v)}
        />
        <Pick
          label="끝 위치"
          value={direct ? '' : String(h.to)}
          options={[['', '기준면 지정'], ...choices.filter(([id]) => id !== h.from)]}
          change={(v) => set([...p, 'to'], v || l + fs * 2)}
        />
        {direct && num([...p, 'to'], '기준면 높이', l, -1500, 1500)}
        {num([...p, 'x'], '치수선 위치', 0, -1500, 1500)}
        {num([...p, 'extension'], '연장선 여백', fs * 0.32, 0, 140)}
        {optional([...p, 'outside'], '바깥쪽 화살표', h.outside, fs * 0.63)}
        {!!h.outside && num([...p, 'outside'], '화살표 길이', fs * 0.63, 0.1, 180)}
        {num([...p, 'headSize'], '화살촉 크기', fs * 0.39, 0.1, 120)}
        <OffsetFields
          fields={fields}
          p={[...p, 'label']}
          value={h.label}
          label="높이 표기"
          fs={fs}
          dx={fs * 0.62}
        />
        {remove('치수')}
      </>
    )
  }
  return (
    <>
      <Section name="편집 대상" summary={options.find(([id]) => id === key)?.[1]}>
        <Pick label="편집할 부분" value={key} options={options} change={(v) => selectPart(v)} />
        {extra}
      </Section>
      <Section name={options.find(([id]) => id === key)![1]} key={key}>
        {kind === 'pivot' ? common() : kind === 'positions' ? pose() : kind === 'arc' ? path() : height()}
      </Section>
    </>
  )
}
