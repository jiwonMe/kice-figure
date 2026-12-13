import { useCallback, useLayoutEffect, useRef } from 'react'
import type { Change, Document } from '../model'

export type CommitResult = Promise<boolean> | undefined
export type CommitChanges = (changes: Change[], mergeKey?: string) => CommitResult
export type Drop = (write: () => CommitResult, clear: () => void) => void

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
