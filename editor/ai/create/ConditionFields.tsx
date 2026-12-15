import { SearchSelect } from '@/components/ui/search-select'
import type { Field, Value } from '../../../src/authoring/fields'
import type { Call, Tool } from '../../../src/authoring/model'

function show(v: Value) {
  return !Array.isArray(v)
    ? String(v)
    : Array.isArray(v[0])
      ? v.map((r) => (Array.isArray(r) ? r.join(', ') : String(r))).join('\n')
      : v.join(', ')
}
function FieldEditor({ f, v, set }: { f: Field; v: Value; set: (v: Value) => void }) {
  const value = show(v)
  const title = f.label
  const invalid = (() => {
    try {
      f.read(v)
      return false
    } catch {
      return true
    }
  })()
  if (f.options)
    return (
      <SearchSelect aria-label={title} value={value} onValueChange={set}>
        {Object.entries(f.options).map(([k, name]) => (
          <option key={k} value={k}>
            {name}
          </option>
        ))}
      </SearchSelect>
    )
  if (f.kind === 'flag')
    return (
      <input aria-label={title} type="checkbox" checked={v === true} onChange={(e) => set(e.target.checked)} />
    )
  const list = f.kind === 'numbers' || f.kind === 'names'
  const multi = f.kind === 'rows'
  if (multi || list)
    return (
      <textarea
        aria-label={title}
        aria-invalid={invalid}
        rows={multi ? Math.min(9, Math.max(4, value.split('\n').length)) : 2}
        spellCheck={false}
        maxLength={3500}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    )
  const numeric = f.kind === 'integer' || f.kind === 'number'
  return (
    <input
      aria-label={title}
      aria-invalid={invalid}
      type="text"
      inputMode={numeric ? 'decimal' : 'text'}
      value={value}
      onChange={(e) => set(e.target.value)}
      placeholder={f.optional ? '선택 사항' : undefined}
      maxLength={list ? 1400 : f.kind === 'text' ? f.max : 24}
      onKeyDown={(e) => {
        if (!numeric || e.nativeEvent.isComposing || !['ArrowDown', 'ArrowUp'].includes(e.key)) return
        e.preventDefault()
        const delta =
          (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : e.altKey && f.kind === 'number' ? 0.1 : 1)
        set(Math.min(f.max!, Math.max(f.min!, +((Number(value) || 0) + delta).toFixed(6))))
      }}
    />
  )
}
export function ConditionFields({
  tool,
  entry,
  set,
}: {
  tool: Tool
  entry: Call
  set: (c: Call, key: string) => void
}) {
  return (
    <>
      {Object.entries(tool.fields).map(([k, f]) => {
        const long = ['names', 'rows', 'numbers', 'text'].includes(f.kind)
        return (
          <label key={k} data-field={k} data-wide={long || undefined}>
            <span>{f.label}</span>
            <FieldEditor
              f={f}
              v={entry.args[k] ?? f.sample}
              set={(v) => set({ ...entry, args: { ...entry.args, [k]: v } }, k)}
            />
            {f.kind === 'rows' && <small>한 줄에 한 행 · 표에서 그대로 붙여넣기</small>}
            {(f.kind === 'names' || f.kind === 'numbers') && <small>쉼표로 구분</small>}
          </label>
        )
      })}
      <label>
        <span>그림 기호</span>
        <input
          aria-label="그림 기호"
          placeholder="예) (가)"
          value={entry.caption ?? ''}
          maxLength={18}
          onChange={(e) => set({ ...entry, caption: e.target.value }, 'caption')}
        />
      </label>
    </>
  )
}
