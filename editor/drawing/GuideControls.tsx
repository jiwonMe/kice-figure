import { ArrowLeftRight, CornerDownLeft } from 'lucide-react'
import type { DrawingGuideMark } from '../../src/drawing/guide-types'
import { guidePart } from '../../src/drawing/guide-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { MeasurementFields } from '../properties/MeasurementFields'

const names = {
  spring: '용수철',
  wave: '물결선',
  arrow: '화살표',
  double: '양쪽 화살표',
  line: '선분',
  dimension: '치수선',
}
export function GuideControls(props: ScienceProps<DrawingGuideMark>) {
  const { mark: m, focusPart, selectPart } = props
  const fields = controls(props)
  const { num, text, set, toggle } = fields
  const parts: [string, string][] = []
  if (m.formula) parts.push(['formula', m.formula.leader ? '지시선과 설명' : '수식'])
  for (const [i, q] of (m.guides ?? []).entries()) parts.push(['guides:' + i, names[q.kind ?? 'line']])
  for (const [i] of (m.angles ?? []).entries()) parts.push(['angles:' + i, '각도'])
  const key = focusPart && guidePart(m, focusPart) ? focusPart : parts[0]?.[0]
  const q = key ? guidePart(m, key) : undefined
  const fs = m.fontSize ?? 18
  const g = q && q.kind !== 'formula' ? m[q.kind]?.[q.i] : undefined
  const path = q ? [q.kind, q.i] : []
  return (
    <>
      {q && (
        <Section name={parts.find((s) => s[0] === key)![1]}>
          {parts.length > 1 && (
            <Pick label="작도 요소" options={parts} value={key} change={(id) => selectPart(id)} />
          )}
          {q.kind === 'formula' && m.formula && (
            <>
              {text(['formula', 'text'], '내용')}
              {num(['formula', 'fontSize'], '글자 크기', fs, 1, 300)}
              {toggle(['formula', 'leader'], '지시선')}
              {num(['formula', 'dx'], '가로 이동')}
              {num(['formula', 'dy'], '세로 이동')}
              <div className="science-row">
                {[
                  ['분수', '\\frac{a}{b}'],
                  ['벡터', '\\vec{v}'],
                  ['위 첨자', 'x^2'],
                  ['아래 첨자', 'x_1'],
                  ['제곱근', '√2'],
                ].map(([title, s]) => (
                  <button key={title} data-ui-hint="" aria-description={s + ' 넣기'} onClick={() => set(['formula', 'text'], s)}>
                    {title}
                  </button>
                ))}
              </div>
              <p className="science-help">캔버스에서 수식을 더블클릭해 수정하세요.</p>
            </>
          )}
          {g && (
            <>
              {'vertex' in g && toggle([...path, 'rays'], '각의 두 변 표시', true)}
              <MeasurementFields
                value={g}
                p={path}
                fs={fs}
                fields={fields}
                ids={[]}
                position={(p) => p}
                anchorEditor={(_, p, label) => (
                  <details className="science-detail">
                    <summary>{label} 좌표</summary>
                    <div className="fields">
                      {num([...p, 'x'], label + ' X')}
                      {num([...p, 'y'], label + ' Y')}
                    </div>
                  </details>
                )}
              />
              <div className="science-row">
                <button
                  onClick={() =>
                    set(path, {
                      ...g,
                      from: g.to,
                      to: g.from,
                      ...(!('vertex' in g) && g.bend ? { bend: -g.bend } : {}),
                      ...(!('vertex' in g) && g.axis === 'aligned' ? { baseline: -(g.baseline ?? 1.5 * fs) } : {}),
                    })
                  }
                >
                  <ArrowLeftRight />
                  방향 반전
                </button>
                {'vertex' in g && (
                  <button onClick={() => set([...path, 'label'], 'auto')}>
                    <CornerDownLeft />
                    각도 자동 표시
                  </button>
                )}
              </div>
            </>
          )}
        </Section>
      )}
      <Section name="위치" open={!q}>
        {num(['x'], 'X', m.x, -10000, 10000)}
        {num(['y'], 'Y', m.y, -10000, 10000)}
      </Section>
    </>
  )
}
