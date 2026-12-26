import { t } from '../../../src/i18n/index'
import { useRef, useState } from 'react'
import { numericExpression } from '../../../src/workspace/numeric-expression'
import './number-input.css'

type Base = {
  name: string
  min?: number
  max?: number
  step?: number
  integer?: boolean
  disabled?: boolean
  placeholder?: string
  mixed?: boolean
  hint?: string
}
type Props = Base &
  (
    | { value: number; commit: (value: number) => void; preview?: never; optional?: never }
    | { value: number | string; preview: (value: string) => void; optional?: boolean; commit?: never }
  )

// A dialog can preview drafts immediately. Inspector edits commit only valid values.
export function NumberInput({
  name,
  value,
  commit,
  preview,
  min,
  max,
  step = 1,
  integer,
  disabled,
  optional,
  placeholder,
  mixed = false,
  hint,
}: Props) {
  const [draft, edit] = useState<string>()
  const start = useRef(String(value))
  const revert = useRef(false)
  const text = draft ?? String(value)
  const n = numericExpression(text)
  const empty = (!text.trim() && optional) || (mixed && draft === undefined)
  const invalid =
    !empty &&
    (n === undefined ||
      (integer && !Number.isInteger(n)) ||
      (min !== undefined && n < min) ||
      (max !== undefined && n > max))
  function send(v: number) {
    if (!mixed && String(v) === String(value)) return
    if (commit) commit(v)
    else preview(String(v))
  }
  function finish() {
    if (revert.current) {
      if (draft !== undefined && preview) preview(start.current)
    } else if (draft !== undefined && !invalid && n !== undefined) send(n)
    edit(undefined)
    revert.current = false
  }
  return (
    <input
      className="number-entry"
      role="spinbutton"
      aria-label={name}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={empty ? undefined : n}
      aria-valuetext={empty ? (mixed ? t('혼합') : placeholder) : undefined}
      aria-invalid={invalid || undefined}
      inputMode={integer ? 'numeric' : 'decimal'}
      data-ui-hint={name}
      aria-description={
        hint ?? (integer ? t('정수 또는 계산식 · Shift 10배') : t('수치 또는 계산식 · Shift 10배 · Alt 미세 조정'))
      }
      autoComplete="off"
      spellCheck={false}
      maxLength={128}
      value={mixed && draft === undefined ? '' : text}
      disabled={disabled}
      placeholder={mixed ? t('혼합') : placeholder}
      onFocus={(e) => {
        start.current = String(value)
        revert.current = false
        e.currentTarget.select()
      }}
      onChange={(e) => {
        const next = e.currentTarget.value
        edit(next)
        const parsed = numericExpression(next)
        preview?.(parsed === undefined ? next : String(parsed))
      }}
      onBlur={finish}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault()
          e.stopPropagation()
          if (invalid && e.key === 'Enter') return
          revert.current = e.key === 'Escape'
          e.currentTarget.blur()
          return
        }
        if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
        e.preventDefault()
        e.stopPropagation()
        const jump = step * (e.shiftKey ? 10 : e.altKey && !integer ? 0.1 : 1)
        const next = (n ?? numericExpression(start.current) ?? 0) + (e.key === 'ArrowDown' ? -jump : jump)
        const bounded = Math.max(
          min ?? -Infinity,
          Math.min(max ?? Infinity, integer ? Math.round(next) : +next.toPrecision(12)),
        )
        if (!Number.isFinite(bounded)) return
        edit(String(bounded))
        send(bounded)
      }}
    />
  )
}
