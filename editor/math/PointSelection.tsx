import { useMemo } from 'react'
import { ListPlus, X } from 'lucide-react'
import type { Source } from '../../src/math/source'
import type { Output } from './math-runtime'
import { motionPosition } from './motion-position'

type Props = {
  initial: string[]
  count: number
  output: Output
  source: Source
  z: number
  done: () => void
  cancel: () => void
}

/** Stay in place while the author adds or removes points by tapping. */
export function PointSelection({ initial, count, output, source, z, done, cancel }: Props) {
  const placement = useMemo(() => {
    const p = output.inspection.points[initial[0]]
    return p && motionPosition(p, source, output, z, 200)
  }, [initial, output, source, z])
  if (!placement) return null
  return (
    <div
      className="mc-motion-bar mc-select-points"
      data-slot="pick-points"
      style={{ left: placement.left, top: placement.top }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <ListPlus aria-hidden />
      <span role="status">점 {count}개 선택</span>
      <button type="button" onClick={done} title="선택 완료 (Enter)">
        완료
      </button>
      <button type="button" onClick={cancel} title="선택 취소 (Esc)" aria-label="선택 취소">
        <X />
      </button>
    </div>
  )
}
