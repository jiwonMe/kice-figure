import { t } from '../../src/i18n/index'
import type { controls } from '../properties/ScienceFields'

type Props = { num: ReturnType<typeof controls>['num']; fs: number; sw: number }

export function AxisBreakFields({ num, fs, sw }: Props) {
  return (
    <>
      {num(['cut', 'at'], t('축 위치'), 0.5, 0.01, 0.99, 0.01)}
      {num(['cut', 'gap'], t('선 간격'), fs * 0.2, 0.1, 100)}
      {num(['cut', 'amplitude'], t('물결 높이'), fs * 0.12, 0, 100)}
      {num(['cut', 'wavelength'], t('물결 길이'), fs * 1.85, 0.1, 500)}
      {num(['cut', 'strokeWidth'], t('선 굵기'), sw * 0.83, 0.1, 50)}
    </>
  )
}
