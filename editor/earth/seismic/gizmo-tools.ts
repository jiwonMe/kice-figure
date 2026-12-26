import { t } from '../../../src/i18n/index'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { directionOf } from '../../../src/graphics/diagram-vector'
import { add } from '../../../src/earth/seismic/geometry'
import { mapCaptions, sectionCaptions } from '../../../src/earth/seismic/layout'
import { captionKey, type Plate } from '../../../src/earth/seismic/parts'
import { round } from '../../../src/earth/seismic/edit'
import { offsetGrip } from '../../properties/label-handles'
import type { Handle, Drag } from '../../canvas/gizmo'
import type { Path, Change } from '../../model'
type Part =
  | 'station'
  | 'radius'
  | 'ring'
  | 'epicentre'
  | 'foot'
  | 'candidate'
  | 'measure'
  | 'card'
  | 'size'
  | 'scale'
  | 'weight'
  | 'distance'
  | 'depth'
  | 'house'
  | 'source'
  | 'angle'
  | 'north'
  | 'dip'
  | 'font'
  | 'projection'
export type SeismicGripShape = {
  kind: 'seismicGrip'
  part: Part
  tip: string
  value: string
  angle?: number
  to?: Point
  radius?: number
  width?: number
  height?: number
  guide?: Point[]
}
type Face = Omit<SeismicGripShape, 'kind' | 'part' | 'tip' | 'value'>
export const num = (n: number) => String(+n.toFixed(2))
export const km = (v: number) => num(v) + ' km'
export const xy = (p: Point) => 'X ' + num(p.x) + '   Y ' + num(p.y)
export const local = (p: Point, a: Point) => add(p, a, -1)
export const plus = (p: Point, x: number, y: number, shift?: boolean) => ({
  x: round(p.x + (shift && Math.abs(x) < Math.abs(y) ? 0 : x)),
  y: round(p.y + (shift && Math.abs(y) <= Math.abs(x) ? 0 : y)),
})
export const angled = (p: Point, q: Point) => -directionOf(p, q)
export const scaled = (n: number, shift?: boolean) => Math.max(0.001, shift ? Math.round(n) : round(n))
export function factory(m: Plate, base: Path) {
  const handles: Handle[] = [],
    surfaces: Handle[] = [],
    above: Handle[] = []
  const write = (path: Path, value: unknown): Change[] => [[[...base, ...path], value]]
  const grip = (
    list: Handle[],
    p: Point,
    part: Part,
    focus: string | undefined,
    label: string,
    tip: string,
    value: string,
    drag: Drag,
    face: Face = {},
    extras: Partial<Handle> = {},
  ) => {
    list.push({
      x: p.x,
      y: p.y,
      cursor: 'move',
      focus,
      label,
      visual: { kind: 'seismicGrip', part, tip, value, ...face },
      drag,
      ...extras,
    })
  }
  // Authored offsets remain relative to the current construction, including after a label drag.
  for (const note of m.type === 'seismicMap' ? mapCaptions(m) : sectionCaptions(m)) {
    if (!note.value.text) continue
    const h = offsetGrip(
      note.value,
      note.at,
      m.fontSize ?? 21,
      [...base, ...note.path],
      captionKey(note.path),
      t('{0} 라벨', note.title),
      note.dx,
      note.dy,
    )
    surfaces.push({ ...h, showFor: undefined })
  }
  return { handles, surfaces, above, write, grip }
}
export type Tools = ReturnType<typeof factory>
