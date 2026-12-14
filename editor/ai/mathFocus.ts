import { resolveMovement, type MathOperation } from '../../src/assistant/math-movement'
import type { FocusContext } from '../../src/assistant/protocol'
import type { Locations } from '../../src/assistant/math-branches'
import type { Branches } from '../../src/math/branches/edit'
import { describeMathGrip, type MathGrip } from '../../src/assistant/math-controls'
import { referencePoints } from '../math/usePointMotions'
import { coordinates } from '../../src/math/coordinates'
import { readSource } from '../../src/math/source'
import type { Frame, MathDiagramMark } from '../../src/math/types'
import type { Motion } from '../../src/math/motion/inputs'
import { peekMath, previewMath, studyMath } from '../math/math-runtime'

// Never send engine indices, stale candidates or a second copy of the DSL.
// The model only sees human-facing numbers for the selected points.
const verified = new WeakMap<
  FocusContext,
  {
    dsl: string
    width: number
    path: string
    choices: Locations
    drives: ReadonlyMap<string, string>
  }
>()
export function bindChoices(
  focus: FocusContext,
  mark: MathDiagramMark,
  path: string,
  choices: Locations,
  drives: ReadonlyMap<string, string>,
) {
  if (choices.size || drives.size)
    verified.set(focus, { dsl: mark.dsl, width: mark.width, path, choices, drives: new Map(drives) })
}
export function mathBranches(focus: FocusContext | undefined, mark: MathDiagramMark, path: string) {
  const data = focus && verified.get(focus)
  if (data?.path === path && mark.dsl === data.dsl && mark.width === data.width) return data.choices
}

/** Only use geometry from an exact cached revision. A model cannot
 * supply reference coordinates or inject the track for a drag input. */
export function mathPositions(mark: MathDiagramMark) {
  if (!mark.dsl.includes('---constraints---')) return
  const out = peekMath(mark)
  if (out) return referencePoints(readSource(out.dsl), out)
}

/** The worker also removes inputs that cancel out at this particular point.
 * A stopped worker should only cost a hint, never stall a generation. */
function measure(mark: MathDiagramMark, frame: Frame, id: string, signal: AbortSignal, alternatives = true) {
  return new Promise<Motion | undefined>((resolve) => {
    let cancel: (() => void) | undefined
    const stop = () => finish()
    const timer = setTimeout(stop, alternatives ? 1500 : 5000)
    function finish(v?: Motion) {
      signal.removeEventListener('abort', stop)
      clearTimeout(timer)
      cancel?.()
      resolve(v)
    }
    signal.addEventListener('abort', stop, { once: true })
    try {
      cancel = studyMath(mark, { frame, id, alternatives: alternatives ? 'verified' : false }, finish)
    } catch {
      finish()
    }
  })
}

/** Always re-measure on the edited source. Only an exact selection can
 * override its saved drive, e.g. when the author chose 'B only'. */
export function motionSolver(focus: () => FocusContext | undefined, signal: AbortSignal) {
  return async (mark: MathDiagramMark, operation: MathOperation, path?: string) => {
    const selected = focus()
    const data = selected && verified.get(selected)
    const preferred =
      operation.move && data && data.path === path && mark.dsl === data.dsl && mark.width === data.width
        ? data.drives.get(operation.move.id)
        : undefined
    const dsl = await resolveMovement(
      mark,
      operation,
      {
        async inspect(m, edit) {
          signal.throwIfAborted()
          const output = await previewMath(m, edit ?? m.dsl)
          signal.throwIfAborted()
          return output
        },
        async study(m, frame, id) {
          signal.throwIfAborted()
          const result = await measure(m, frame, id, signal, false)
          signal.throwIfAborted()
          return result
        },
      },
      preferred,
    )
    signal.throwIfAborted()
    return dsl
  }
}

export async function mathFocus(
  mark: MathDiagramMark,
  ids: string[],
  drives: ReadonlyMap<string, string>,
  signal: AbortSignal,
) {
  const out = peekMath(mark)
  const frame = out?.inspection.frame
  if (!out || !frame || !ids.length) return
  signal.throwIfAborted()
  const view = coordinates(frame, out.scene)
  const source = readSource(out.dsl)
  const locations = new Map<string, Branches>()
  const grips = await Promise.all(
    ids.slice(0, 8).map(async (id) => {
      const p = out.inspection.points[id]
      const anchor = p ?? out.inspection.seeds?.[id]
      const motion = p ? await measure(mark, frame, id, signal) : undefined
      if (motion?.branches) locations.set(id, motion.branches)
      return describeMathGrip(source, id, anchor && view.world(anchor), motion, drives.get(id))
    }),
  )
  signal.throwIfAborted()
  const visible: MathGrip[] = []
  let size = 0
  for (const g of grips) {
    if (!g) continue
    size += JSON.stringify(g).length
    if (size > 3600) break
    visible.push(g)
  }
  if (!visible.length) return
  const choices = new Map<string, Branches>()
  for (const g of visible) {
    const verified = locations.get(g.id)
    if (verified) choices.set(g.id, verified)
  }
  return { grips: visible, choices }
}
