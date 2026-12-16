import { useCallback, useLayoutEffect, useRef } from 'react'
import type { Change, Document } from '../model'

export type CommitResult = Promise<boolean> | undefined
export type CommitChanges = (changes: Change[], mergeKey?: string) => CommitResult
export type Drop = (write: () => CommitResult, clear: () => void) => void

// Layer transforms use absolute offsets from pointerdown. A fast pen can
// send many positions before the display refreshes. Only apply the latest
// one, and never let its callback run after release or cancellation.
type Transform<E> = (dx: number, dy: number, event: E) => void
export function frameGesture<E>(handlers: { move: Transform<E>; finish: Transform<E>; cancel(): void }) {
  let frame = 0
  let sample: Parameters<Transform<E>> | undefined
  function stop() {
    cancelAnimationFrame(frame)
    frame = 0
    sample = undefined
  }
  return {
    move(...args: Parameters<Transform<E>>) {
      sample = args
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        if (sample) handlers.move(...sample)
        sample = undefined
      })
    },
    finish(...args: Parameters<Transform<E>>) {
      stop()
      handlers.finish(...args)
    },
    cancel() {
      stop()
      handlers.cancel()
    },
  }
}

// The renderer can take several frames, especially with embedded images. A
// successful write queues a new document, but does not mean React has put its
// SVG on screen. Retire the preview in that very same layout pass.
export function useDropPreview(doc: Document) {
  const pending = useRef<(() => void) | undefined>(undefined)
  const release = useCallback(() => {
    const clear = pending.current
    pending.current = undefined
    clear?.()
  }, [])
  useLayoutEffect(() => release, [doc, release])
  const drop: Drop = (write, clear) => {
    pending.current = clear
    let result: CommitResult
    try {
      result = write()
    } finally {
      // No change (including a short tap) or synchronous failure.
      if (!result) release()
    }
    // Rejected or superseded writes may never replace the document.
    const discard = () => {
      if (pending.current === clear) release()
    }
    void result?.then((accepted) => {
      if (!accepted) discard()
    }, discard)
  }
  return { pending, drop }
}
