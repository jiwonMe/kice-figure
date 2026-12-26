import { t } from '../../src/i18n/index'
import type { BitmapPlateMark as Plate } from '../../src/illustration/bitmap-types'
import type { Size } from '../../src/illustration/bitmap-edit'
import { layerResize } from '../../src/workspace/layer-resize'
import { assertFigureSchema } from '../../src/validate'
import { localFigures, unique } from '../workspace/local-figures'
import { imageCanvas, type Bitmap } from './media'

const transaction = localFigures('kice-figure-illustrations')
export const recentLimit = 6
export type Entry = {
  id: string
  revision: string
  time: number
  notes: number
  replacing: boolean
  thumbnail?: string
}
export type Snapshot = { plate: Plate; candidate?: Bitmap; page: Size }
export type Saved = { meta: Entry; snapshot: Snapshot }

function remove(index: IDBObjectStore, store: IDBObjectStore, id: string) {
  index.delete(id)
  store.delete(id)
  store.delete(id + '.image')
  store.delete(id + '.candidate')
}
export function recentIllustrations() {
  return transaction<Entry[]>(false, (index, _, done) => {
    const req = index.getAll()
    req.onsuccess = () => done((req.result as Entry[]).sort((a, b) => b.time - a.time))
  })
}
export function forgetIllustration(meta: Entry) {
  return transaction<boolean>(true, (index, store, done) => {
    const req = index.get(meta.id)
    req.onsuccess = () => {
      if (req.result?.revision !== meta.revision) return done(false)
      remove(index, store, meta.id)
      done(true)
    }
  })
}
async function preview(url: string) {
  const { canvas } = await imageCanvas(url, 136)
  return canvas.toDataURL('image/webp', 0.8)
}

// Keep image bytes separate. Moving a point or editing a caption only writes
// the small ink record. No request, credentials or reference input are stored.
export async function saveIllustration(snapshot: Snapshot, previous?: Saved) {
  const { plate, page, candidate } = snapshot
  const { url, ...ink } = plate
  const changed = previous?.snapshot.plate.url !== url
  const thumbnail = changed ? await preview(url).catch(() => undefined) : previous?.meta.thumbnail
  return transaction<Saved>(true, (index, store, done) => {
    const req = index.getAll()
    req.onsuccess = () => {
      const entries = req.result as Entry[]
      // Two windows can resume the same draft. An older writer must fork.
      const owned =
        previous && entries.some((e) => e.id === previous.meta.id && e.revision === previous.meta.revision)
      const id = owned ? previous.meta.id : unique()
      const meta: Entry = {
        id,
        revision: unique(),
        time: Date.now(),
        notes: plate.notes.length,
        replacing: !!candidate,
        thumbnail,
      }
      index.put(meta)
      store.put({ ink, page: { width: page.width, height: page.height } }, id)
      if (changed || !owned) store.put(url, id + '.image')
      if (!owned || candidate !== previous.snapshot.candidate) {
        if (candidate) store.put(candidate, id + '.candidate')
        else store.delete(id + '.candidate')
      }
      const old = entries.filter((e) => e.id !== id).sort((a, b) => b.time - a.time)
      for (const entry of old.slice(recentLimit - 1)) remove(index, store, entry.id)
      done({ meta, snapshot })
    }
  })
}
export async function readIllustration(meta: Entry): Promise<Saved> {
  const snapshot = await transaction<Snapshot | undefined>(false, (index, store, done) => {
    const head = index.get(meta.id),
      data = store.get(meta.id),
      image = store.get(meta.id + '.image')
    const candidate = store.get(meta.id + '.candidate')
    candidate.onsuccess = () => {
      if (head.result?.revision !== meta.revision || !data.result) return done(undefined)
      done({
        plate: { ...data.result.ink, url: image.result },
        page: data.result.page,
        candidate: candidate.result,
      })
    }
  })
  if (!snapshot) throw Error(t('다른 창에서 초안이 바뀌었습니다. 다시 선택하세요.'))
  const { plate, page, candidate } = snapshot
  if (plate.type !== 'bitmapPlate') throw Error(t('저장한 삽화를 읽을 수 없습니다.'))
  const marks = [plate]
  if (candidate) {
    marks.push({
      type: 'bitmapPlate',
      x: 0,
      y: 0,
      width: candidate.width,
      height: candidate.height,
      url: candidate.url,
      notes: [],
    })
  }
  assertFigureSchema({ figureVersion: 1, page, marks })
  return { meta, snapshot }
}

// Recovery always creates an independent copy. Scale the paper, annotation
// styles and image together when restoring into a different document.
export function onPaper({ page, plate }: Snapshot, to: Size): Plate {
  const { x, y, width: w, height: h } = plate
  const outside = x + w <= 0 || y + h <= 0 || x >= page.width || y >= page.height
  if (!outside && page.width === to.width && page.height === to.height) return plate
  const s = outside
    ? Math.min((0.84 * to.width) / w, (0.84 * to.height) / h)
    : Math.min(to.width / page.width, to.height / page.height)
  const left = outside ? (to.width - w * s) / 2 : (to.width - page.width * s) / 2 + x * s
  const top = outside ? (to.height - h * s) / 2 : (to.height - page.height * s) / 2 + y * s
  if (s === 1) return { ...plate, x: left, y: top }
  const plan = layerResize({ marks: [plate] }, ['0'], new Map([['0', { x, y, w, h }]]))
  const next = plan?.apply({ x: left, y: top, w: w * s, h: h * s })[0]?.[1] as Plate | undefined
  return next ?? plate
}
