import { t } from '../../../src/i18n/index'
import { useRef, type ComponentPropsWithoutRef, type PointerEvent } from 'react'
import './slider.css'

type SliderProps = Omit<ComponentPropsWithoutRef<'span'>, 'onChange'> & {
  value: number
  min: number
  max: number
  step?: number | 'any'
  disabled?: boolean
  onValueChange: (value: number, gesture?: string) => void
  onGestureEnd?: (commit: boolean) => void
}
type Gesture = { id: number; key: string; initial: number; last: number; left: number; width: number }

// The entire track is the keyboard focus target, even where a parent clips the thumb.
export function Slider({
  min,
  max,
  step = 1,
  value,
  onValueChange,
  onGestureEnd,
  className = '',
  title,
  disabled,
  onKeyDown,
  onPointerUp,
  ...props
}: SliderProps) {
  const drag = useRef<Gesture | null>(null)
  const locked = disabled || !(max > min)
  const clamp = (v: number) => Math.min(max, Math.max(min, v))
  const fraction = max > min ? (clamp(value) - min) / (max - min) : 0
  function move(e: PointerEvent<HTMLSpanElement>) {
    const g = drag.current
    if (!g || g.id !== e.pointerId || locked) return
    const x = (e.clientX - g.left) / g.width
    const d = (max - min) * x
    const v =
      x <= 0
        ? min
        : x >= 1
          ? max
          : step === 'any'
            ? min + d
            : clamp(+(min + Math.round(d / step) * step).toPrecision(13))
    if (v === g.last) return
    g.last = v
    onValueChange(v, g.key)
  }
  function cancel() {
    const g = drag.current
    drag.current = null
    if (!g) return
    if (onGestureEnd) onGestureEnd(false)
    else if (g.initial !== g.last) onValueChange(g.initial, g.key)
  }
  return (
    <span
      {...props}
      data-ui-hint={title ?? props['aria-label']?.replace(/ (?:슬라이더|slider)$/i, '')}
      aria-description={props['aria-description'] ?? t('방향키로 조절 · Shift 10배 · Home 최솟값 · End 최댓값')}
      className={('ui-slider ' + className).trim()}
      role="slider"
      tabIndex={locked ? -1 : 0}
      aria-disabled={locked || undefined}
      aria-valuenow={clamp(value)}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerDown={(e) => {
        if (locked || e.button !== 0 || !e.isPrimary || drag.current) return
        e.preventDefault()
        e.currentTarget.focus({ preventScroll: true })
        e.currentTarget.setPointerCapture(e.pointerId)
        const { left, width } = e.currentTarget.firstElementChild!.getBoundingClientRect()
        drag.current = {
          id: e.pointerId,
          initial: value,
          last: value,
          left,
          width: width || 1,
          key: 'slide:' + performance.now(),
        }
        move(e)
      }}
      onPointerMove={move}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onPointerUp={(e) => {
        if (e.pointerId !== drag.current?.id) return
        move(e)
        drag.current = null
        onGestureEnd?.(true)
        onPointerUp?.(e)
      }}
      onKeyDown={(e) => {
        if (locked) return
        if (e.key === 'Escape' && drag.current) {
          e.preventDefault()
          e.stopPropagation()
          cancel()
          return
        }
        onKeyDown?.(e)
        if (e.defaultPrevented || e.ctrlKey || e.metaKey) return
        const unit = step === 'any' ? (max - min) / 100 : step
        const inc = (e.shiftKey ? 10 : 1) * unit
        let next: number
        switch (e.key) {
          case 'Home':
            next = min
            break
          case 'End':
            next = max
            break
          case 'ArrowUp':
          case 'ArrowRight':
            next = value + inc
            break
          case 'ArrowLeft':
          case 'ArrowDown':
            next = value - inc
            break
          case 'PageUp':
            next = value + unit * 10
            break
          case 'PageDown':
            next = value - unit * 10
            break
          default:
            return
        }
        e.preventDefault()
        e.stopPropagation()
        const v = clamp(+next.toPrecision(13))
        if (v !== value) onValueChange(v)
      }}
    >
      <span data-track="">
        <span data-fill="" style={{ width: fraction * 100 + '%' }} />
        <span data-thumb="" style={{ left: fraction * 100 + '%' }} />
      </span>
    </span>
  )
}
