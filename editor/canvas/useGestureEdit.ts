import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { at, node, type Document, type Update } from '../model'
import type { CommitChanges } from './useDropPreview'
import { renderSample, type Draft, type Sample } from './layer-preview'

// Only the stage and inspector subscribe. Publishing a preview must not
// rebuild the layer list, undo stack, file tabs, or autosave snapshot.
function previews() {
  let draft: Draft | undefined
  const listeners = new Set<() => void>()
  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    read: () => draft,
    show(next?: Draft) {
      if (draft === next) return
      draft = next
      for (const listener of listeners) listener()
    },
  }
}
export type Previews = ReturnType<typeof previews>
export function usePreview(store: Previews, doc: Document, id?: string) {
  const draft = useSyncExternalStore(store.subscribe, store.read)
  return draft?.source === doc && (id === undefined || draft.id === id) ? draft : undefined
}

export function useGestureEdit(source: Document, id: string, commit: CommitChanges, active: boolean) {
  const [store] = useState(previews)
  const pointer = useRef<number | null>(null)
  const control = useRef(false)
  const cancelled = useRef<string | undefined>(undefined)
  const pending = useRef<Sample | undefined>(undefined)
  const frame = useRef(0)
  const revision = useRef(0)
  const running = useRef(false)
  const latest = useRef(commit)
  useLayoutEffect(() => {
    latest.current = commit
  }, [commit])

  function clear() {
    revision.current++
    cancelAnimationFrame(frame.current)
    frame.current = 0
    pending.current = undefined
    store.show()
  }
  function schedule() {
    if (frame.current || running.current) return
    frame.current = requestAnimationFrame(async () => {
      frame.current = 0
      const sample = pending.current
      if (!sample) return
      const version = revision.current
      running.current = true
      try {
        const draft = await renderSample(sample)
        if (version === revision.current) store.show(draft)
      } catch {
        // Keep the last valid geometry. The final write reports validation
        // failures through the same path as a keyboard edit.
      } finally {
        running.current = false
        if (pending.current && pending.current !== sample) schedule()
      }
    })
  }

  useLayoutEffect(() => {
    if (!active) {
      // A release in a different document will not reach this listener.
      pointer.current = null
      cancelled.current = undefined
      control.current = false
      return
    }
    let fallback = 0
    let released: PointerEvent | undefined
    function down(e: PointerEvent) {
      if (!e.isPrimary) return
      if (released) finish(released)
      window.clearTimeout(fallback)
      clear()
      cancelled.current = undefined
      pointer.current = e.pointerId
      control.current = e.target instanceof Element &&
        !!e.target.closest('.num-handle, .coordinate-surface, .paint-pad, .dialkit-angle-knob, [role="slider"]')
    }
    function cancel() {
      // Some controls send the starting value on cancel. The original
      // document is still current, so that callback must not create history.
      if (pending.current) cancelled.current = pending.current.key
      pointer.current = null
      released = undefined
      window.clearTimeout(fallback)
      clear()
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && control.current && pending.current) cancel()
      else if (e.key !== 'Escape') cancelled.current = undefined
    }
    function release(e: PointerEvent) {
      // The bubble handler runs after controls submit the final position.
      // A popover can stop propagation, in which case finish after dispatch.
      if (pointer.current === e.pointerId) {
        released = e
        fallback = window.setTimeout(() => finish(e), 0)
      }
    }
    function finish(e: PointerEvent) {
      if (pointer.current !== e.pointerId) return
      window.clearTimeout(fallback)
      released = undefined
      if (e.type === 'pointercancel') return cancel()
      pointer.current = null
      const sample = pending.current
      if (!sample) return
      if (sample.changes.every(([path, value]) => Object.is(at(source, path), value))) {
        clear()
        return
      }
      cancelAnimationFrame(frame.current)
      frame.current = 0
      const version = ++revision.current
      pending.current = undefined
      // Keep the last preview until React installs the committed SVG.
      const result = latest.current(sample.changes, sample.key)
      if (!result) return clear()
      const failed = () => { if (version === revision.current) clear() }
      void result.then((ok) => { if (!ok) failed() }, failed)
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', release, true)
    window.addEventListener('pointerup', finish)
    window.addEventListener('keydown', escape, true)
    window.addEventListener('pointercancel', finish, true)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.clearTimeout(fallback)
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('keydown', escape, true)
      window.removeEventListener('pointercancel', finish, true)
      window.removeEventListener('blur', cancel)
      clear()
    }
  }, [source, id, active])

  function discard(key: string) {
    if (pending.current?.key === key) clear()
  }
  const update: Update = (changes, key) => {
    if (key && key === cancelled.current) return
    if (!changes.length) {
      if (key) discard(key)
      return
    }
    const mark = node(source, id)
    if (!key || pointer.current === null ||
        (!control.current && !key.startsWith('drag') && !key.startsWith('slide:') && mark?.type !== 'worldMap' && mark?.type !== 'koreaMap')) {
      commit(changes, key)
      return
    }
    pending.current = { source, id, changes, key }
    schedule()
  }
  return { update, store, discard }
}
