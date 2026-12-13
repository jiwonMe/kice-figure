import { Plus, Trash2, ArrowLeftRight, Unlink2 } from 'lucide-react'
import type { FieldLinesMark, FluxAnchor, FluxEdge } from '../../../src/physics/electricity/flux-types'
import { fluxLayout } from '../../../src/physics/electricity/flux-geometry'
import {
  addFieldLine,
  changePoleShape,
  fluxBounds,
  fluxPart,
  fluxSheet,
  removeFluxPart,
  splitReflections,
} from '../../../src/physics/electricity/flux-edit'
import { fluxPatterns, makeFieldLines, type FluxPattern } from '../../../src/physics/electricity/flux-presets'
import { Section } from '../../properties/PropertyControls'
import { OffsetFields } from '../../properties/OffsetFields'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { Spreadsheet } from '../../charts/Spreadsheet'
import type { Path } from '../../model'

export function FluxControls(props: ScienceProps<FieldLinesMark>) {
  const { mark: m, focusPart, selectPart, dataTab, base, update } = props
  const fields = controls(props),
    { change, num, toggle, set, clear, optional } = fields
  const { minGap, maxGap, maxWidth, minLength } = fluxBounds(m)
  const { families, fs, raw, slide } = fluxLayout(m)
  const key = focusPart && fluxPart(m, focusPart) ? focusPart : 'scene'
  const { kind, i } = fluxPart(m, key)!
  const choices: [string, string][] = [
    ['scene', '장 전체'],
    ['first', '첫째 극'],
    ['second', '둘째 극'],
  ]
  families.forEach((f) =>
    choices.push(['lines:' + f[0].line.id, '선 ' + f[0].line.id + (f.length > 1 ? ' × ' + f.length : '')]),
  )
  const title = choices.find(([k]) => k === key)![1]
  const add = (
    <div className="science-row">
      <button
        onClick={() => {
          const { next, key } = addFieldLine(m)
          selectPart(key, next)
        }}
      >
        <Plus />
        장선 추가
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {add}
        {m.lines.length > 0 && <Spreadsheet title="선과 화살촉" sheet={fluxSheet(m, base)} update={update} />}
        <p className="science-help">
          선 한 행을 수정하면 연결된 대칭 복사본도 바뀝니다. 위치는 시작점 0부터 끝점 1까지입니다.
        </p>
      </>
    )
  function anchor(a: FluxAnchor, p: Path, label: string) {
    const value = 'pole' in a ? a.pole : 'edge' in a ? a.edge : 'free'
    const pos = raw(a)
    return (
      <>
        <Pick
          label={label}
          value={value}
          options={[
            ['first', '첫째 극'],
            ['second', '둘째 극'],
            ['top', '위 경계'],
            ['bottom', '아래 경계'],
            ['left', '왼쪽 경계'],
            ['right', '오른쪽 경계'],
            ['free', '자유 좌표'],
          ]}
          change={(v) => {
            const fresh: FluxAnchor =
              v === 'free' ? pos : v === 'first' || v === 'second' ? { pole: v } : { edge: v as FluxEdge }
            set(p, slide(fresh, pos))
          }}
        />
        {'x' in a ? (
          <>
            {num([...p, 'x'], label + ' X')}
            {num([...p, 'y'], label + ' Y')}
          </>
        ) : (
          !('pole' in a && m.shape === 'point') && (
            <>
              {'pole' in a &&
                fields.choose([...p, 'side'], label + ' 면', {
                  front: '마주 보는 면',
                  top: '윗면',
                  bottom: '아랫면',
                })}
              {num([...p, 'at'], label + ' 위치', 0, -1, 1, 0.01)}
            </>
          )
        )}
      </>
    )
  }
  function panel() {
    if (kind === 'scene')
      return (
        <>
          <p className="science-help">
            극을 끌면 간격이, 선을 끌면 휘어짐이 바뀝니다. 선을 선택하면 양 끝의 접선과 화살촉을 조절할 수
            있습니다.
          </p>
          <Pick
            label="극 모양"
            value={m.shape}
            options={[
              ['bar', '막대'],
              ['round', '둥근 끝'],
              ['point', '점전하'],
            ]}
            change={(v) => change(changePoleShape(m, v as FieldLinesMark['shape']))}
          />
          {num(['gap'], m.shape === 'point' ? '중심 간 거리' : '극 사이 간격', m.gap, minGap, maxGap)}
          {num(['poleWidth'], m.shape === 'point' ? '점전하 지름' : '극 굵기', m.poleWidth, 0.01, maxWidth)}
          {num(['angle'], '축 회전', 0, -360, 360)}
          {num(['length'], '축 방향 길이', m.length, minLength, 1600)}
          {num(['span'], '수직 방향 길이', m.span, m.poleWidth, 1600)}
          {toggle(['frame'], '테두리 표시', true)}
          {toggle(['arrows'], '기본 화살촉', true)}
          {num(['headSize'], '화살촉 크기', fs * 0.435, 0.1, 72)}
          {num(['strokeWidth'], '선 굵기', 1, 0.1, 20)}
          {num(['poleStrokeWidth'], '극 테두리', m.strokeWidth ?? 1, 0.1, 20)}
          {num(['fontSize'], '글자 크기', fs, 1, 100)}
          {num(['x'], '중심 X')}
          {num(['y'], '중심 Y')}
          <details className="science-detail">
            <summary>미리 만든 배치로 교체</summary>
            {Object.entries(fluxPatterns).map(([k, name]) => (
              <div key={k} className="science-row">
                <button
                  onClick={() => {
                    const pattern = k as FluxPattern
                    const v = makeFieldLines(pattern, m.x, m.y)
                    const next = makeFieldLines(pattern, m.x, m.y, Math.min(m.span / v.span, m.length / v.length))
                    selectPart('scene', {
                      ...next,
                      ...(m.name && { name: m.name }),
                      ...(m.annotations && { annotations: m.annotations }),
                    })
                  }}
                >
                  {name}
                </button>
              </div>
            ))}
          </details>
        </>
      )
    if (kind === 'first' || kind === 'second') {
      return (
        <>
          <OffsetFields
            fields={fields}
            p={[kind, 'label']}
            value={m[kind]?.label}
            label="극 표기"
            fs={fs}
            dy={m.shape === 'point' ? -fs : 0}
            leader
          />
          {fields.text([kind, 'fill'], '채움색', 'white')}
          {num(['gap'], m.shape === 'point' ? '중심 간 거리' : '극 사이 간격', m.gap, minGap, maxGap)}
          {num(['poleWidth'], '극 굵기', m.poleWidth, 0.01, maxWidth)}
          <p className="science-help">
            기준축을 따라 양쪽이 함께 움직입니다. 글자는 극을 선택한 뒤 따로 옮길 수 있습니다.
          </p>
        </>
      )
    }
    const c = m.lines[i],
      p = ['lines', i],
      path = families[i][0]
    const arrow = c.arrow ?? m.arrows ?? true
    return (
      <>
        {optional([...p, 'mirror'], '대칭', { axis: '극을 잇는 축', across: '수직 이등분선', both: '두 축 모두' })}
        {(c.mirror === 'across' || c.mirror === 'both') &&
          toggle([...p, 'reverseAcross'], '반대 극에서 방향 반전')}
        {c.mirror && (
          <div className="science-row">
            <button onClick={() => change(splitReflections(m, i))}>
              <Unlink2 />
              {families[i].length}개 선으로 분리
            </button>
          </div>
        )}
        {toggle([...p, 'arrow'], '화살촉 표시', m.arrows ?? true)}
        {arrow && (
          <>
            <div className="science-row">
              <button onClick={() => set([...p, 'reverse'], !c.reverse)}>
                <ArrowLeftRight />
                방향 전환
              </button>
              {c.arrow !== undefined && <button onClick={() => clear([...p, 'arrow'])}>기본 표시 따르기</button>}
            </div>
            {num([...p, 'at'], '화살촉 위치', 0.5, 0, 1, 0.01)}
            {num([...p, 'headSize'], '화살촉 크기', m.headSize ?? fs * 0.435, 0.1, 72)}
          </>
        )}
        {num([...p, 'strokeWidth'], '선 굵기', m.strokeWidth ?? 1, 0.1, 20)}
        {anchor(c.from, [...p, 'from'], '시작점')}
        {anchor(c.to, [...p, 'to'], '끝점')}
        <details className="science-detail">
          <summary>접선 조절</summary>
          {(['out', 'in'] as const).map((k) => {
            const v = path.unmirror(path.handle(k === 'out' ? 'from' : 'to'))
            const name = k === 'out' ? '시작' : '끝'
            return (
              <div key={k}>
                {(['x', 'y'] as const).map((axis) => {
                  const next = { ...v, ...c[k] }
                  return (
                    <div key={axis}>
                      {c[k]
                        ? num([...p, k, axis], name + ' 접선 ' + axis.toUpperCase(), v[axis], -1600, 1600)
                        : axis === 'x' && (
                            <div className="science-row">
                              <button onClick={() => set([...p, k], next)}>{name} 접선 직접 지정</button>
                            </div>
                          )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </details>
        <div className="science-row">
          <button
            disabled={!c.out && !c.in}
            onClick={() => {
              const q = { ...c }
              delete q.in
              delete q.out
              set(p, q)
            }}
          >
            직선으로
          </button>
          <button className="remove" onClick={() => selectPart('scene', removeFluxPart(m, key))}>
            <Trash2 />
            {c.mirror ? '대칭 묶음 삭제' : '선 삭제'}
          </button>
        </div>
      </>
    )
  }
  return (
    <>
      <Section name="자기력선과 전기력선">
        <Pick label="편집할 부분" options={choices} value={key} change={(v) => selectPart(v)} />
        {add}
      </Section>
      <Section key={key} name={title}>
        {panel()}
      </Section>
    </>
  )
}
