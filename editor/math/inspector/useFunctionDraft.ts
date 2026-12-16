import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { makeFunction, normalizeFormula, setAxes, type Edit } from '../../../src/math/edit'
import { quote, setFields, tidy, unquote, type Declaration, type Fields } from '../../../src/math/source'
import { numericExpression } from '../../../src/workspace/numeric-expression'
import { inputsOf } from '../../../src/math/parameters'
import { previewMath, type Output } from '../math-runtime'
import { usePreviewQueue } from '../usePreviewQueue'
import { message, type MathDraft } from '../useMathDraft'

type FunctionInputs = { expr: string; xMin: string; xMax: string; startMark: string; endMark: string }
type Change = Partial<FunctionInputs>
type Trial = { edit: Edit; preview?: Output; error?: string }
type Result = { edit?: Edit; warning?: string }
const ends = ['xMin', 'xMax'] as const
const markers = ['startMark', 'endMark'] as const

function parseBound(raw: string) {
  const pi = String(Math.PI)
  return numericExpression(raw.replace(/([\d)])\s*(π|pi\b)/gi, '$1*' + pi).replace(/π|\bpi\b/gi, pi))
}
function defaults(d: MathDraft, q?: Declaration): FunctionInputs {
  const f = d.source.frame
  return {
    expr: q ? unquote(q.positional[0]) : '',
    xMin: q?.fields.xMin ?? String(f ? tidy(f.x + f.width * 0.15) : -4),
    xMax: q?.fields.xMax ?? String(f ? tidy(f.x + f.width * 0.85) : 4),
    startMark: unquote(q?.fields.startMark),
    endMark: unquote(q?.fields.endMark),
  }
}
function propose(
  d: MathDraft,
  values: FunctionInputs,
  initial: FunctionInputs,
  linked: boolean[],
  q?: Declaration,
): Result {
  const { dsl } = d.mark
  const formula = normalizeFormula(values.expr)
  if (!formula) return { warning: '함수식을 입력하세요.' }
  const vars = linked.some(Boolean) ? inputsOf(d.source) : undefined
  const bounds = ends.map((name, i) => {
    if (!linked[i]) return parseBound(values[name])
    const variable = /^\$\{\s*(\w+)\s*\}$/.exec(initial[name])?.[1]
    return variable ? vars?.get(variable)?.value : undefined
  })
  if (bounds.some((v, i) => !linked[i] && v == null)) return { warning: '정의역에 숫자나 계산식을 입력하세요.' }
  const [lo, hi] = bounds
  if (lo != null && hi != null && tidy(lo) >= tidy(hi)) return { warning: '정의역의 끝이 시작보다 커야 합니다.' }
  const fields: Fields = {}
  for (const field of markers)
    if (values[field] !== initial[field]) fields[field] = values[field] ? quote(values[field]) : undefined
  if (q) {
    // One endpoint may be a variable while the other remains editable.
    ends.forEach((name, i) => {
      if (!linked[i] && values[name] !== initial[name]) fields[name] = tidy(bounds[i]!)
    })
    const next = setFields(dsl, q.id, fields, values.expr === initial.expr ? undefined : [quote(formula)])
    return { edit: { dsl: next, ids: [q.id] } }
  }
  return {
    edit: makeFunction(
      d.source.meta.has('axes') ? dsl : setAxes(dsl, true),
      formula,
      [lo!, hi!],
      undefined,
      fields,
    ),
  }
}

/** A single proposal feeds both the transient canvas and the final apply button.
 * Only a confirmed edit is written to history. */
export function useFunctionDraft(d: MathDraft, creating: boolean, design: boolean, done: () => void) {
  const selected = design && d.selected.length === 1 ? d.source.byId.get(d.selected[0]) : undefined
  const row = !creating && selected?.kind === 'Function' ? selected : undefined
  const key = creating ? '@new' : row?.id
  const [patch, set] = useState<{ key: string; fields: Change }>()
  const [trial, render] = useState<Trial>()
  useLayoutEffect(() => {
    set(undefined)
  }, [key])
  const active = key && patch?.key === key ? patch.fields : undefined
  const initial = useMemo(() => defaults(d, row), [d.source, row])
  const values = useMemo(() => ({ ...initial, ...active }), [initial, active])
  const linked = useMemo(() => ends.map((name) => !!row && !Number.isFinite(+initial[name])), [row, initial])
  const dirty =
    !!active && (Object.keys(active) as (keyof Change)[]).some((name) => initial[name] !== active[name])
  const { edit, warning } = useMemo<Result>(() => {
    if (!dirty) return {}
    try {
      return propose(d, values, initial, linked, row)
    } catch (e) {
      return { warning: message(e) }
    }
  }, [dirty, values, initial, linked, row, d.source])
  const clear = useCallback(() => render(undefined), [])
  usePreviewQueue(
    edit,
    clear,
    (edit) => ({
      start: () => previewMath(d.mark, edit.dsl),
      finish: (preview) => render({ edit, preview }),
      fail: (err) => render({ edit, error: message(err) }),
    }),
    170,
  )
  const current = edit && trial?.edit === edit ? trial : undefined
  const error = warning || current?.error
  function update(fields: Change) {
    if (!key) return
    d.warn(undefined)
    set({ key, fields: { ...active, ...fields } })
  }
  function cancel() {
    set(undefined)
    d.warn(undefined)
    if (creating) done()
  }
  async function commit() {
    if (!edit || d.busy || error) return
    const ready = await d.edit(edit, { origin: true })
    if (ready) cancel()
    return ready
  }
  return {
    values,
    linked,
    creating,
    dirty,
    error,
    preview: current?.preview,
    waiting: !!edit && !current,
    submit: !!edit && !error && !d.busy,
    update,
    cancel,
    commit,
  }
}
export type FunctionDraft = ReturnType<typeof useFunctionDraft>
