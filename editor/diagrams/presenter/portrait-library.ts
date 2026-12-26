import { t } from '../../../src/i18n/index'
import type { FigureMark } from '../../../src/types'
import type { PresenterPose, PortraitLayer } from '../../../src/diagrams/presenter/types'
import { poseInfo } from '../../../src/diagrams/presenter/geometry'

const chunks = import.meta.glob<Record<string, PortraitLayer[]>>('../../../src/diagrams/presenter/art/*.json', {
  import: 'default',
})
const art = new Map<PresenterPose, PortraitLayer[]>()
const pending = new Map<string, Promise<void>>()

export function portraitDrawing(pose: PresenterPose): PortraitLayer[] {
  const drawing = art.get(pose)
  if (!drawing) throw new Error(t('인물 원화를 불러오지 못했습니다. {0}', t(poseInfo(pose).title)))
  return drawing
}

export const portraitReady = (pose: PresenterPose) => art.has(pose)

export async function loadPortrait(pose: PresenterPose) {
  if (portraitReady(pose)) return
  const pack = poseInfo(pose)?.pack
  const loader = chunks[`../../../src/diagrams/presenter/art/${pack}.json`]
  if (!loader) throw new Error(t('등록되지 않은 인물 삽화입니다.'))
  let task = pending.get(pack)
  if (!task) {
    task = loader()
      .then((data) => {
        for (const [key, paths] of Object.entries(data)) art.set(key as PresenterPose, paths)
      })
      .finally(() => pending.delete(pack))
    pending.set(pack, task)
  }
  await task
  portraitDrawing(pose)
}

export function preparePortraits(marks: FigureMark[]) {
  const wanted = new Set<PresenterPose>()
  function visit(list: FigureMark[]) {
    for (const mark of list) {
      if (mark.type === 'group') visit(mark.marks ?? [])
      if (mark.type === 'examPresenter') wanted.add(mark.pose)
    }
  }
  visit(marks)
  return Promise.all(Array.from(wanted, loadPortrait))
}
