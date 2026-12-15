import { useEffect, type KeyboardEvent } from 'react'
import type { Ink } from './useInk'
import { toolKey } from './InkTools'
import type { Art } from './useArtSource'
export function useArtKeys(s: Ink, a: Art, save: () => void, blocked: boolean) {
  useEffect(() => {
    const release = () => s.hold(false)
    const up = (e: globalThis.KeyboardEvent) => {
      if (e.key === ' ') release()
    }
    window.addEventListener('keyup', up)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', release)
    }
  }, [s.hold])
  return (e: KeyboardEvent) => {
    if (
      e.defaultPrevented ||
      blocked ||
      e.nativeEvent.isComposing ||
      a.progress ||
      a.candidate ||
      (e.target as Element).closest('input,textarea,select,[role=combobox],[role=menu],a,[contenteditable=true]')
    )
      return
    const k = e.key.toLowerCase(),
      mod = e.ctrlKey || e.metaKey
    const m = s.m,
      tool = toolKey(k)
    if (s.side === 'settings') return
    if (mod && k === 'z') s.step(!e.shiftKey)
    else if (mod && k === 'y') s.step(false)
    else if (!m) return
    else if (mod && k === 'enter') save()
    else if (mod && k === 'a') {
      s.activate('select')
      s.select(m.notes.flatMap((n, i) => (n.locked || n.hidden ? [] : [i])))
    } else if (mod && k === 'd') s.duplicate()
    else if (mod) return
    else if (k === ' ' && !(e.target as Element).matches('button:focus-visible')) s.hold(true)
    else if (k === '0') s.reset()
    else if (k === '=' || k === '+') s.magnify(Math.min(16, s.zoom * 1.2))
    else if (k === '-') s.magnify(Math.max(0.16, s.zoom / 1.2))
    else if (k === 'w') s.mode(s.view === 'print' ? 'edit' : 'print')
    else if (tool) s.activate(tool)
    else if (s.view !== 'edit') return
    else if (k === 'delete' || k === 'backspace') s.remove()
    else if (
      k === 'enter' &&
      s.current &&
      'text' in s.current &&
      s.free.length === 1 &&
      !(e.target as Element).matches('button:focus-visible')
    )
      s.edit(s.free[0])
    else if (k.startsWith('arrow')) {
      const d = e.shiftKey ? 10 : e.altKey ? 0.1 : 1
      s.nudge(
        k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0,
        k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0,
      )
    } else return
    e.preventDefault()
  }
}
