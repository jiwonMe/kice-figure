import { PaintField } from './PaintField'
import { SelectControl, Toggle } from './DialFields'
import {useProperty} from './property-store'
import { at, type Path, type Update } from '../model'
import { Numeric, InspectorText } from './PropertyControls'
import '../science.css'

export type ScienceProps<T> = {
  mark: T
  base: Path
  update: Update
  dataTab: boolean
  focusPart?: string
  selectPart: (part: string, next?: T) => void
}
export function controls<T extends object>({ mark, base, update }: ScienceProps<T>) {
  const set = (key: Path, v: unknown, merge = false) =>
    update([[[...base, ...key], v]], merge ? JSON.stringify([...base, ...key]) : undefined)
  const get = (key: Path): unknown => at(mark, key)
  const num = (key: Path, name: string, fallback = 0, lo = -500, hi = 1000, step = 0.1) => (
    <Numeric
      key={key.join('/')}
      name={name}
      value={Number(get(key) ?? fallback)}
      bounds={[lo, hi, step]}
      change={(v, merge) => update([[[...base, ...key], v]], merge ?? JSON.stringify([...base, ...key]))}
    />
  )
  const text = (key: Path, name: string, fallback = '') => {
    const Field = /(fill|stroke|color|background)$/i.test(String(key.at(-1))) ? PaintField : InspectorText
    return (
      <Field
        key={key.join('/')}
        name={name}
        value={String(get(key) ?? fallback)}
        change={(v: string, merge?: string) =>
          update([[[...base, ...key], v]], merge ?? JSON.stringify([...base, ...key]))
        }
      />
    )
  }
  const choose = (key: Path, name: string, choices: Record<string, string>, fallback?: string) => (
    <SelectControl
      key={key.join('/')}
      label={name}
      value={String(get(key) ?? fallback ?? Object.keys(choices)[0])}
      options={Object.entries(choices).map(([value, label]) => ({ value, label }))}
      onChange={(v) => set(key, v)}
    />
  )
  const toggle = (key: Path, name: string, fallback = false) => (
    <Toggle
      key={key.join('/')}
      label={name}
      checked={Boolean(get(key) ?? fallback)}
      onChange={(v) => set(key, v)}
    />
  )
  const change = (next: T) => update([[base, next]])
  const clear = (key: Path) => {
    const parent = key.slice(0, -1)
    const item = { ...at(mark, parent) }
    delete item[key.at(-1)!]
    set(parent, item)
  }
  const optional = (key: Path, label: string, choices: Record<string, string>, empty = '없음') => (
    <Pick
      key={key.join('/')}
      label={label}
      value={String(get(key) ?? '')}
      options={[['', empty], ...Object.entries(choices)]}
      change={(v) => {
        if (v) set(key, v)
        else clear(key)
      }}
    />
  )
  return { num, text, choose, toggle, set, change, optional, clear }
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
  useProperty({kind:'choice',name:label,value,choices:options,change})
  return (
    <label className="science-select">
      <span>{label}</span>
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  )
}
