import { t } from '../../src/i18n/index'
import { ArrowLeftRight, CornerDownLeft } from 'lucide-react'
import type { DrawingGuideMark } from '../../src/drawing/guide-types'
import { guidePart } from '../../src/drawing/guide-edit'
import { flipArc } from '../../src/drawing/length-arc'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { MeasurementFields } from '../properties/MeasurementFields'

const names = {
  spring: t('용수철'),
  wave: t('물결선'),
  arrow: t('화살표'),
  double: t('양쪽 화살표'),
  line: t('선분'),
  dimension: t('치수선'),
  lengthArc: t('길이 호'),
}
export function GuideControls(props: ScienceProps<DrawingGuideMark>) {
  const { mark: m, focusPart, selectPart } = props
  const fields = controls(props)
  const { num, text, set, toggle } = fields
  const parts: [string, string][] = []
  if (m.formula) parts.push(['formula', m.formula.leader ? t('지시선과 설명') : t('수식')])
  for (const [i, q] of (m.guides ?? []).entries()) parts.push(['guides:' + i, names[q.kind ?? 'line']])
  for (const [i] of (m.angles ?? []).entries()) parts.push(['angles:' + i, t('각도')])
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
            <Pick label={t('작도 요소')} options={parts} value={key} change={(id) => selectPart(id)} />
          )}
          {q.kind === 'formula' && m.formula && (
            <>
              {text(['formula', 'text'], t('내용'))}
              {num(['formula', 'fontSize'], t('글자 크기'), fs, 1, 300)}
              {toggle(['formula', 'leader'], t('지시선'))}
              {num(['formula', 'dx'], t('가로 이동'))}
              {num(['formula', 'dy'], t('세로 이동'))}
              <div className="science-row">
                {[
                  [t('분수'), '\\frac{a}{b}'],
                  [t('벡터'), '\\vec{v}'],
                  [t('위 첨자'), 'x^2'],
                  [t('아래 첨자'), 'x_1'],
                  [t('제곱근'), '√2'],
                ].map(([title, s]) => (
                  <button key={title} data-ui-hint="" aria-description={t('{0} 넣기', s)} onClick={() => set(['formula', 'text'], s)}>
                    {title}
                  </button>
                ))}
              </div>
              <p className="science-help">{t('캔버스에서 수식을 더블클릭해 수정하세요.')}</p>
            </>
          )}
          {g && (
            <>
              {'vertex' in g && toggle([...path, 'rays'], t('각의 두 변 표시'), true)}
              <MeasurementFields
                value={g}
                p={path}
                fs={fs}
                fields={fields}
                ids={[]}
                position={(p) => p}
                anchorEditor={(_, p, label) => (
                  <details className="science-detail">
                    <summary>{t('{0} 좌표', label)}</summary>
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
                      ...(!('vertex' in g) && g.kind === 'lengthArc' ? flipArc(g) : g),
                      from: g.to,
                      to: g.from,
                      ...(!('vertex' in g) && g.bend ? { bend: -g.bend } : {}),
                      ...(!('vertex' in g) && g.axis === 'aligned' ? { baseline: -(g.baseline ?? 1.5 * fs) } : {}),
                    })
                  }
                >
                  <ArrowLeftRight />
                  {t('방향 반전')}
                </button>
                {'vertex' in g && (
                  <button onClick={() => set([...path, 'label'], 'auto')}>
                    <CornerDownLeft />
                    {t('각도 자동 표시')}
                  </button>
                )}
              </div>
            </>
          )}
        </Section>
      )}
      <Section name={t('위치')} open={!q}>
        {num(['x'], 'X', m.x, -10000, 10000)}
        {num(['y'], 'Y', m.y, -10000, 10000)}
      </Section>
    </>
  )
}
