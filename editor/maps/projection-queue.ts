import { rememberWorldPaths } from '../../src/maps/world-map'
import { prepareSheet } from './vector-camera'
import type { Projection, Request } from './projection.worker'

type Job = Request & { current(): boolean; commit(): void }

// Keep at most one projection in flight and one newer destination. A new
// wheel sample, immediate save or closed studio invalidates the old reply.
export function projectionQueue() {
  let worker: Worker | undefined
  let busy: Job | undefined, next: Job | undefined
  let disabled = false
  let timeout = 0
  function dispose() {
    window.clearTimeout(timeout)
    worker?.terminate()
    worker = undefined
    busy = next = undefined
  }
  function fallback() {
    const last = next ?? busy
    dispose()
    disabled = true
    if (last?.current()) last.commit()
  }
  function receive({ data }: MessageEvent<Projection>) {
    window.clearTimeout(timeout)
    const job = busy
    busy = undefined
    if (job?.current()) {
      rememberWorldPaths(job.map, data.paths)
      if (data.sheet) prepareSheet(job.map, data.sheet)
      job.commit()
    }
    const pending = next
    next = undefined
    if (pending?.current()) run(pending)
  }
  function run(job: Job) {
    if (disabled) return job.commit()
    if (busy) {
      next = job
      return
    }
    busy = job
    try {
      if (!worker) {
        worker = new Worker(new URL('./projection.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = receive
        worker.onerror = worker.onmessageerror = fallback
      }
      worker.postMessage({ map: job.map, redraw: job.redraw } satisfies Request)
      timeout = window.setTimeout(fallback, 4000)
    } catch {
      fallback()
    }
  }
  return { run, dispose }
}
