import { useEffect, type RefObject } from 'react'
import type { Vec } from '../../src/math/types'
import { toggleIds } from '../../src/math/manipulate'
import type { Motions } from '../../src/math/motion/inputs'

type Commands = {
  paper: RefObject<SVGSVGElement | null>
  motions: Motions
  selected: string[]
  direct?: boolean
  scale: number
  active: boolean
  picking: boolean
  busy: boolean
  cycle: (id: string, direction: number, multi?: boolean) => boolean
  accept?: () => void
  cancel?: () => void
  move: (ids: string[], delta: Vec) => void
  select: (ids: string[]) => void
  group: boolean
  edges: boolean
  fills: boolean
  open: () => void
  rename: (id: string) => void
}
export function usePointKeys({
  paper,
  motions,
  selected,
  direct,
  scale,
  active,
  picking,
  busy,
  cycle,
  accept,
  cancel,
  move,
  select,
  group,
  edges,
  fills,
  open,
  rename,
}: Commands) {
  useEffect(() => {
    if (!active) return
    function key(e: KeyboardEvent) {
      const target = e.target
      if (
        !paper.current ||
        e.defaultPrevented ||
        e.isComposing ||
        !(target instanceof Element) ||
        target.closest(
          'input,textarea,select,[role=combobox],[contenteditable=true],[role=slider],[role=menu],[role=separator],.ms-side,.mc-position-panel',
        )
      )
        return
      if (!paper.current.getClientRects().length || paper.current.closest('[inert],[aria-hidden=true]')) return
      if (direct && document.querySelector('[role=dialog]:not([data-state=closed])')) return
      if (document.querySelector('[role=menu]:not([data-state=closed])')) return
      const take = () => {
        e.preventDefault()
        e.stopPropagation()
      }
      const handle = paper.current.contains(target) ? target.closest('[data-part=point],[data-part=seed]') : null
      const focus = handle?.getAttribute('data-mid')
      if (picking && e.key === ' ' && focus) {
        take()
        if (!busy) select(toggleIds(selected, focus, true))
        return
      }
      if (cancel) {
        if (e.key === 'Enter' && accept && !target.closest('button')) {
          take()
          if (!busy) accept()
        } else if (e.key === 'Escape') {
          take()
          cancel()
        }
        return
      }
      if (focus && (e.key === 'Enter' || e.key === ' ')) {
        take()
        if (!busy) select(e.shiftKey ? [...new Set([...selected, focus])] : [focus])
        return
      }
      const ids = focus && !selected.includes(focus) ? [focus] : selected
      if (edges && ids === selected && e.key === 'F10' && e.shiftKey) {
        take()
        if (!busy) open()
        return
      }
      const shade = ids === selected ? fills : handle?.getAttribute('data-part') === 'seed'
      if (!ids.length || (!shade && ids.some((id) => !motions.has(id)))) return
      if (!shade && e.altKey && !busy && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        if (cycle(ids.at(-1)!, e.key === 'ArrowUp' ? -1 : 1, e.shiftKey || e.ctrlKey || e.metaKey)) take()
        return
      }
      if (!shade && e.key === 'F2' && ids.length === 1) {
        take()
        if (!busy) rename(ids[0])
        return
      }
      if (e.key === 'F10' && e.shiftKey && (ids.length === 1 || group || shade)) {
        take()
        select(ids)
        open()
        return
      }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key) || e.altKey) return
      take()
      if (busy) return
      const mod = e.ctrlKey || e.metaKey
      const step = direct ? (e.shiftKey ? 10 : mod ? 0.1 : 1) : scale * (e.shiftKey ? 0.5 : mod ? 0.01 : 0.1)
      const x = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0
      const y = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0
      if (ids !== selected) select(ids)
      move(ids, { x, y })
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })
}
