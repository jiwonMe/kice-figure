import type { IsolineMapMark } from '../../../src/earth/isoline/types'
import { fieldLayout as measure, type FieldLayout } from '../../../src/earth/isoline/layout'

// Editor marks are immutable. Share the rulers and line metrics between
// canvas tools, the inspector and the selection overlay for this revision.
const layouts = new WeakMap<IsolineMapMark, FieldLayout>()
export function fieldLayout(m: IsolineMapMark): FieldLayout {
  let value = layouts.get(m)
  if (!value) {
    value = measure(m)
    layouts.set(m, value)
  }
  return value
}
