import { t } from '../../../src/i18n/index'
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { dialsFor } from '../../../src/math/dials'
import { referencePoints } from '../usePointMotions'
import { useActiveVariables } from '../PointInspector'
import { Slider } from '../../components/ui/slider'
import { Numeric } from '../../properties/PropertyControls'
import { numberMode, type NumberMode } from '../../properties/DialAccessories'
import type { MathDraft } from '../useMathDraft'
import { previewMath, type Output } from '../math-runtime'
import { usePreviewQueue } from '../usePreviewQueue'

type Change = () => string
type Preview = { dsl: string; next: Change }
type Control = {
  preview: (next?: Change) => void
  commit: (next: Change, key?: string) => void
  target: string
}

/** Dial names stay Korean as identifiers. Variables carry their own name. */
const dialName = (name: string) => (name.startsWith('변수 ') ? t('변수 {0}', name.slice(3)) : t(name))

const NumberEdits = createContext<Control | null>(null)
const Dials = createContext<ReturnType<typeof dialsFor> | null>(null)
export const useStudioDials = () => useContext(Dials)!

export function StudioBody({
  draft: d,
  control,
  children,
}: {
  draft: MathDraft
  control: Control
  children: ReactNode
}) {
  const variables = useActiveVariables(d.selected)
  const dials = useMemo(
    () => dialsFor(d.mark.dsl, d.selected, referencePoints(d.source, d.result), variables),
    [d.mark.dsl, d.selected, d.source, d.result, variables],
  )
  return (
    <NumberEdits.Provider value={control}>
      <Dials.Provider value={dials}>
        <div className="ms-main">{children}</div>
      </Dials.Provider>
    </NumberEdits.Provider>
  )
}

/** Only the latest pending value needs to be rendered. A drag never enters
 * the print cache or the undo stack until its pointer is released. */
export function useNumberEdits(d: MathDraft) {
  const [goal, propose] = useState<Preview>()
  const [frame, display] = useState<Output>()
  const current = goal?.dsl === d.mark.dsl ? goal : undefined
  usePreviewQueue(current, display, ({ next }) => ({
    start: async () => previewMath(d.mark, next()),
    finish: display,
    fail: () => {}, // Invalid intermediate values are checked on commit.
  }))
  const control: Control = {
    target: d.selected.join(':'),
    preview: (next) => propose(next && { dsl: d.mark.dsl, next }),
    commit(next, key) {
      const pending = goal
      void d
        .edit(() => ({ dsl: next(), ids: d.selected }), { merge: key })
        .finally(() => propose((active) => (active === pending ? undefined : active)))
    },
  }
  return { control, preview: current && frame }
}

export type StudioValue = {
  name: string
  value: number
  set: (v: number) => string
  bounds: [number, number, number]
  mixed?: { range: [number, number]; shift: (by: number) => string }
}
export function StudioNumber({
  name,
  value,
  bounds,
  set,
  mixed,
  chip,
  dial,
  track,
}: StudioValue & { chip?: string; dial?: NumberMode; track?: boolean }) {
  const edit = useContext(NumberEdits)!
  const input = useRef<Change | undefined>(undefined)
  const [live, show] = useState<number>()
  function change(v: number, key?: string, shift = false) {
    const next = shift && mixed ? () => mixed.shift(v) : () => set(v)
    if (!key) return edit.commit(next, edit.target + '-' + name)
    show(shift ? undefined : v)
    input.current = (shift ? v === 0 : !mixed && v === value) ? undefined : next
    edit.preview(input.current)
  }
  function finish(commit: boolean) {
    const next = input.current
    input.current = undefined
    show(undefined)
    if (commit && next) edit.commit(next)
    else edit.preview()
  }
  const number = (
    <Numeric
      name={dialName(name)}
      chip={chip && t(chip)}
      dial={dial ?? numberMode(name, bounds)}
      value={live ?? value}
      bounds={bounds}
      allowFraction
      keyStep={bounds[2]}
      mixed={mixed && { range: mixed.range, shift: (by, key) => change(by, key, true) }}
      change={change}
      onGestureEnd={finish}
    />
  )
  if (!track) return number
  return (
    <div className="ms-track">
      {number}
      <Slider
        aria-label={t('{0} 슬라이더', dialName(name))}
        data-escape-local=""
        min={bounds[0]}
        max={bounds[1]}
        step={bounds[2]}
        value={live ?? value}
        onValueChange={change}
        onGestureEnd={finish}
      />
      <div aria-hidden="true">
        <span>{bounds[0]}</span>
        <span>{bounds[1]}</span>
      </div>
    </div>
  )
}
