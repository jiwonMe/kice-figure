import { t } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { Toggle as ToggleField } from 'dialkit'
import { useProperty } from './property-store'
import type { ComponentProps } from 'react'

export function Toggle(props: ComponentProps<typeof ToggleField>) {
  useProperty({ kind: 'flag', name: props.label, value: props.checked, change: props.onChange })
  return (
    <div
      className="inspector-toggle"
      data-property-name={props.label}
      data-property-kind="flag"
      data-property-value={props.checked ? t('켜짐') : t('꺼짐')}
      data-inspector-field=""
      role="group"
      aria-label={props.label}
      onClick={(e) => {
        if ((e.target as Element).closest('.dialkit-labeled-control-label')) props.onChange(!props.checked)
      }}
    >
      <ToggleField {...props} />
    </div>
  )
}
export function SelectControl({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: (string | { label: string; value: string })[]
  onChange: (v: string) => void
}) {
  const choices = options.map<[string, string]>((q) =>
    typeof q === 'string' ? [q, q.replace(/\b\w/g, (c) => c.toUpperCase())] : [q.value, q.label],
  )
  return (
    <Pick
      label={label}
      value={value}
      options={choices}
      change={(v) => {
        if (v !== value) onChange(v)
      }}
    />
  )
}

export function Pick({
  label,
  value,
  options,
  change,
}: {
  label: string
  value: string
  options: [string, string][]
  change: (value: string) => void
}) {
  useProperty({ kind: 'choice', name: label, value, choices: options, change })
  return (
    <label
      className="science-select"
      data-property-name={label}
      data-property-kind="choice"
      data-property-value={options.find(([v]) => v === value)?.[1]}
      data-inspector-field=""
    >
      <span>{label}</span>
      {/* A displayed default part can still need explicit selection to show its handles. */}
      <SearchSelect aria-label={label} value={value} onValueChange={change} allowReselect>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </SearchSelect>
    </label>
  )
}
