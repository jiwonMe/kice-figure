import { t } from '../../../src/i18n/index'
import type { Handle } from '../../canvas/gizmo'
import { round, type Path } from '../../model'
import type { ExamPresenterMark as Presenter } from '../../../src/diagrams/presenter/types'
import { movePresenterHand, presenterLayout, reframePresenter } from '../../../src/diagrams/presenter/geometry'

export type PresenterGripShape = {
  kind: 'presenterGrip'
  part: 'target' | 'size' | 'flip'
  tip: string
  value: string
  width: number
}
export function presenterHandles(m: Presenter, base: Path): Handle[] {
  const { tip, source, facing, width, center, scale } = presenterLayout(m)
  const next = facing === 'right' ? 'left' : 'right'
  const flip = () => [[base, reframePresenter(m, { facing: next })]] as ReturnType<Handle['drag']>
  const grips: Handle[] = [
    {
      x: center.x,
      y: 0,
      label: t('인물 비율 조절'),
      cursor: 'ns-resize',
      handlesAlt: true,
      visual: {
        kind: 'presenterGrip',
        part: 'size',
        tip: t('아래를 고정하고 확대·축소 · Shift 10%씩{0}', (tip ? t(' · Alt 손끝 고정') : '')),
        value: Math.round(scale * 100) + '% · ' + round(m.height) + ' px',
        width,
      },
      drag(_dx, dy, shift, _precise, alt) {
        const ratio = alt && tip ? tip.y / m.height : 1
        let h = m.height - dy / ratio
        if (shift) h = (Math.round((h * 10) / source.height) * source.height) / 10
        return [[base, reframePresenter(m, { height: round(Math.max(12, h)) }, alt)]]
      },
    },
    {
      x: center.x,
      y: m.height,
      label: t('인물 좌우 반전'),
      cursor: 'pointer',
      click: flip,
      visual: {
        kind: 'presenterGrip',
        part: 'flip',
        tip: t('클릭해서 좌우 반전'),
        value: facing === 'left' ? t('왼쪽') : t('오른쪽'),
        width,
      },
      drag(dx) {
        return Math.abs(dx) > 6 ? flip() : []
      },
    },
  ]
  if (tip)
    grips.push({
      ...tip,
      label: t('손끝 위치'),
      cursor: 'move',
      visual: {
        kind: 'presenterGrip',
        part: 'target',
        tip: t('가리킬 곳으로 손끝 이동 · Shift 한 축'),
        value: round(m.x + tip.x) + ' , ' + round(m.y + tip.y),
        width,
      },
      drag(dx, dy, shift) {
        return [[base, movePresenterHand(m, tip.x + dx, tip.y + dy, shift)]]
      },
    })
  return grips
}
