import { describeMathGrip, type MathGrip } from '../../src/assistant/math-controls'
import { referencePoints } from '../math/usePointMotions'
import { coordinates } from '../../src/math/coordinates'
import { readSource } from '../../src/math/source'
import type { Frame, MathDiagramMark } from '../../src/math/types'
import type { Motion } from '../../src/math/motion/inputs'
import { peekMath, studyMath } from '../math/math-runtime'

/** Only use geometry from an exact cached revision. A model cannot
 * supply reference coordinates or inject the track for a drag input. */
export function mathPositions(mark: MathDiagramMark) {
  if (!mark.dsl.includes('---constraints---')) return
  const out = peekMath(mark)
  if (out) return referencePoints(readSource(out.dsl), out)
}

/** The worker also removes inputs that cancel out at this particular point.
 * A stopped worker should only cost a hint, never stall a generation. */
function measure(mark: MathDiagramMark, frame: Frame, id: string, signal: AbortSignal) {
  return new Promise<Motion | undefined>((resolve) => {
    let cancel: (() => void) | undefined
    const stop = () => finish()
    const timer = setTimeout(stop, 1500)
    function finish(v?: Motion) {
      signal.removeEventListener('abort', stop)
      clearTimeout(timer)
      cancel?.()
      resolve(v)
    }
    signal.addEventListener('abort', stop, { once: true })
    try {
      cancel = studyMath(mark, { frame, id }, finish)
    } catch {
      finish()
    }
  })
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
  const grips = await Promise.all(
    ids.slice(0, 8).map(async (id) => {
      const p = out.inspection.points[id]
      const anchor = p ?? out.inspection.seeds?.[id]
      const motion = p ? await measure(mark, frame, id, signal) : undefined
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
  return visible.length ? visible : undefined
}
