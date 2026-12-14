import { setFrame } from '../../src/math/edit'
import { constrained, moveHandle, type Handle } from '../../src/math/manipulate'
import { coordinates } from '../../src/math/coordinates'
import type { Source } from '../../src/math/source'
import type { Vec } from '../../src/math/types'
import type { MotionRequest } from '../../src/math/motion/solve'
import { choice, type Motions } from '../../src/math/motion/inputs'
import { offsetAxis } from '../../src/math/motion/local'
import type { Output } from './math-runtime'

/** Cheap exact inverses stay local. For linked inputs, an entire gesture
 * references the original frame, including when a preview is still pending. */
export function pointIntent(
  src: Source,
  motions: Motions,
  origin: Output,
  hit: Handle,
  ids: string[],
  drive: string | undefined,
  from: Vec,
  to: Vec,
  shift: boolean,
  step: number,
  zoom: number,
): string | MotionRequest {
  const { points, frame, parameters } = origin.inspection
  const q = src.byId.get(hit.id)
  const m = motions.get(hit.id)
  const path = q && src.byId.get(q.positional[0])
  const samples = q && parameters?.[q.positional[0]]
  if (m && q && frame && hit.part === 'point') {
    const selected = ids.filter((k) => points[k] && motions.has(k))
    const multiple = selected.length > 1 && selected.some((k) => motions.get(k)?.local !== 'free')
    const missingAxis = m.local === 'offset' && !offsetAxis(q, points)
    const missingCurve =
      m.local === 'path' &&
      (!path ||
        (!['Line', 'Segment', 'Ray', 'Vector', 'Circle'].includes(path.kind) &&
          !(['Function', 'FunctionGraph'].includes(path.kind) && +path.fields.xMax > +path.fields.xMin) &&
          !samples?.some(Boolean)))
    if (multiple || !m.local || choice(m, drive)?.support || missingAxis || missingCurve) {
      const c = coordinates(frame, origin.scene)
      const start = c.world(points[hit.id])
      const target = constrained(
        { x: start.x + (to.x - from.x) / c.scale, y: start.y - (to.y - from.y) / c.scale },
        start,
        shift,
        step,
      )
      return {
        ids: multiple ? selected : [hit.id],
        drive: multiple ? undefined : drive,
        frame,
        delta: { x: (target.x - start.x) * c.scale, y: (start.y - target.y) * c.scale },
      }
    }
  }
  const next = moveHandle(origin, hit, ids, from, to, shift, step, samples, zoom)
  return next !== origin.dsl && frame && !src.frame ? setFrame(next, frame) : next
}
