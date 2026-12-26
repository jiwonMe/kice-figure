import { locale, t } from '../../src/i18n/index'
import type { Diagnostic, MathDiagramMark, MathScene } from '../../src/math/types'
import type { Motion } from '../../src/math/motion/inputs'
import type { MotionRequest } from '../../src/math/motion/solve'
import type { Attachment, LinkQuery } from '../../src/math/snapping/link'
import type { Output, Reply, Request } from './math.worker'

export type { Output }
export class DiagramError extends Error {
  constructor(
    message: string,
    readonly issues?: Diagnostic[],
    readonly proposed?: string,
  ) {
    super(message)
  }
}
let worker: Worker | undefined
let serial = 0
const cache = new Map<string, Output>()
const requests = new Map<string, Promise<Output>>()
type Job = {
  sourceKey?: string
  transient: boolean
  timer: ReturnType<typeof setTimeout>
  reject: (e: Error) => void
  resolve: (data: Output) => void
}
const pending = new Map<number, Job>()
const linkStudies = new Map<number, (links: Attachment[]) => void>()
export function checkPointLinks(mark: MathDiagramMark, links: LinkQuery, ready: (links: Attachment[]) => void) {
  worker ??= build()
  const id = ++serial
  linkStudies.set(id, ready)
  worker.postMessage({ id, mark, links } satisfies Request)
  return () => {
    linkStudies.delete(id)
  }
}
const studies = new Map<number, (motion?: Motion) => void>()
export function studyMath(
  mark: MathDiagramMark,
  study: NonNullable<Request['study']>,
  ready: (v?: Motion) => void,
) {
  worker ??= build()
  const id = ++serial
  studies.set(id, ready)
  worker.postMessage({ id, mark, study } satisfies Request)
  return () => {
    studies.delete(id)
  }
}
const signature = ({ width, dsl }: Pick<MathDiagramMark, 'width' | 'dsl'>) => width + '\n' + dsl

function reset(message: string) {
  worker?.terminate()
  worker = undefined
  for (const job of pending.values()) {
    clearTimeout(job.timer)
    job.reject(new DiagramError(message))
  }
  pending.clear()
  studies.clear()
  linkStudies.clear()
}

function build() {
  const w = new Worker(new URL('./math.worker.ts', import.meta.url), { type: 'module' })
  if (locale() !== 'ko') w.postMessage({ locale: locale() })
  w.onmessage = ({ data }: MessageEvent<Reply>) => {
    if ('links' in data || linkStudies.has(data.id)) {
      linkStudies.get(data.id)?.('links' in data ? data.links : [])
      linkStudies.delete(data.id)
      return
    }
    if ('studied' in data || studies.has(data.id)) {
      studies.get(data.id)?.('studied' in data ? data.studied : undefined)
      studies.delete(data.id)
      return
    }
    const job = pending.get(data.id)
    if (!job) return
    clearTimeout(job.timer)
    pending.delete(data.id)
    if ('error' in data) job.reject(new DiagramError(data.error, data.issues, data.proposed))
    else {
      const value = data.value
      // A transient drawing may have used a local substitute for one
      // dynamic label. The print cache must only contain committed loads.
      // A pending coefficient choice has the original DSL. Replacing its
      // scene would reset the active gesture and close the choice menu.
      if (job.transient || value.motion?.choose) {
        job.resolve(value)
        return
      }
      const signatureKey = signature({ width: value.scene.width, dsl: value.dsl })
      // A portable file can enter with unsolved coordinates. Both the
      // imported mark and the solved version must be printable on first load.
      if (job.sourceKey && job.sourceKey !== signatureKey) cache.set(job.sourceKey, value)
      cache.delete(signatureKey)
      cache.set(signatureKey, value)
      // Keep simple drags fast without keeping dozens of intricate solid views.
      let bytes = 0,
        kept = 0
      for (const [key, item] of [...cache].reverse()) {
        bytes += item.svg.length
        if (key !== signatureKey && (++kept >= 36 || bytes > 5_000_000)) cache.delete(key)
      }
      job.resolve(value)
    }
  }
  w.onmessageerror = w.onerror = () => {
    if (w === worker) reset(t('작도 엔진을 불러오지 못했습니다. 다시 실행하세요.'))
  }
  return w
}
export function peekMath(m: MathDiagramMark) {
  return cache.get(signature(m))
}
/** Cursor previews can reuse installed Upmath formulas. Only a committed
 * edit should fetch a new formula or enter the printable scene cache. */
export function previewMath(m: MathDiagramMark, change: string | MotionRequest) {
  return typeof change === 'string'
    ? loadMath({ ...m, dsl: change }, false, false, undefined, true)
    : loadMath(m, false, false, change, true)
}
export function loadMath(
  m: MathDiagramMark,
  refresh = false,
  arrange: Request['arrange'] = false,
  edit?: MotionRequest | Request['nearby'] | Request['meeting'],
  transient = false,
) {
  const meeting = edit && 'intersection' in edit ? edit : undefined
  const nearby = edit && 'proposed' in edit ? edit : undefined
  const motion = edit && 'delta' in edit ? edit : undefined
  const requestKey =
    (edit ? JSON.stringify(edit) : arrange ? 'fit:' + JSON.stringify(arrange) + ':' : '') + signature(m)
  const key = transient ? 'preview:' + requestKey : requestKey
  const loaded = cache.get(requestKey)
  if (loaded && !refresh) {
    cache.delete(requestKey)
    cache.set(requestKey, loaded)
    return Promise.resolve(loaded)
  }
  const active = requests.get(key)
  if (active) return active
  const task = new Promise<Output>((resolve, reject) => {
    worker ??= build()
    const id = ++serial
    const send = (local: boolean) =>
      worker?.postMessage({ id, mark: m, local, arrange, motion, nearby, meeting, transient } satisfies Request)
    const job: Job = {
      sourceKey: !edit && !arrange ? requestKey : undefined,
      transient,
      resolve,
      reject,
      timer: setTimeout(() => {
        // An offline link must not block the tab. Keep the original DSL intact.
        job.timer = setTimeout(() => reset(t('도면 계산이 너무 오래 걸립니다. 식이나 반복 횟수를 확인하세요.')), 6000)
        send(true)
      }, 8000),
    }
    pending.set(id, job)
    send(false)
  }).finally(() => requests.delete(key))
  requests.set(key, task)
  return task
}
export const loadMathScene = async (m: MathDiagramMark) => (await loadMath(m)).scene
export function mathScene(m: MathDiagramMark): MathScene {
  const result = peekMath(m)
  if (!result) throw new Error(t('수학 도면을 준비하고 있습니다.'))
  return result.scene
}
