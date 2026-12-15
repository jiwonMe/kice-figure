import { type PointerEvent as Pointer, useState, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import './grip-hint.css'

type Context = {
  x: number
  y: number
  name: string
  details?: string
  value?: string
  avoid?: Element | null
  anchor?: HTMLElement
}
const targets = '[data-mid], [data-resize-selection], [data-page-edge], [data-gap], .size-button, .mc-point-value'
const normalize = (s: string) => s.replace(/\s+/g, ' ').trim()

// Keep shortcuts distinct from the operation. aria-description always retains
// the full instruction, including when there isn't room for a long tooltip.
export function GripHint({ x, y, name, details, value, avoid, anchor }: Context) {
  const tip = useRef<HTMLDivElement>(null)
  const title = normalize(name)
  const lines = normalize(details ?? '')
    .split(/\s+·\s+/)
    .filter((s) => s && s !== title && s !== value)
  useLayoutEffect(() => {
    const el = tip.current!
    const rect = el.getBoundingClientRect()
    // Client coordinates also work in deeply zoomed boards, in the math
    // dialog, and at the rim of a small selection outside the artboard.
    const left = Math.min(window.innerWidth - rect.width - 8, x - rect.width / 2)
    const gap = anchor ? 7 : 17
    const top = y - rect.height - gap
    const below = anchor ? anchor.getBoundingClientRect().bottom + gap : y + 25
    const obstacle = avoid?.getBoundingClientRect()
    const conflict =
      obstacle &&
      left + rect.width > obstacle.left &&
      left < obstacle.right &&
      top < obstacle.bottom &&
      top + rect.height > obstacle.top
    el.style.left = Math.max(8, Math.round(left)) + 'px'
    el.style.top =
      Math.max(8, Math.round(top > 8 && !conflict ? top : Math.min(window.innerHeight - rect.height - 8, below))) +
      'px'
  }, [x, y, title, details, value, avoid, anchor])
  return createPortal(
    <div ref={tip} className="grip-hint" data-control-hint={anchor ? '' : undefined} role="tooltip">
      <div className="grip-name">
        <span>{title}</span>
        {!!value && !title.includes(value) && <strong>{value}</strong>}
      </div>
      {lines.length > 0 && (
        <div className="grip-help">
          {lines.map((s, i) => {
            const keys =
              s.match(/^(?:(?:⌘|⌥|⇧|(?:Ctrl|Alt|Shift)[+ ])*[A-Z0-9]|[↓↑↵/])$/) ??
              s.match(/^(?:Shift|Alt|Ctrl\/⌘|Ctrl|⌘|Tab|Esc|Enter|Home|End)(?:\+(?:Shift|Alt|Ctrl\/⌘|Ctrl|⌘))*\s*/)
            return (
              <span key={i}>
                {keys ? (
                  <>
                    <kbd>{keys[0].trim()}</kbd>
                    {s.slice(keys[0].length)}
                  </>
                ) : (
                  s
                )}
              </span>
            )
          })}
        </div>
      )}
    </div>,
    document.body,
  )
}

// Math, artboard and scale frames have a small set of native targets. Read
// their accessible names once on entry instead of rerendering on every move.
export function useGripHint() {
  const [help, set] = useState<Context>()
  function clear() {
    set(undefined)
  }
  function start(e: Pointer<Element>) {
    if (e.buttons || e.pointerType === 'touch') return
    const g = (e.target as Element).closest(targets)
    if (!g || !e.currentTarget.contains(g)) return
    if (e.relatedTarget instanceof Node && g.contains(e.relatedTarget)) return
    if (
      g.matches('[data-part="point"][aria-pressed="true"]') &&
      e.currentTarget.parentElement?.querySelector('.mc-motion-bar')
    )
      return
    const name = g.getAttribute('aria-label')
    if (name)
      set({
        x: e.clientX,
        y: e.clientY,
        name,
        avoid: g.closest('.mc-motion-bar') ?? e.currentTarget.parentElement?.querySelector('.mc-motion-bar'),
        details: g.getAttribute('aria-description') ?? '',
        value: g.getAttribute('data-value') ?? '',
      })
  }
  const events = {
    onPointerOver: start,
    onPointerOut(e: Pointer<Element>) {
      const g = (e.target as Element).closest(targets)
      if (g && (!(e.relatedTarget instanceof Node) || !g.contains(e.relatedTarget))) clear()
    },
    onPointerDownCapture: clear,
    onPointerCancelCapture: clear,
  }
  return { events, clear, hint: help && <GripHint {...help} /> }
}
