import { PatternFields } from '../drawing/PatternFields'
import { useState } from 'react'
import { Plus, Trash2, ArrowLeftRight } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { RadialDiagramMark } from '../../src/charts/radial-types'
import { radialLayout } from '../../src/charts/radial-geometry'
import {
  makeRadial,
  makeRadialLayers,
  makeRadialPie,
  radialPart,
  radialSheet,
  removeRadialPart,
  splitBand,
  splitSlice,
} from '../../src/charts/radial-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from './Spreadsheet'
import { formatSize } from '../canvas/GripPrimitives'

export function RadialControls(props: ScienceProps<RadialDiagramMark>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props,
    fields = controls(props)
  const { num, set, toggle, text, clear, optional } = fields
  const key = focusPart && radialPart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i, j } = radialPart(m, key)!
  const { bands, fs, sw, hole, r, start, sweep } = radialLayout(m)
  const options: [string, string][] = [['diagram', '전체 배치']]
  for (const b of bands)
    for (const s of b.slices) {
      const title = s.s.label?.text.replaceAll('\n', ' ') || '구간 ' + (s.j + 1)
      options.push([
        'slice:' + b.i + ':' + s.j,
        b.i + 1 + '층 · ' + title + ' (' + formatSize(s.share * 100) + '%)',
      ])
    }
  if (m.center) options.push(['center', '가운데 글자'])
  if (m.caption) options.push(['caption', '제목'])
  m.guides?.forEach((q, k) => options.push(['guide:' + k, '원호 ' + (k + 1) + ' · ' + (q.label?.text ?? '')]))
  const [selectedBand, selectBand] = useState(kind === 'slice' ? i : 0)
  const n = dataTab ? Math.min(selectedBand, bands.length - 1) : kind === 'slice' ? i : 0
  const apply = ({ key, next }: { key: string; next: RadialDiagramMark }) => selectPart(key, next)
  const complete = (next?: RadialDiagramMark) => selectPart('diagram', next)
  const split = (n: number, k: number) => (
    <div className="science-row">
      <button onClick={() => apply(splitSlice(m, n, k))}>
        <Plus />
        구간 나누기
      </button>
      <button onClick={() => apply(splitBand(m, n))}>
        <Plus />층 나누기
      </button>
    </div>
  )
  const remove = (name: string, disabled = false) => (
    <div className="science-row">
      <button onClick={() => complete()}>전체 배치</button>
      <button disabled={disabled} className="remove" onClick={() => complete(removeRadialPart(m, key))}>
        <Trash2 />
        {name}
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        <Pick
          label="표 편집 층"
          value={String(n)}
          options={bands.map((q) => [String(q.i), String(q.i + 1) + '층'])}
          change={(v) => selectBand(+v)}
        />
        <Spreadsheet title="구간 값과 채우기" sheet={radialSheet(m, base, n)} update={update} />
        <p className="science-help">
          구간 값의 합은 {formatSize(bands[n].sum)}입니다. 비율은 이 합을 기준으로 계산합니다. 합계를 유지하면서
          나누려면 아래 버튼을 이용하세요.
        </p>
        {split(n, n === i ? j : 0)}
      </>
    )
  function layout() {
    const c = m.cycle,
      w = c?.width ?? hole * 0.154
    return (
      <>
        <p className="science-help">
          경계선을 따라 원을 끌면 양쪽 구간이 함께 바뀝니다. 바깥쪽 회전 손잡이로 전체를 돌리세요.
        </p>
        <Pick
          label="원형 구조 교체"
          options={[
            ['', '구조 선택…'],
            ['cycle', '세포 주기'],
            ['layers', '항성의 층'],
            ['pie', '원그래프'],
          ]}
          value=""
          change={(v) => {
            if (!v) return
            const create = v === 'cycle' ? makeRadial : v === 'pie' ? makeRadialPie : makeRadialLayers
            const next = create(m.x, m.y, r / (v === 'cycle' ? 105 : v === 'pie' ? 106 : 112))
            if (m.name) next.name = m.name
            if (m.annotations) next.annotations = m.annotations
            complete(next)
          }}
        />
        {split(0, 0)}
        {num(['radius'], '바깥 반지름', r, 0.1, 900)}
        {num(['hole'], '안쪽 반지름 비율', hole / r, c ? 0.01 : 0, 0.99, 0.01)}
        {num(['start'], '회전', start, -360, 360)}
        {num(['sweep'], '전체 중심각', sweep, 0.1, 360)}
        <Toggle
          label="안쪽 순환 화살표"
          checked={!!c}
          onChange={(v) => {
            if (!v) clear(['cycle'])
            else complete({ ...m, hole: m.hole || 0.45, cycle: {} })
          }}
        />
        {c && (
          <>
            {toggle(['cycle', 'reverse'], '반시계 방향')}
            {num(['cycle', 'width'], '화살표 너비', w, 0.01, Math.max(0.02, hole * 0.94))}
            {num(['cycle', 'headSize'], '화살촉 길이', w * 2.36, 0.1, 120)}
            {num(['cycle', 'headWidth'], '화살촉 너비', w * 2.93, 0.1, 120)}
            {num(['cycle', 'strokeWidth'], '화살표 선 굵기', 0.72, 0.05, 10, 0.05)}
            {text(['cycle', 'fill'], '화살표 채우기', 'white')}
          </>
        )}
        <div className="science-row">
          <button
            onClick={() => {
              const guides = [...(m.guides ?? []), { start: 245, sweep: 40, offset: fs * 0.93, arrow: true }]
              selectPart('guide:' + (guides.length - 1), { ...m, guides })
            }}
          >
            <Plus />
            원호 추가
          </button>
        </div>
        <OffsetFields label="가운데 글자" fields={fields} p={['center']} value={m.center} fs={fs} circle />
        <OffsetFields
          label="제목"
          fields={fields}
          p={['caption']}
          value={m.caption}
          fs={fs}
          dy={fs * 0.95}
          circle
        />
        {num(['fontSize'], '글자 크기', fs, 1, 140)}
        {num(['strokeWidth'], '테두리', sw, 0, 14, 0.05)}
        {num(['x'], '중심 X')}
        {num(['y'], '중심 Y')}
      </>
    )
  }
  function slice() {
    const b = bands[i],
      { s, share, span } = b.slices[j],
      p = ['bands', i, 'slices', j],
      l = [...p, 'label'],
      q = [...p, 'pattern']
    const single = b.slices.length === 1
    return (
      <>
        <p className="science-help">
          {formatSize(share * 100)}% · {formatSize(span)}° · 층 두께 {formatSize(b.thickness)}
        </p>
        <OffsetFields label="구간 표기" fields={fields} p={l} value={s.label} fs={fs} circle leader />
        {s.label && (
          <>
            {optional([...l, 'percent'], '백분율', { inline: '같은 줄', below: '아래 줄' })}
            {num([...l, 'at'], '원주상의 위치', 0.5, 0, 1, 0.01)}
            {num([...l, 'depth'], '중심에서 거리', 0.5, 0, 1, 0.01)}
            {s.label.leader && num([...l, 'elbow'], '꺾인 지시선 길이', 0, 0, 150)}
          </>
        )}
        {!single && num([...p, 'value'], '구간 값', s.value, 0.001, Math.max(100, b.sum * 2), 0.1)}
        {bands.length > 1 &&
          num(['bands', i, 'weight'], '층 두께 비중', 1, 0.001, Math.max(10, b.band.weight ?? 1), 0.05)}
        {text([...p, 'fill'], '배경색', 'white')}
        <PatternFields fields={fields} value={s.pattern} path={q} radius={r} />
        {split(i, j)}
        {remove(single ? '층 합치기' : '구간 합치기', single && bands.length === 1)}
      </>
    )
  }
  function guide() {
    const q = m.guides![i],
      p = ['guides', i]
    return (
      <>
        <OffsetFields
          label="원호 표기"
          fields={fields}
          p={[...p, 'label']}
          value={q.label}
          fs={fs}
          leader
          circle
        />
        {num([...p, 'start'], '시작각', 0, -360, 360)}
        {num([...p, 'sweep'], '중심각', 30, -360, 360)}
        {num([...p, 'offset'], '바깥 원과 간격', 0, 0.01 - r, 300)}
        {toggle([...p, 'arrow'], '방향 표시')}
        {q.arrow && num([...p, 'headSize'], '화살촉 길이', fs * 0.49, 0.1, 99)}
        <Toggle
          label="끝점 표시"
          checked={!!q.dot}
          onChange={(v) => (v ? set([...p, 'dot'], 4.3) : clear([...p, 'dot']))}
        />
        {q.dot && num([...p, 'dot'], '끝점 반지름', 4.3, 0.01, 65)}
        <Toggle
          label="점선"
          checked={!!q.dash}
          onChange={(v) => (v ? set([...p, 'dash'], [4, 3]) : clear([...p, 'dash']))}
        />
        {num([...p, 'strokeWidth'], '선 굵기', 1, 0, 18, 0.05)}
        <div className="science-row">
          <button onClick={() => set(p, { ...q, start: q.start + q.sweep, sweep: -q.sweep })}>
            <ArrowLeftRight />
            원호 반전
          </button>
        </div>
        {remove('원호 삭제')}
      </>
    )
  }
  const label = (k: 'center' | 'caption') => (
    <>
      <OffsetFields
        label={k === 'center' ? '가운데 글자' : '제목'}
        fields={fields}
        p={[k]}
        value={m[k]}
        fs={fs}
        dy={k === 'center' ? 0 : fs * 0.95}
        circle
      />
      {remove('글자 삭제')}
    </>
  )
  return (
    <Section name="원형 구간과 층">
      <Pick label="편집 대상" value={key} options={options} change={(v) => selectPart(v)} />
      {kind === 'slice'
        ? slice()
        : kind === 'guide'
          ? guide()
          : kind === 'center' || kind === 'caption'
            ? label(kind)
            : layout()}
    </Section>
  )
}
