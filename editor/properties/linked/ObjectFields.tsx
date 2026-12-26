import { t } from '../../../src/i18n/index'
import { useRef, useState } from 'react'
import { Slider } from '@/components/ui/slider'
import { Pick, Toggle } from '../DialFields'
import { InspectorText, Numeric } from '../PropertyControls'
import { MaskCells } from './MaskCells'
import { observationGrid } from '../../../src/authoring/custom/observations'
import { MatrixButton } from './MatrixButton'
import type { Field, Value } from '../../../src/authoring/fields'
import type { CustomTool } from '../../../src/authoring/custom/compile'

type FieldProps = { f: Field; value: Value; set: (value: Value, key?: string) => void | string }
function ListInput({ f, value, set }: FieldProps) {
  const [draft, type] = useState<string>()
  const [error, warn] = useState('')
  const revert = useRef(false)
  return (
    <label className="linked-list">
      <span>
        {f.label}
        <small>{t('쉼표로 구분')}</small>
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
  const name = f.label
  if (f.kind === 'cells') return <MatrixButton field={f} value={value} update={set} />
  if (f.options)
    return <Pick label={name} options={Object.entries(f.options)} value={String(value)} change={(v) => set(v)} />
  if (f.kind === 'flag') return <Toggle label={name} checked={value === true} onChange={(v) => set(v)} />
  if (f.kind === 'names' || f.kind === 'numbers') return <ListInput {...{ f, value, set }} />
  if (f.kind === 'text')
    return <InspectorText name={name} value={String(value)} change={(v) => set(v, 'text:' + name)} />
  const n = Number(value)
  return (
    <div className={f.slider !== undefined ? 'linked-numeric' : undefined}>
      <Numeric
        name={name}
        value={n}
        bounds={[f.min!, f.max!, f.slider ?? (f.kind === 'integer' ? 1 : 0.1)]}
        change={set}
      />
      {f.slider !== undefined && (
        <Slider
          aria-label={t('{0} 슬라이더', name)}
          min={f.min!}
          max={f.max!}
          step={f.slider}
          value={n}
          onValueChange={set}
        />
      )}
    </div>
  )
}
export function ObjectFields({
  tool,
  change,
}: {
  tool: CustomTool
  change: (k: string, v: Value, key?: string) => void | string
}) {
  const state = tool.spec.state
  const visible = tool.visible(state)
  function input(k: string, f: Field) {
    const set = (v: Value, key?: string) => change(k, v, key)
    const grid = f.kind === 'text' ? observationGrid(tool.spec, k, 'mask') : undefined
    if (f.kind === 'rows') {
      const headers = observationGrid(tool.spec, k, 'data')?.headers
      return <MatrixButton field={f} value={state[k]} update={set} headers={headers} />
    }
    return grid ? (
      <MaskCells {...grid} label={f.label} set={set} />
    ) : (
      <FieldEditor f={f} value={state[k]} set={set} />
    )
  }
  return (
    <>
      {Object.entries(tool.fields).map(
        ([k, f]) =>
          visible.has(k) && (
            <div key={k} className="linked-field" data-field={k}>
              {input(k, f)}
              {f.hint && <small>{f.hint}</small>}
            </div>
          ),
      )}
    </>
  )
}
