import type { FractionMark } from '../../src/types'
import { fractionSpacing } from '../../src/print/fraction'
import { Section } from '../properties/PropertyControls'
import { controls, type ScienceProps } from '../properties/ScienceFields'
import { ArrowDownUp } from 'lucide-react'

export function FractionControls(props: ScienceProps<FractionMark>) {
  const m = props.mark
  const { fontSize, denominatorSize, padding, gap, denominatorGap } = fractionSpacing(m)
  const { num, text, choose, optional, change } = controls(props)
  const linked = m.denominatorSize === undefined
  return (
    <>
      <Section name="분수">
        {typeof m.numerator === 'string' && text(['numerator'], '분자')}
        {typeof m.denominator === 'string' && text(['denominator'], '분모')}
        <div className="science-row">
          <button onClick={() => change({ ...m, numerator: m.denominator, denominator: m.numerator })}>
            <ArrowDownUp />
            분자·분모 교환
          </button>
        </div>
        {optional(['font'], '서체', { 'kice:gothic': '고딕', 'kice:serif': '명조', 'kice:math': '수식' }, '자동')}
        {text(['fill'], '글자와 선 색상', 'black')}
        {num(['fontSize'], linked ? '글자 크기' : '분자 크기', fontSize, 1, 240)}
        {num(['denominatorSize'], '분모 크기', denominatorSize, 1, 240)}
        {!linked && (
          <div className="science-row">
            <button
              onClick={() => {
                const q = { ...m }
                delete q.denominatorSize
                change(q)
              }}
            >
              글자 크기 연결
            </button>
          </div>
        )}
      </Section>
      <Section name="분수선">
        {typeof m.x === 'number' && num(['x'], '위치 X', 0, -1e4, 1e4)}
        {typeof m.y === 'number' && num(['y'], '위치 Y', 0, -1e4, 1e4)}
        {choose(['align'], '기준점', { left: '왼쪽 끝', center: '가운데' })}
        {num(['strokeWidth'], '선 굵기', 1, 0, 30, 0.05)}
        {num(['padding'], '가로 여백', padding, 0, 500)}
        {num(['gap'], '분자 간격', gap, 0, 500)}
        {num(['denominatorGap'], '분모 간격', denominatorGap, 0, 500)}
        <div className="science-row">
          <button
            onClick={() => {
              const q = { ...m }
              delete q.gap
              delete q.denominatorGap
              delete q.padding
              change(q)
            }}
          >
            여백 자동 맞춤
          </button>
        </div>
        <p className="science-help">
          분자와 분모는 더블클릭으로 수정합니다. 위아래를 끌어 간격을 바꾸세요. Shift로 두 간격을 맞춥니다.
        </p>
      </Section>
    </>
  )
}
