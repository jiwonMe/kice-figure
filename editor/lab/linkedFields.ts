import { useRef, type HTMLAttributes } from 'react'

type Source = 'pointer' | 'focus'
type Peer = { field: string; side: 'controls' | 'apparatus' }
function source(root: Element, target: EventTarget | null): Peer | undefined {
  if (!(target instanceof Element) || !root.contains(target)) return
  const node = target.closest<HTMLElement>('[data-field], [data-hit]')
  if (node?.dataset.field) return { field: node.dataset.field, side: 'controls' }
  if (node?.dataset.hit) return { field: node.dataset.hit, side: 'apparatus' }
}

/** Pointing at a control reveals its partner in the diagram, and vice versa.
 * Only the two surfaces receive this transient styling. It never schedules
 * an experiment run or becomes part of printed SVG. */
export function useLabLinks(): HTMLAttributes<HTMLDivElement> {
  const active = useRef<Partial<Record<Source, Peer>>>({})
  const last = useRef<Peer | undefined>(undefined)
  function show(root: HTMLElement, from: Source, target: EventTarget | null) {
    active.current[from] = source(root, target)
    const next = active.current.pointer ?? active.current.focus
    if (next?.field === last.current?.field && next?.side === last.current?.side) return
    last.current = next
    root.querySelectorAll('[data-lab-linked]').forEach((node) => node.removeAttribute('data-lab-linked'))
    if (!next) return
    const attr = next.side === 'controls' ? 'data-hit' : 'data-field'
    root
      .querySelectorAll('[' + attr + '="' + CSS.escape(next.field) + '"]')
      .forEach((node) => node.setAttribute('data-lab-linked', ''))
  }
  return {
    onPointerOverCapture: (e) => show(e.currentTarget, 'pointer', e.target),
    onPointerOutCapture: (e) => show(e.currentTarget, 'pointer', e.relatedTarget),
    onFocusCapture: (e) => show(e.currentTarget, 'focus', e.target),
    onBlurCapture: (e) => show(e.currentTarget, 'focus', e.relatedTarget),
  }
}
