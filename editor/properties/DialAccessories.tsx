import { t } from '../../src/i18n/index'
import { Minus, Plus } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'

// Keep a real spinbutton next to each addon. The same expression parser,
// keyboard increments, precision and history keys serve every editor.
export type NumberMode = 'plain' | 'slider' | 'angle' | 'stepper'
type Bounds = [number, number, number]
export function numberMode(name: string, [lo, hi, step]: Bounds): NumberMode {
  if (
    /(?:각도|회전각|회전|회전량|방위각|기울기|방향|angle|rotation|rotate|azimuth|tilt|slope|direction)(?:\s*(?:\(°\)|°))?$/i.test(
      name,
    ) &&
    hi - lo >= 180 &&
    hi - lo <= 720
  )
    return 'angle'
  if (
    step === 1 &&
    lo >= 0 &&
    hi <= 1024 &&
    /(?:개수|횟수|가닥 수|조각 수|\s수|등분|단계|페이지|마디|권수|행|열|count|number|turns|rows?|columns?|steps?|pages?|parts|segments|divisions|sectors|volumes)$|^number of /i.test(
      name,
    )
  )
    return 'stepper'
  return lo >= 0 && hi > lo && hi <= 100 && (step < 1 || lo === 0) ? 'slider' : 'plain'
}
type Props = {
  name: string
  value: number
  bounds: Bounds
  change: (n: number, key?: string) => void
  onGestureEnd?: (commit: boolean) => void
}
type Orbit = { start: number; current: number; centerX: number; centerY: number; last: number; key: string }
const bearing = (x: number, y: number) => (Math.atan2(x, -y) * 180) / Math.PI
export function AngleDial({ name, value, bounds: [lo, hi, step], change, onGestureEnd }: Props) {
  const drag = useRef<Orbit | null>(null)
  const live = useRef(change)
  live.current = change
  const [preview, show] = useState<number>()
  const active = preview !== undefined
  function cancel() {
    const d = drag.current
    if (!d) return
    drag.current = null
    show(undefined)
    if (onGestureEnd) onGestureEnd(false)
    else if (d.last !== d.start) live.current(d.start, d.key)
  }
  useEffect(() => {
    if (!active) return
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        cancel()
      }
    }
    window.addEventListener('keydown', escape, true)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', escape, true)
      window.removeEventListener('blur', cancel)
    }
  }, [active])
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d) return
    const x = e.clientX - d.centerX,
      y = e.clientY - d.centerY
    if (Math.hypot(x, y) < 3) return
    const angle = bearing(x, y)
    const delta = ((((angle - d.current) % 360) + 540) % 360) - 180
    d.current += delta === -180 && angle > d.current ? 180 : delta
    const increment = e.shiftKey ? 15 : step
    let next = Number((Math.round(d.current / increment) * increment).toFixed(8))
    if (hi - lo >= 360) {
      if (next < lo) next += 360 * Math.ceil((lo - next) / 360)
      if (next > hi) next -= 360 * Math.ceil((next - hi) / 360)
    }
    next = Math.min(hi, Math.max(lo, next))
    if (next === d.last) return
    d.last = next
    show(next)
    live.current(next, d.key)
  }
  return (
    <div
      className="angle-surface"
      data-ui-hint={t('{0} · 원을 따라 드래그 · Shift 15°씩 · Esc 취소', name)}
      aria-hidden="true"
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return
        e.preventDefault()
        const rect = e.currentTarget.getBoundingClientRect()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = {
          start: value,
          current: value,
          centerX: rect.left + rect.width / 2,
          centerY: rect.top + rect.height / 2,
          last: value,
          key: 'drag-angle-' + performance.now(),
        }
        show(value)
        move(e)
      }}
      onPointerMove={move}
      onPointerUp={() => {
        if (drag.current) onGestureEnd?.(drag.current.last !== drag.current.start)
        drag.current = null
        show(undefined)
      }}
      onLostPointerCapture={cancel}
      onPointerCancel={cancel}
    >
      <i
        className="dialkit-angle-knob"
        data-dragging={active ? '' : undefined}
        style={{ transform: 'rotate(' + (preview ?? value) + 'deg)' }}
      />
    </div>
  )
}

export function StepButton({
  name,
  value,
  bounds: [lo, hi, step],
  change,
  direction,
}: { direction: 1 | -1 } & Props) {
  const up = direction === 1,
    Icon = up ? Plus : Minus
  const title = name + (up ? t(' 늘리기') : t(' 줄이기'))
  return (
    <button
      type="button"
      className="number-step"
      aria-label={title}
      data-ui-hint={t('{0} · Shift 10배', title)}
      disabled={up ? value >= hi : value <= lo}
      onClick={(e) =>
        change(Math.min(hi, Math.max(lo, Number((value + direction * step * (e.shiftKey ? 10 : 1)).toFixed(10)))))
      }
    >
      <Icon size={14} strokeWidth={1.7} />
    </button>
  )
}
