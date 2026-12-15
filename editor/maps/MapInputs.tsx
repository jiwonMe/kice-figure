import { CheckBox } from '@/components/ui/check'
import { Numeric } from '../properties/PropertyControls'
import type { ReactNode } from 'react'

export const mapPalette = ['#ffffff', '#e6e6e6', '#c4c4c4', '#999999', '#666666', '#333333', '#111111']

export function Measure({
  value,
  name,
  onChange,
  min = 0.1,
  max = 120,
  step = 0.1,
  unit,
}: {
  value: number
  name: string
  onChange: (n: number, key?: string) => void
  min?: number
  max?: number
  step?: number
  unit?: string
}) {
  return (
    <label className="ms-measure">
      <span>{name}</span>
      <Numeric value={value} name={name} bounds={[min, max, step]} change={onChange} />
      {unit && <small>{unit}</small>}
    </label>
  )
}
export function Toggle({
  children,
  checked,
  change,
  disabled,
  tip,
}: {
  children: ReactNode
  checked: boolean
  change: (next: boolean) => void
  disabled?: boolean
  tip?: string
}) {
  return (
    <label className="ms-toggle" title={tip}>
      <CheckBox checked={checked} disabled={disabled} onCheckedChange={change} />
      <span>{children}</span>
    </label>
  )
}
export function Swatch({
  color,
  label,
  change,
}: {
  color: string
  label: string
  change: (color: string) => void
}) {
  const plain = color.match(/^#([\da-f])([\da-f])([\da-f])$/i)
  const hex = plain
    ? '#' +
      plain
        .slice(1)
        .map((v) => v + v)
        .join('')
    : /^#[\da-f]{6}$/i.test(color)
      ? color
      : '#808080'
  return (
    <label className="ms-color" style={{ backgroundColor: color }} title={label + ' · ' + color}>
      <input type="color" aria-label={label} value={hex} onChange={(e) => change(e.target.value)} />
    </label>
  )
}
export function LabelField({
  label,
  value,
  placeholder,
  multiline = false,
  change,
}: {
  label: string
  value: string
  placeholder?: string
  multiline?: boolean
  change: (value: string) => void
}) {
  if (multiline)
    return (
      <textarea
        aria-label={label}
        title="Shift+Enter로 줄바꿈 · Enter로 완료"
        className="ms-input ms-symbol-input"
        key={value}
        defaultValue={value}
        placeholder={placeholder}
        rows={Math.min(6, value.split('\n').length)}
        onInput={(e) => {
          e.currentTarget.rows = Math.min(6, e.currentTarget.value.split('\n').length)
        }}
        onBlur={(e) => {
          if (e.currentTarget.value !== value) change(e.currentTarget.value)
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') e.currentTarget.value = value
          else if (e.key !== 'Enter' || e.shiftKey) return
          e.preventDefault()
          e.currentTarget.blur()
        }}
      />
    )
  return (
    <input
      className="ms-input"
      type="text"
      aria-label={label}
      placeholder={placeholder}
      defaultValue={value}
      key={value}
      onBlur={(e) => {
        if (e.target.value !== value) change(e.target.value)
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') {
          e.currentTarget.value = value
          e.currentTarget.blur()
        }
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}
