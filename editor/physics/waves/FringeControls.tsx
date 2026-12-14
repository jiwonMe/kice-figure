import { Plus, Trash2, RotateCw } from 'lucide-react'
import { Toggle } from '../../properties/DialFields'
import type { FringePatternMark, FringeStrip } from '../../../src/physics/waves/fringe-types'
import { fringeLayout } from '../../../src/physics/waves/fringe-geometry'
import {
  fringePart,
  turnFringe,
  addFringePoint,
  newMeasure,
  removeFringePart,
  fringeSheet,
} from '../../../src/physics/waves/fringe-edit'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields, type CommonFields } from '../../properties/OffsetFields'
import type { Path } from '../../model'
import { Section } from '../../properties/PropertyControls'
import { Spreadsheet } from '../../charts/Spreadsheet'

type Props = ScienceProps<FringePatternMark>
export function StripFields({
  m,
  p,
  fields,
  vertical,
  fs,
}: {
  m: FringeStrip
  p: Path
  fields: CommonFields
  vertical: boolean
  fs: number
}) {
  const { set, clear, choose, num } = fields
  const { length } = fringeLayout(m, vertical)
  const q = [...p, 'measure']
  return (
    <>
      {num([...p, 'period'], '무늬 간격', m.period, Math.max(0.1, length / 256), length * 1.5)}
      {num([...p, 'phase'], '밝은 띠 이동', 0, -length / 2, length / 2)}
      {choose([...p, 'profile'], '밝기 변화', { soft: '부드럽게', linear: '선형', cosine: '코사인' })}
      <details className="science-detail">
        <summary>크기와 명암</summary>
        {num([...p, 'width'], '무늬 너비', m.width, 1, 1000)}
        {num([...p, 'height'], '무늬 높이', m.height, 1, 1000)}
        {num([...p, 'dark'], '어두운 띠', 48, 0, 255, 1)}
        {num([...p, 'light'], '밝은 띠', 242, 0, 255, 1)}
      </details>
      <Toggle
        label="간격 표시"
        checked={!!m.measure}
        onChange={(v) => (v ? set(q, newMeasure(m, vertical, fs)) : clear(q))}
      />
      {m.measure && (
        <>
          {num([...q, 'start'], '시작 차수', 0, -10, 10, 0.5)}
          {num([...q, 'cycles'], '주기 수', 1, 0.01, 10, 0.01)}
          {num([...q, 'baseline'], '거리선 위치', m.measure.baseline, -500, 500)}
          <OffsetFields fields={fields} p={[...q, 'label']} value={m.measure.label} label="간격 표기" fs={fs} />
          <details className="science-detail">
            <summary>치수 보조선</summary>
            {num([...q, 'headSize'], '화살촉 크기', fs * 0.45, 0.1, 80)}
            {num([...q, 'clearance'], '무늬와 간격', m.period * 0.17, -120, 120)}
            {num([...q, 'extension'], '연장 길이', m.period * 0.17, -120, 120)}
            <Toggle
              label="점선"
              checked={!!m.measure.dash}
              onChange={(v) => (v ? set([...q, 'dash'], [4, 3]) : clear([...q, 'dash']))}
            />
          </details>
        </>
      )}
    </>
  )
}
export function FringeControls(props: Props) {
  const { mark: m, base, update, dataTab, selectPart, focusPart } = props
  const fields = controls(props)
  const { num, change, set, clear, choose } = fields,
    fs = m.fontSize ?? 26
  const add = () => {
    const { key, next } = addFringePoint(m)
    selectPart(key, next)
  }
  if (dataTab)
    return (
      <>
        <Spreadsheet title="관측점" sheet={fringeSheet(m, base)} update={update} />
        <div className="science-row">
          <button onClick={add}>
            <Plus />
            관측점
          </button>
        </div>
        <p className="science-help">밝은 띠의 중심은 정수 차수, 어두운 띠의 중심은 반정수 차수입니다.</p>
      </>
    )
  const key = fringePart(m, focusPart ?? '') ? focusPart! : 'strip'
  const options: [string, string][] = [['strip', '간섭무늬']]
  if (m.title) options.push(['title', '이름'])
  if (m.measure) options.push(['measure', '무늬 간격'])
  for (const t of m.samples ?? []) options.push(['samples:' + t.id, '관측점 ' + t.id])
  const { kind, i } = fringePart(m, key)!
  const sample = kind === 'samples' ? m.samples?.[i] : null,
    p = ['samples', i]
  return (
    <>
      <Section name="간섭무늬">
        <Pick label="편집할 부분" options={options} value={key} change={(v) => selectPart(v)} />
        <div className="science-row">
          <button onClick={() => change(turnFringe(m))}>
            <RotateCw />
            {m.vertical ? '가로로 배치' : '세로로 배치'}
          </button>
          <button onClick={add}>
            <Plus />
            관측점
          </button>
        </div>
        <p className="science-help">
          핀을 끌어 기준 밝은 띠를 옮기세요. 핀 옆의 손잡이는 간격을 바꿉니다. 관측점을 끌며 Shift를 누르면 반
          주기씩 이동합니다.
        </p>
      </Section>
      {sample && (
        <Section name={'관측점 ' + sample.id}>
          {num([...p, 'at'], '차수', sample.at, -10, 10, 0.01)}
          {num([...p, 'offset'], m.vertical ? '가로 이동' : '세로 이동', 0, -200, 200)}
          {num([...p, 'dot'], '점 반지름', fs * 0.16, 0.1, 120)}
          {choose([...p, 'fill'], '점 색', { black: '검은색', white: '흰색' })}
          <OffsetFields
            fields={fields}
            p={[...p, 'label']}
            value={sample.label}
            label="관측점 표기"
            fs={fs}
            dy={-fs * 0.78}
          />
          <Toggle
            label="글자에 흰 테두리"
            checked={!!sample.halo}
            onChange={(v) => (v ? set([...p, 'halo'], fs * 0.15) : clear([...p, 'halo']))}
          />
          <div className="science-row">
            <button className="remove" onClick={() => selectPart('strip', removeFringePart(m, key))}>
              <Trash2 />
              관측점 삭제
            </button>
          </div>
        </Section>
      )}
      <Section name="띠와 간격" open={!sample}>
        <StripFields m={m} vertical={!!m.vertical} fields={fields} p={[]} fs={fs} />
        <OffsetFields
          fields={fields}
          p={['title']}
          value={m.title}
          label="무늬 이름"
          fs={fs}
          dy={-m.height / 2 - fs * 0.7}
        />
        {num(['fontSize'], '글자 크기', fs, 1, 150)}
        {num(['x'], '시작 X')}
        {num(['y'], '시작 Y')}
      </Section>
    </>
  )
}
