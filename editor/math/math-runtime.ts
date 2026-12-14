import type { Diagnostic, MathDiagramMark, MathScene } from '../../src/math/types'
import type { Output, Reply, Request } from './math.worker'

export type { Output }
export class DiagramError extends Error {
  constructor(
    message: string,
    readonly issues?: Diagnostic[],
  ) {
    super(message)
  }
}
let worker: Worker | undefined
let serial = 0
const cache = new Map<string, Output>()
const requests = new Map<string, Promise<Output>>()
type Job = {
  timer: ReturnType<typeof setTimeout>
  reject: (e: Error) => void
  resolve: (data: Output) => void
}
const pending = new Map<number, Job>()
const signature = ({ width, dsl }: Pick<MathDiagramMark, 'width' | 'dsl'>) => width + '\n' + dsl

function reset(message: string) {
  worker?.terminate()
  worker = undefined
  for (const job of pending.values()) {
    clearTimeout(job.timer)
    job.reject(new DiagramError(message))
  }
  pending.clear()
}

function build() {
  const w = new Worker(new URL('./math.worker.ts', import.meta.url), { type: 'module' })
  w.onmessage = ({ data }: MessageEvent<Reply>) => {
    const job = pending.get(data.id)
    if (!job) return
    clearTimeout(job.timer)
    pending.delete(data.id)
    if ('error' in data) job.reject(new DiagramError(data.error, data.issues))
    else {
      const value = data.value
      const signatureKey = signature({ width: value.scene.width, dsl: value.dsl })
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
    if (w === worker) reset('작도 엔진을 불러오지 못했습니다. 다시 실행하세요.')
  }
  return w
}
export function peekMath(m: MathDiagramMark) {
  return cache.get(signature(m))
}
export function loadMath(m: MathDiagramMark, refresh = false, arrange = false) {
  const key = (arrange ? 'fit:' : '') + signature(m)
  const loaded = cache.get(key)
  if (loaded && !refresh) {
    cache.delete(key)
    cache.set(key, loaded)
    return Promise.resolve(loaded)
  }
  const active = requests.get(key)
  if (active) return active
  const task = new Promise<Output>((resolve, reject) => {
    worker ??= build()
    const id = ++serial
    const send = (local: boolean) => worker?.postMessage({ id, mark: m, local, arrange } satisfies Request)
    const job: Job = {
      resolve,
      reject,
      timer: setTimeout(() => {
        // An offline link must not block the tab. Keep the original DSL intact.
        job.timer = setTimeout(() => reset('도면 계산이 너무 오래 걸립니다. 식이나 반복 횟수를 확인하세요.'), 6000)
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
  if (!result) throw new Error('수학 도면을 준비하고 있습니다.')
  return result.scene
}
