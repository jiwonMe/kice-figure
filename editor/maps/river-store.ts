import { t } from '../../src/i18n/index'
type Shapes = Record<string, string[][]>
let cache: Shapes | undefined
let request: Promise<void> | undefined

export const riversReady = () => !!cache

export function loadRivers() {
  if (!request)
    request = import('../../src/maps/data/korea-river-shapes.json')
      .then((data) => {
        cache = data.default
      })
      .catch(() => {
        request = undefined
        throw Error(t('하천 좌표를 불러오지 못했습니다. 연결을 확인하고 다시 시도하세요.'))
      })
  return request
}

export function riverShapes(id: string) {
  if (!cache) throw Error(t('하천 좌표를 불러오는 중입니다.'))
  return cache[id]
}
