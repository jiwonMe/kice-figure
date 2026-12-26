import { t } from '../../src/i18n/index'
import { Slider } from '@/components/ui/slider'
import { sliderValue } from '../../src/math/parameters'
import './parameters.css'
import { useRef } from 'react'
import { MoveHorizontal } from 'lucide-react'
import { numericExpression } from '../../src/workspace/numeric-expression'
import { offsetControl, type ControlValue } from '../../src/math/motion/control-values'

type Modifiers = { shiftKey: boolean; altKey: boolean }
type Props = {
  field: ControlValue
  raw?: string
  change: (v?: string) => void
}

const formatted = (n: number) => String(+n.toPrecision(11))

export function ControlField({ field, raw, change }: Props) {
  const { input, name, value, unit } = field
  const range =
    input.step && input.lo != null && input.hi != null
      ? { lo: input.lo, hi: input.hi, step: input.step }
      : undefined
  const ref = useRef<HTMLInputElement>(null)
  const drag = useRef<{ x: number; pointer: number; start: number; text?: string } | undefined>(undefined)
  function current() {
    return (raw != null ? numericExpression(raw) : undefined) ?? value
  }
  function nudge(start: number, count: number, e: Modifiers) {
    change(formatted(offsetControl(field, start, count, e)))
  }
  return (
    <>
      <label className="mc-parameter-input" data-ui-hint={t('{0} · 좌우로 끌기 · Shift 10배 · Alt 정밀 조절', name)}>
        <span
          className="mc-parameter-grip"
          onPointerDown={(e) => {
            if (e.button !== 0 || !e.isPrimary) return
            e.preventDefault()
            drag.current = { x: e.clientX, pointer: e.pointerId, start: current(), text: raw }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            const g = drag.current
            if (!g || g.pointer !== e.pointerId) return
            const dx = Math.trunc((e.clientX - g.x) / 2)
            if (!dx) change(g.text)
            else nudge(g.start, dx, e)
          }}
          onPointerCancel={() => {
            if (drag.current) change(drag.current.text)
            drag.current = undefined
          }}
          onLostPointerCapture={() => {
            drag.current = undefined
          }}
          onPointerUp={(e) => {
            const g = drag.current
            if (g && Math.abs(e.clientX - g.x) < 2) ref.current?.select()
            drag.current = undefined
          }}
        >
          <MoveHorizontal aria-hidden />
          <span>{name}</span>
        </span>
        <input
          aria-label={name}
          type="text"
          ref={ref}
          maxLength={128}
          autoComplete="off"
          spellCheck={false}
          value={raw ?? formatted(value)}
          placeholder={formatted(value)}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => change(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
            e.preventDefault()
            nudge(current(), e.key === 'ArrowUp' ? 1 : -1, e)
          }}
        />
        {unit && <span>{unit}</span>}
      </label>
      {range && (
        <div className="mc-param-track">
          <Slider
            aria-label={t('{0} 조절', name)}
            min={range.lo}
            max={range.hi}
            step="any"
            value={Math.min(range.hi, Math.max(range.lo, current()))}
            onValueChange={(v) => change(String(sliderValue(v, range)))}
            onKeyDown={(e) => {
              if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
              e.preventDefault()
              nudge(current(), e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1, e)
            }}
          />
          <div>
            <span>{range.lo}</span>
            <span>{t('{0}씩', range.step)}</span>
            <span>{range.hi}</span>
          </div>
        </div>
      )}
    </>
  )
}
