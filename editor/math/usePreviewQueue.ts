import { useEffect, useRef } from 'react'
import type { Output } from './math-runtime'

type Job = { start: () => Promise<Output>; finish: (next: Output) => void; fail: (err: unknown) => void }

/** While an author scrubs a value, keep one render in flight and one latest
 * request. Never clear the last valid frame between pointer moves. A stale
 * frame can show progress but may not enable Apply or submit with Enter. */
export function usePreviewQueue<T extends object>(
  goal: T | undefined,
  preview: (next?: Output) => void,
  job: (goal: T) => Job,
  delay = 0,
) {
  const queue = useRef<{ current?: Job; last?: Job; pending?: Job }>({}).current
  useEffect(() => {
    const clear = () => {
      queue.last = queue.pending = queue.current = undefined
      preview()
    }
    if (!goal) {
      clear()
      return
    }
    const request = job(goal)
    queue.last = request
    function run() {
      const active = queue.pending
      if (!active || queue.current) return
      queue.current = active
      queue.pending = undefined
      active
        .start()
        .then((next) => {
          if (queue.current !== active) return
          if (queue.last === active) active.finish(next)
          else if (!delay && queue.pending) preview(next)
        })
        .catch((err) => {
          if (queue.last !== active) return
          preview()
          active.fail(err)
        })
        .finally(() => {
          if (queue.current === active) {
            queue.current = undefined
            run()
          }
        })
    }
    const enqueue = () => {
      queue.pending = request
      run()
    }
    const timer = delay ? setTimeout(enqueue, delay) : undefined
    if (!timer) enqueue()
    return () => {
      clearTimeout(timer)
      queue.last = queue.pending = undefined
    }
  }, [goal, preview, delay])
  useEffect(
    () => () => {
      queue.current = queue.pending = queue.last = undefined
      preview()
    },
    [preview],
  )
}
