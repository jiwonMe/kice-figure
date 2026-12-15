import { useEffect, useState } from 'react'
import { GripHint } from '../../canvas/GripHint'

// One listener for the editor, including popovers mounted outside the sidebars.
// Only controls opting in participate. Keep keyboard descriptions on the
// controls themselves, independent of whether a visual hint is showing.
export function ControlHints() {
  const [anchor, show] = useState<HTMLElement>()
  useEffect(() => {
    const ac = new AbortController()
    const options = { capture: true, signal: ac.signal }
    let current: HTMLElement | undefined
    let timer: number | undefined
    const removed = new ResizeObserver(() => {
      if (current && !current.getClientRects().length) clear()
    })
    function clear() {
      if (!current) return
      current = undefined
      window.clearTimeout(timer)
      removed.disconnect()
      show(undefined)
    }
    function enter(e: PointerEvent | FocusEvent) {
      const pointer = e instanceof PointerEvent
      if (pointer && (e.pointerType !== 'mouse' || e.buttons !== 0)) return
      const target = e.target
      if (!(target instanceof Element)) return clear()
      if (!pointer && (!target.matches(':focus-visible') || target.matches('input,textarea,[contenteditable]')))
        return clear()
      const el = target.closest<HTMLElement>('[data-ui-hint]')
      if (!el || el.matches('[aria-expanded="true"][aria-haspopup], [data-state="open"]')) return clear()
      if (current === el) return
      clear()
      if (el.dataset.hintOverflow !== undefined) {
        const label = el.querySelector('[data-select-label], span') ?? el
        if (label.scrollWidth <= label.clientWidth) return
      }
      current = el
      timer = window.setTimeout(
        () => {
          if (current !== el || !el.getClientRects().length) return clear()
          removed.observe(el)
          show(el)
        },
        pointer ? 460 : 300,
      )
    }
    function leave(e: PointerEvent | FocusEvent) {
      if (!current || !(e.target instanceof Node) || !current.contains(e.target)) return
      if (e.relatedTarget instanceof Node && current.contains(e.relatedTarget)) return
      clear()
    }
    document.addEventListener('pointerover', enter, options)
    document.addEventListener('pointerout', leave, options)
    document.addEventListener('focusin', enter, options)
    document.addEventListener('focusout', leave, options)
    for (const event of ['keydown', 'pointerdown', 'dragstart', 'pointercancel', 'scroll', 'contextmenu'])
      document.addEventListener(event, clear, options)
    window.addEventListener('blur', clear, options)
    window.addEventListener('resize', clear, options)
    return () => {
      ac.abort()
      removed.disconnect()
      window.clearTimeout(timer)
    }
  }, [])
  if (!anchor?.isConnected) return null
  const parts = [anchor.dataset.uiHint, anchor.getAttribute('aria-description')].filter(Boolean)
  if (!parts.length) parts.push(anchor.getAttribute('aria-label'))
  const [name, ...details] = parts.join(' · ').split(/\n+|\s+·\s+/)
  if (!name) return null
  const r = anchor.getBoundingClientRect()
  return <GripHint name={name} details={details.join(' · ')} x={r.left + r.width / 2} y={r.top} anchor={anchor} />
}
