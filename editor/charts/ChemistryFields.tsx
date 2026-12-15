import { Focus, FlipHorizontal2, Plus } from 'lucide-react'
import { catalystPath, chemistryAnchors, flipFusion } from '../../src/charts/chemistry'
import type { SignalPlotMark } from '../../src/charts/signal-types'
import { controls, type ScienceProps } from '../properties/ScienceFields'

export function ChemistryFields(props: ScienceProps<SignalPlotMark>) {
  const { mark: m, selectPart, focusPart } = props
  const { change, num } = controls(props)
  const { triple, start, end, peak } = chemistryAnchors(m)
  const field = (q: NonNullable<typeof triple>, name: string, k: 'x' | 'y' = 'y') =>
    num(['series', q.i, 'knots', q.j, k], name, q.point[k], -1e6, 1e6)
  if (m.dataView === 'phaseBoundary' && triple) {
    const flipped = flipFusion(m)
    return (
      <>
        <div className="science-row">
          <button aria-pressed={focusPart === triple.key} onClick={() => selectPart(triple.key)}>
            <Focus />
            삼중점
          </button>
          {flipped && (
            <button onClick={() => change(flipped)}>
              <FlipHorizontal2 />
              융해선 기울기 반전
            </button>
          )}
        </div>
        {(!focusPart || focusPart === 'origin') && (
          <>
            {field(triple, '삼중점 X', 'x')}
            {field(triple, '삼중점 Y')}
            <p className="science-help">세 경계가 만나는 점을 끌면 경계선과 연결한 눈금이 따라옵니다.</p>
          </>
        )}
      </>
    )
  }
  if (m.dataView === 'reactionPath' && start && end && peak) {
    const route = catalystPath(m)
    return (
      <>
        <div className="science-row">
          <button aria-pressed={focusPart === peak.key} onClick={() => selectPart(peak.key)}>
            <Focus />
            최고점
          </button>
          {route && (
            <button onClick={() => selectPart('series:촉매', route)}>
              <Plus />
              촉매 경로 추가
            </button>
          )}
        </div>
        {(!focusPart || focusPart === 'origin') && (
          <>
            {field(start, '반응물 높이')}
            {field(peak, '최고점 높이')}
            {field(end, '생성물 높이')}
            <p className="science-help">점이나 눈금을 위아래로 끌면 같은 높이로 연결한 점도 움직입니다.</p>
          </>
        )}
      </>
    )
  }
  return null
}
