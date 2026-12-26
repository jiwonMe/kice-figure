import { t } from '../../../src/i18n/index'
import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { makeFunction, normalizeFormula, setAxes, type Edit } from '../../../src/math/edit'
import { quote, setFields, tidy, unquote, type Declaration, type Fields } from '../../../src/math/source'
import { numericExpression } from '../../../src/workspace/numeric-expression'
import { inputsOf } from '../../../src/math/parameters'
import { connectConstant, functionConstants, type Constant } from '../../../src/math/motion/constants'
import { coordinates } from '../../../src/math/coordinates'
import { parameterInputs, type Input } from '../../../src/math/motion/inputs'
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
// A literal such as ${0} is still editable. A formula keeps its link.
function literal(text?: string) {
  const raw = text?.match(/^\$\{([^{}]+)\}$/)?.[1]?.trim()
  return raw && Number.isFinite(+raw) ? raw : text
}
function defaults(d: MathDraft, q?: Declaration): FunctionInputs {
  const f = d.source.frame
  return {
    expr: q ? unquote(q.positional[0]) : '',
    xMin: literal(q?.fields.xMin) ?? String(f ? tidy(f.x + f.width * 0.15) : -4),
    xMax: literal(q?.fields.xMax) ?? String(f ? tidy(f.x + f.width * 0.85) : 4),
    startMark: unquote(q?.fields.startMark),
    endMark: unquote(q?.fields.endMark),
  }
}
type Link = { exact?: number; display: string; hint: string } | undefined

function boundLinks(
  output: Output | undefined,
  row: Declaration | undefined,
  initial: FunctionInputs,
  inputs: Input[],
): Link[] {
  const frame = output?.inspection.frame
  const points = row && output?.inspection.parameters?.[row.id]
  return ends.map((key, i) => {
    const raw = initial[key]
    if (!row || Number.isFinite(+raw)) return
    const expr = raw.replace(/^\$\{(.+)\}$/, '$1').trim()
    const match = inputs.find((v) => v.field === expr)
    if (match)
      return { exact: match.value, display: String(match.value), hint: (match.title ?? match.field) + ' · ' + raw }
    // Endpoints sampled by ClassGeo can be displayed as an estimate, never
    // written back into the source or used as exact validation limits.
    const point = points?.at(i === 0 ? 0 : -1)
    const x = point && frame && output ? coordinates(frame, output.scene).world(point).x : undefined
    return { display: x == null ? expr : '≈ ' + Number(x.toFixed(4)), hint: t('계산식 · {0}', raw) }
  })
}
function propose(
  d: MathDraft,
  values: FunctionInputs,
  initial: FunctionInputs,
  linked: Link[],
  q?: Declaration,
): Result {
  const { dsl } = d.mark
  const formula = normalizeFormula(values.expr)
  if (!formula) return { warning: t('함수식을 입력하세요.') }
  const bounds = ends.map((name, i) => (linked[i] ? linked[i].exact : parseBound(values[name])))
  if (bounds.some((v, i) => !linked[i] && v == null)) return { warning: t('정의역에 숫자나 계산식을 입력하세요.') }
  const [lo, hi] = bounds
  if (lo != null && hi != null && tidy(lo) >= tidy(hi)) return { warning: t('정의역의 끝이 시작보다 커야 합니다.') }
  const fields: Fields = {}
  for (const field of markers)
    if (values[field] !== initial[field]) fields[field] = values[field] ? quote(values[field]) : undefined
  if (q) {
    // One endpoint may be a variable while the other remains editable.
    ends.forEach((name, i) => {
      if (!linked[i] && values[name] !== initial[name]) {
        const value = tidy(bounds[i]!)
        fields[name] = q.fields[name]?.startsWith('${') ? '${' + value + '}' : value
      }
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
  const inputs = useMemo(
    () => (key ? parameterInputs(d.source)([initial.xMin, initial.xMax, values.expr]) : []),
    [d.source, key, initial, values.expr],
  )
  const linked = useMemo(() => boundLinks(d.result, row, initial, inputs), [d.result, row, initial, inputs])
  const dirty =
    !!active && (Object.keys(active) as (keyof Change)[]).some((name) => initial[name] !== active[name])
  const variables = useMemo(() => (key ? [...inputsOf(d.source)] : []), [key, d.source])
  const constants = useMemo(
    () => (row && !dirty ? functionConstants(d.source, row.id) : []),
    [row, dirty, d.source],
  )
  async function connect(item: Constant) {
    if (d.busy || !constants.includes(item)) return
    return d.edit(() => ({ dsl: connectConstant(d.mark.dsl, item), ids: [item.curve] }))
  }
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
    const next = { ...active, ...fields }
    // Returning a field to the applied value ends that edit. Otherwise a
    // later constant link or undo could revive an old draft over the new DSL.
    for (const name of Object.keys(next) as (keyof Change)[]) {
      if (initial[name] === next[name]) delete next[name]
    }
    set(Object.keys(next).length ? { key, fields: next } : undefined)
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
    inputs,
    constants,
    variables,
    connect,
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
