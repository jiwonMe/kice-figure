import type { CommitChanges } from '../canvas/useDropPreview'
import { useLayoutEffect, useRef, useState } from 'react'
import { apply, node, type Change, type Document, type Update } from '../model'

export type MapDraft = { source: Document; doc: Document; id: string; moveOnly: boolean }

// Pointer samples from both DialKit and the stage are absolute, not deltas.
// Keep only the last sample per display frame. Never put a preview in history.
export function useMapEdit(source: Document | undefined, id: string, commit: CommitChanges, active = true) {
  const [draft, show] = useState<MapDraft>()
  const pointer = useRef<number | null>(null)
  const pending = useRef<{ source: Document; id: string; changes: Change[]; key: string } | undefined>(undefined)
  const frame = useRef(0)
  const latest = useRef(commit)
  useLayoutEffect(() => {
    latest.current = commit
  }, [commit])

  useLayoutEffect(() => {
    if (!active) return
    let revision = 0
    function cancel() {
      revision++
      cancelAnimationFrame(frame.current)
      frame.current = 0
      pending.current = undefined
      show(undefined)
    }
    function down(e: PointerEvent) {
      if (e.isPrimary) {
        revision++
        pointer.current = e.pointerId
      }
    }
    function finish(e: PointerEvent) {
      if (pointer.current !== e.pointerId) return
      pointer.current = null
      const sample = pending.current
      if (!sample) return
      if (e.type !== 'pointerup') return cancel()
      cancelAnimationFrame(frame.current)
      frame.current = 0
      const current = revision
      pending.current = undefined
      // The source check hides this draft alongside the committed SVG. Clearing
      // it on pointerup would briefly reveal the previous map at its old position.
      const result = latest.current(sample.changes, sample.key)
      if (!result) return cancel()
      void result.then((accepted) => {
        if (!accepted && current === revision) cancel()
      })
    }
    function blur() {
      pointer.current = null
      cancel()
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      window.removeEventListener('blur', blur)
      cancel()
    }
  }, [source, id, active])

  // The stage can cancel an edit while the primary button is still down.
  // Discard its pending sample before the window's pointerup can commit it.
  function discardMapDrag(key: string) {
    if (pending.current?.key !== key) return
    cancelAnimationFrame(frame.current)
    frame.current = 0
    pending.current = undefined
    show(undefined)
  }

  const update: Update = (changes, key) => {
    if (!source) return
    if (!changes.length) {
      // Returning exactly to the origin should also clear the last sample.
      if (key?.startsWith('drag')) discardMapDrag(key)
      return
    }
    const mark = node(source, id)
    if (!key || pointer.current === null || (mark.type !== 'worldMap' && mark.type !== 'koreaMap')) {
      commit(changes, key)
      return
    }
    pending.current = { source, id, changes, key }
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      const sample = pending.current
      if (!sample) return
      const { source, id, changes } = sample
      const doc = apply(source, changes)
      const m = node(doc, id)
      // Sliders can transiently reach zero. Leave invalid edits to the
      // normal schema validator at commit, never project invalid geometry.
      if (m.width <= 0 || m.height <= 0 || m.scale <= 0 || m.stretchY <= 0) return
      const moveOnly = changes.every(
        ([path]) => path.length === 2 * id.split('.').length + 1 && ['x', 'y'].includes(String(path.at(-1))),
      )
      show({ source, id, doc, moveOnly })
    })
  }
  return { update, discardMapDrag, draft: draft?.source === source && draft?.id === id ? draft : undefined }
}
