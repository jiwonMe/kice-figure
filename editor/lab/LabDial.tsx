import { t } from '../../src/i18n/index'
import { useId, useRef, useState } from 'react'
import { ContextMenu } from 'radix-ui'
import { RotateCcw } from 'lucide-react'
import { Slider } from '../components/ui/slider'
import { numericExpression } from '../../src/workspace/numeric-expression'

type Props = {
  field: string
  name: string
  unit: string
  min: number
  max: number
  step: number
  fineStep?: number
  value: number
  initial: number
  reference?: number
  note?: string
  description?: string
  digits?: number
  sliderLabel?: string
  bound: (n: number) => number
  change: (value: number, gesture?: string) => void
}
type Scrub = { id: number; start: number; x: number; moved: boolean; key: string }

export function LabDial({
  field,
  name,
  unit,
  min,
  max,
  step,
  fineStep = step / 10,
  value,
  initial,
  reference,
  note,
  description,
  digits,
  sliderLabel,
  bound,
  change,
}: Props) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const drag = useRef<Scrub | null>(null)
  const keyboard = useRef<{ start: number; key: string } | null>(null)
  const [draft, type] = useState<string>()
  const [moving, setMoving] = useState(false)
  const revert = useRef(false)
  const parsed = draft === undefined ? value : numericExpression(draft)
  const invalid = parsed === undefined || !Number.isFinite(parsed)
  const label = (n: number) => (unit ? n + ' ' + unit : String(n))
  const hint = [description, min + ' – ' + label(max), reference === undefined ? '' : t('기준 {0}', label(reference))]
    .filter(Boolean)
    .join(' · ')
  const position = (v: number) => Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100)) + '%'
  const modified = value !== initial
  function finish() {
    if (revert.current && keyboard.current) change(keyboard.current.start, keyboard.current.key)
    else if (!revert.current && draft !== undefined && !invalid && bound(parsed) !== value)
      change(bound(parsed), keyboard.current?.key)
    keyboard.current = null
    revert.current = false
    type(undefined)
  }
  function cancelDrag() {
    const g = drag.current
    if (!g) return
    drag.current = null
    setMoving(false)
    if (g.moved) change(g.start, g.key)
  }
  function stepBy(e: { shiftKey: boolean; altKey: boolean }) {
    return e.shiftKey ? step * 10 : e.altKey ? fineStep : step
  }
  return (
    <div
      className="lab-parameter lab-dial"
      data-field={field}
      data-property-name={name}
      data-property-kind="slider"
      data-property-value={label(value)}
      data-invalid={invalid || undefined}
      data-modified={modified || undefined}
      data-lab-dragging={moving || undefined}
    >
      <div className="lab-parameter-row">
        <ContextMenu.Root>
          <ContextMenu.Trigger asChild>
            <button
              className="lab-scrub"
              aria-label={t('{0} 수치 편집', name)}
              data-ui-hint={hint}
              aria-description={t('클릭해 입력 · 좌우로 드래그 · Shift 10배 · Alt 미세 조절 · 우클릭으로 값 복원')}
              onClick={(e) => {
                if (!e.detail) input.current?.focus()
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && drag.current) {
                  e.preventDefault()
                  e.stopPropagation()
                  cancelDrag()
                }
              }}
              onPointerDown={(e) => {
                if (e.button !== 0 || !e.isPrimary || e.ctrlKey) return
                e.preventDefault()
                e.currentTarget.focus({ preventScroll: true })
                e.currentTarget.setPointerCapture(e.pointerId)
                drag.current = {
                  id: e.pointerId,
                  x: e.clientX,
                  start: value,
                  moved: false,
                  key: 'drag:label:' + e.timeStamp,
                }
              }}
              onPointerMove={(e) => {
                const g = drag.current
                if (!g || e.pointerId !== g.id) return
                const dx = e.clientX - g.x
                if (!g.moved && Math.abs(dx) < 3) return
                if (!g.moved) setMoving(true)
                g.moved = true
                const distance = dx * step * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1)
                const next = bound(g.start + distance)
                if (next !== value) change(next, g.key)
              }}
              onPointerUp={(e) => {
                const g = drag.current
                if (!g || e.pointerId !== g.id) return
                drag.current = null
                setMoving(false)
                if (!g.moved) input.current?.focus({ preventScroll: true })
              }}
              onPointerCancel={cancelDrag}
              onLostPointerCapture={cancelDrag}
            >
              <span>{name}</span>
              {note && <small>{note}</small>}
            </button>
          </ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Content className="lab-dial-menu" collisionPadding={8}>
              <ContextMenu.Label>{name}</ContextMenu.Label>
              <ContextMenu.Item disabled={!modified} onSelect={() => change(initial)}>
                {t('초깃값 복원 ')}<span>{label(initial)}</span>
              </ContextMenu.Item>
              {reference !== undefined && (
                <ContextMenu.Item disabled={reference === value} onSelect={() => change(reference)}>
                  {t('기준값 적용 ')}<span>{label(reference)}</span>
                </ContextMenu.Item>
              )}
              <ContextMenu.Item disabled={value === min} onSelect={() => change(min)}>
                {t('최솟값 ')}<span>{label(min)}</span>
              </ContextMenu.Item>
              <ContextMenu.Item disabled={value === max} onSelect={() => change(max)}>
                {t('최댓값 ')}<span>{label(max)}</span>
              </ContextMenu.Item>
            </ContextMenu.Content>
          </ContextMenu.Portal>
        </ContextMenu.Root>
        {modified && (
          <button
            type="button"
            className="lab-restore"
            aria-label={t('{0} 초기화', name)}
            data-ui-hint={t('초깃값 {0} 복원', label(initial))}
            onClick={() => change(initial)}
          >
            <RotateCcw />
          </button>
        )}
        <label className="lab-number" data-ui-hint={hint}>
          <input
            ref={input}
            type="text"
            id={id}
            inputMode="decimal"
            data-number={field}
            role="spinbutton"
            aria-label={t('{0} 수치', name)}
            value={draft ?? (digits === undefined ? String(value) : value.toFixed(digits))}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value}
            aria-valuetext={label(value)}
            aria-invalid={invalid}
            onChange={(e) => type(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={finish}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              if (e.key === 'Escape' || e.key === 'Enter') {
                e.preventDefault()
                e.stopPropagation()
                revert.current = e.key === 'Escape'
                e.currentTarget.closest<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true })
              } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault()
                const next = bound((invalid ? value : parsed) + (e.key === 'ArrowUp' ? 1 : -1) * stepBy(e))
                keyboard.current ??= { start: value, key: 'drag:keys:' + e.timeStamp }
                type(String(next))
                if (next !== value) change(next, keyboard.current.key)
              }
            }}
          />
          {unit && <span>{unit}</span>}
        </label>
      </div>
      <div className="lab-dial-track">
        <Slider
          className="lab-range"
          aria-label={sliderLabel ?? name}
          aria-valuetext={label(value)}
          min={min}
          max={max}
          step={step}
          value={value}
          onPointerDownCapture={(e) => {
            if (e.button === 0 && e.isPrimary) setMoving(true)
          }}
          onPointerUpCapture={() => setMoving(false)}
          onPointerCancelCapture={() => setMoving(false)}
          onLostPointerCaptureCapture={() => setMoving(false)}
          onKeyDown={(e) => {
            if (e.ctrlKey || e.metaKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key))
              return
            e.preventDefault()
            const next = bound(value + (['ArrowDown', 'ArrowLeft'].includes(e.key) ? -1 : 1) * stepBy(e))
            if (next !== value) change(next, 'key:' + field)
          }}
          onValueChange={(n, key) => change(bound(n), key ? 'drag:' + key : 'key:' + field)}
        />
        {reference !== undefined && reference !== value && (
          <i style={{ left: position(reference) }} aria-hidden="true" />
        )}
      </div>
      {invalid && <small role="status">{t('숫자나 계산식을 입력하세요')}</small>}
    </div>
  )
}
