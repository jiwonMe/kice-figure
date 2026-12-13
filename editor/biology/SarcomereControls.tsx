import type { SarcomereMark } from '../../src/biology/living-types'
import { filamentLayout } from '../../src/biology/living-geometry'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { InspectorText, Numeric, Section } from '../properties/PropertyControls'

export function SarcomereControls(props: ScienceProps<SarcomereMark>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props
  const { num, text, set, choose } = controls(props),
    { fs, rows, gap, separated, thickStart, thinEnd } = filamentLayout(m)
  const key = focusPart ?? 'diagram'
  const measure = separated ? ['가는 필라멘트', '왼쪽 I대', 'H대'] : ['왼쪽 I대', '겹치는 구간', 'H대']
  const values = [
    separated ? thinEnd : thickStart,
    separated ? thickStart : Math.max(0, thinEnd - thickStart),
    m.width - 2 * thinEnd,
  ]
  const label = (k: 'endLabels' | 'regionLabels', i: number, name: string) => {
    const arr = m[k] ?? (k === 'endLabels' ? ['Z_{1}', 'Z_{2}'] : ['㉠', '㉡', '㉢'])
    return (
      <InspectorText
        key={k + i}
        name={name}
        value={arr[i]}
        change={(v) =>
          v.trim() &&
          update([[[...base, k], arr.map((q, j) => (i === j ? v : q))]], JSON.stringify([...base, k, i]))
        }
      />
    )
  }
  const measures = (
    <Section name="길이 표시">
      {choose(['measure'], '위쪽 치수선', { regions: '마디 전체', filament: '마디와 가는 필라멘트' })}
      {text(['spanLabel'], '마디 이름', 'X')}
      {label('endLabels', 0, '왼쪽 Z선')}
      {label('endLabels', 1, '오른쪽 Z선')}
      {measure.map((name, i) => label('regionLabels', i, name + ' · ' + Number(values[i].toFixed(2))))}
      {thinEnd < thickStart && (
        <p className="science-help">
          두 필라멘트가 겹치지 않습니다. 가는 필라멘트의 길이를 늘리면 겹치는 구간이 생깁니다.
        </p>
      )}
    </Section>
  )
  const lengths = (
    <Section name="필라멘트">
      {(['thin', 'thick'] as const).map((k) => (
        <Numeric
          key={k}
          name={(k === 'thin' ? '가는' : '굵은') + ' 필라멘트 (%)'}
          value={m[k] * 100}
          change={(v) => set([k], v / 100, true)}
          bounds={[k === 'thin' ? 0.1 : 0, k === 'thin' ? 50 : 100, 0.01]}
        />
      ))}
      {num(['rows'], '가는 필라멘트 줄 수', rows, 2, 100, 1)}
      {num(['thinWidth'], '가는 선 굵기', 1.5, 0.05, 20, 0.05)}
      {num(['thickWidth'], '굵은 선 굵기', 4.5, 0.05, 20, 0.05)}
    </Section>
  )
  if (dataTab)
    return (
      <>
        {measures}
        {lengths}
      </>
    )
  return (
    <>
      <Section name="근육 원섬유">
        <Pick
          label="편집 대상"
          value={key}
          change={(v) => selectPart(v)}
          options={[
            ['diagram', '전체 배치'],
            ['length', '마디와 Z선'],
            ['thin', '가는 필라멘트'],
            ['thick', '굵은 필라멘트'],
            ['labels', '이름과 치수선'],
          ]}
        />
        <p className="science-help">
          가는 선의 원형 끝과 굵은 선의 뾰족한 끝을 끌어 양쪽 길이를 맞춥니다. Shift를 누르고 Z선을 끌면 중심을
          유지합니다.
        </p>
      </Section>
      {(key === 'thin' || key === 'thick' || key === 'diagram') && lengths}
      {key === 'labels' && measures}
      <Section name="마디와 Z선" open={key === 'length' || key === 'diagram'}>
        {num(['width'], '마디 길이', m.width, 1, 1200)}
        {num(['height'], '마디 높이', m.height, 1, 550)}
        {num(['zWidth'], 'Z선 굵기', 4.5, 0.05, 20, 0.05)}
        {num(['midlineWidth'], '중앙선 굵기', 1.5, 0.05, 20, 0.05)}
        {num(['x'], '시작 X')}
        {num(['y'], '시작 Y')}
      </Section>
      {key !== 'labels' && measures}
      <Section name="글자와 간격" open={key === 'labels'}>
        {num(['fontSize'], '글자 크기', fs, 0.1, 100)}
        {num(['dimensionGap'], '치수선 간격', gap, 0.1, 200)}
        {num(['labelGap'], '이름 간격', fs * 0.22, -100, 200)}
        {num(['endLabelGap'], 'Z선 이름 간격', fs * 0.67, -100, 200)}
        {num(['regionGap'], '아래 구간 이름 간격', m.labelGap ?? fs * 0.22, -100, 200)}
      </Section>
    </>
  )
}
