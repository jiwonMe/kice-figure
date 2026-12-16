import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { bound } from './course'
import { clock } from './links'

type Props = {
  label: string
  value: number
  max: number
  change: (value: number) => void
  marks?: number[]
}

// Both seek and sound use the same pointer / keyboard control. Seeking
// commits on release so dragging never requests a stream per pointer move.
export function Track({ label, value, max, change, marks }: Props) {
  const [draft, setDraft] = useState<number>()
  const [hover, show] = useState<number>()
  const display = draft ?? value
  const percent = (n: number) => (100 * n / max) + '%'
  function read(e: PointerEvent<HTMLDivElement>) {
    const { left, width } = e.currentTarget.getBoundingClientRect()
    return bound((e.clientX - left) / width * max, max)
  }
  function key(e: KeyboardEvent) {
    const step = 5
    let to: number
    switch (e.key) {
      case 'ArrowLeft': case 'ArrowDown': to = value - step; break
      case 'ArrowUp': case 'ArrowRight': to = value + step; break
      case 'Home': to = 0; break
      case 'End': to = max; break
      default: return
    }
    e.preventDefault()
    e.stopPropagation()
    change(bound(to, max))
  }
  return (
    <div className={marks ? 'track scrub' : 'track volume'} role="slider" tabIndex={0} aria-label={label}
      aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(display * 10) / 10}
      aria-valuetext={marks ? clock(display) + ' / ' + clock(max) : Math.round(display) + '%'}
      onKeyDown={key}
      onPointerDown={e => {
        if (e.button !== 0 || !e.isPrimary) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        setDraft(read(e))
      }}
      onPointerMove={e => {
        const n = read(e)
        if (marks) show(n)
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          setDraft(n)
          if (!marks) change(n)
        }
      }}
      onPointerUp={e => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        change(read(e)); setDraft(undefined); show(undefined)
      }}
      onPointerLeave={() => show(undefined)}
      onLostPointerCapture={() => setDraft(undefined)}>
      <div className="rail">
        <i style={{ width: percent(display) }} />
        {marks?.slice(1).map(t => <em key={t} style={{ left: percent(t) }} />)}
        <b style={{ left: percent(display) }} />
      </div>
      {marks && hover != null && <span className="hover-time" style={{ left: 'clamp(25px,' + percent(hover) + ',100% - 25px)' }}>{clock(hover)}</span>}
    </div>
  )
}
