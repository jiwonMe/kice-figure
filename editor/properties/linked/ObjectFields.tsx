import { useRef, useState } from 'react'
import { SearchSelect } from '@/components/ui/search-select'
import { InspectorText, Numeric } from '../PropertyControls'
import { MatrixButton } from './MatrixButton'
import type { Field, Value } from '../../../src/authoring/fields'
import type { CustomTool } from '../../../src/authoring/custom/compile'

type FieldProps = { f: Field; value: Value; set: (value: Value, key?: string) => void }
function ListInput({ f, value, set }: FieldProps) {
  const [draft, type] = useState<string>()
  const [error, warn] = useState('')
  const revert = useRef(false)
  return (
    <label className="linked-list">
      <span>
        {f.label}
        <small>쉼표로 구분</small>
      </span>
      <textarea
        rows={2}
        maxLength={2300}
        spellCheck={false}
        aria-label={f.label}
        aria-invalid={!!error}
        value={draft ?? (Array.isArray(value) ? value.join(', ') : String(value))}
        onChange={(e) => {
          type(e.target.value)
          warn('')
        }}
        onFocus={() => {
          revert.current = false
        }}
        onBlur={() => {
          if (draft !== undefined && !revert.current) {
            try {
              set(f.read(draft))
            } catch (e) {
              warn((e as Error).message)
              return
            }
          }
          type(undefined)
          warn('')
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') {
            e.stopPropagation()
            revert.current = true
            e.currentTarget.blur()
          }
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            e.currentTarget.blur()
          }
        }}
      />
      {error && <small role="alert">{error}</small>}
    </label>
  )
}

function FieldEditor({ f, value, set }: FieldProps) {
  const gesture = useRef<string | undefined>(undefined)
  const name = f.label
  if (f.kind === 'rows' || f.kind === 'cells') return <MatrixButton field={f} value={value} update={set} />
  if (f.options)
    return (
      <div className="linked-line">
        <span>{name}</span>
        <SearchSelect aria-label={name} value={String(value)} onValueChange={(v) => set(v)}>
          {Object.entries(f.options).map(([k, title]) => (
            <option key={k} value={k}>
              {title}
            </option>
          ))}
        </SearchSelect>
      </div>
    )
  if (f.kind === 'flag')
    return (
      <label className="linked-line">
        <span>{name}</span>
        <input
          aria-label={name}
          type="checkbox"
          checked={value === true}
          onChange={(e) => set(e.target.checked)}
        />
      </label>
    )
  if (f.kind === 'names' || f.kind === 'numbers') return <ListInput {...{ f, value, set }} />
  if (f.kind === 'text')
    return <InspectorText name={name} value={String(value)} change={(v) => set(v, 'text:' + name)} />
  const n = Number(value)
  return (
    <>
      <Numeric
        name={name}
        value={n}
        bounds={[f.min!, f.max!, f.slider ?? (f.kind === 'integer' ? 1 : 0.1)]}
        change={set}
      />
      {f.slider !== undefined && (
        <input
          className="linked-range"
          aria-label={name + ' 슬라이더'}
          type="range"
          min={f.min}
          max={f.max}
          step={f.slider}
          value={n}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            gesture.current = 'range:' + performance.now()
          }}
          onLostPointerCapture={() => {
            gesture.current = undefined
          }}
          onChange={(e) => set(+e.target.value, gesture.current)}
        />
      )}
    </>
  )
}
export function ObjectFields({
  tool,
  change,
}: {
  tool: CustomTool
  change: (k: string, v: Value, key?: string) => void
}) {
  const state = tool.spec.state
  const visible = tool.visible(state)
  return (
    <>
      {Object.entries(tool.fields).map(
        ([k, f]) =>
          visible.has(k) && (
            <div key={k} className="linked-field" data-field={k}>
              <FieldEditor f={f} value={state[k]} set={(v, key) => change(k, v, key)} />
              {f.hint && <small>{f.hint}</small>}
            </div>
          ),
      )}
    </>
  )
}
