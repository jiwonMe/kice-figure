import { useLayoutEffect, useRef, useState } from 'react'
import { apply, node, type Change, type Document, type Update } from '../model'

export type MapDraft = { source: Document; doc: Document; id: string; moveOnly: boolean }

// Pointer samples from both DialKit and the stage are absolute, not deltas.
// Keep only the last sample per display frame. Never put a preview in history.
export function useMapEdit(source: Document | undefined, id: string, commit: Update, active = true) {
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
    function cancel() {
      cancelAnimationFrame(frame.current)
      frame.current = 0
      pending.current = undefined
      show(undefined)
    }
    function down(e: PointerEvent) {
      if (e.isPrimary) pointer.current = e.pointerId
    }
    function finish(e: PointerEvent) {
      if (pointer.current !== e.pointerId) return
      pointer.current = null
      const sample = pending.current
      if (!sample) return
      cancel()
      if (e.type === 'pointerup') latest.current(sample.changes, sample.key)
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

  const update: Update = (changes, key) => {
    if (!source || !changes.length) return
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
  return { update, draft: draft?.source === source && draft?.id === id ? draft : undefined }
}
