import type { PresenterPose, ExamPresenterMark } from '../../../src/diagrams/presenter/types'
import { presenterLayout } from '../../../src/diagrams/presenter/geometry'
type Images = typeof import('../../../src/diagrams/presenter/large.json')
let ready: Images | undefined, loading: Promise<void> | undefined
export function printPortrait(pose: PresenterPose) {
  return ready?.[pose]
}
type Layer = { type?: string; marks?: Layer[] }
export function preparePortraits(marks: Layer[]) {
  function detailed(m: Layer): boolean {
    if (m.type === 'examPresenter') return presenterLayout(m as ExamPresenterMark).print
    return !!m.marks?.some(detailed)
  }
  if (ready || !marks.some(detailed)) return
  return (loading ??= import('../../../src/diagrams/presenter/large.json')
    .then(({ default: data }) => {
      ready = data
    })
    .catch(() => {
      loading = undefined
      throw Error('고해상도 인물을 읽지 못했습니다. 원본 크기를 선택하거나 다시 시도하세요.')
    }))
}
