import { t } from '../../src/i18n/index'
import { ListPlus, X } from 'lucide-react'
import type { Source } from '../../src/math/source'
import type { Output } from './math-runtime'
import { useMotionPosition } from './motion-position'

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
  const { bar, placement } = useMotionPosition(output.inspection.points[initial[0]], source, output, z, 200)
  if (!placement) return null
  return (
    <div
      ref={bar}
      className="mc-motion-bar mc-select-points"
      data-slot="pick-points"
      style={{ left: placement.left, top: placement.top }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <ListPlus aria-hidden />
      <span role="status">{t('점 {0}개 선택', count)}</span>
      <button type="button" onClick={done} data-ui-hint="" aria-description={t('선택 완료 (Enter)')}>
        {t('완료')}
      </button>
      <button type="button" onClick={cancel} data-ui-hint="" aria-description={t('선택 취소 (Esc)')} aria-label={t('선택 취소')}>
        <X />
      </button>
    </div>
  )
}
