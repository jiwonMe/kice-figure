import { t } from '../../src/i18n/index'
import { areaName } from '../../src/maps/korea-edit'

/** areaName() stays Korean because search terms are built from it. */
export function areaLabel(m: Parameters<typeof areaName>[0]) {
  const name = areaName(m)
  const count = /^(지역|시도) (\d+)곳$/.exec(name)
  if (!count) return t(name)
  return count[1] === '지역' ? t('지역 {0}곳', count[2]) : t('시도 {0}곳', count[2])
}
