import { t } from '../../src/i18n/index'
import { changeTangent, curvePath, cubicSegment, type CurveKnot } from '../../src/graphics/cubic'
import { directionOf, offsetPoint } from '../../src/graphics/diagram-vector'
import { dragAngle } from '../canvas/gizmo-alignment'
import { round, type Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'

export function curveHandles(
  knots: CurveKnot[],
  path: Path,
  key: string,
  title: string,
  options: {
    breakBefore?: (i: number) => boolean
    write?: (index: number, knot: CurveKnot) => ReturnType<Drag>
    parent?: string
    lockedEnds?: boolean
    ordered?: boolean
    drag?: Drag
    always?: boolean
  } = {},
) {
  const knotsUI: Handle[] = [],
    tangents: Handle[] = []
  const parent = options.parent ?? key
  const names = knots.map((_, i) => key + ':' + i)
  const linked = [parent, ...names]
  const mid = knots.length === 1 ? knots[0] : cubicSegment(knots[0], knots[1]).at(0.5)
  const trace: Handle = {
    ...mid,
    focus: parent,
    label: title,
    cursor: 'move',
    visual: { kind: 'curveTrace', d: curvePath(knots), ...mid },
    drag: options.drag ?? ((u, v) => [[path, knots.map((k) => ({ ...k, x: round(k.x + u), y: round(k.y + v) }))]]),
  }
  for (const [i, k] of knots.entries()) {
    const p = [...path, i],
      focus = names[i],
      label = title + ' ' + (i + 1)
    const write = (v: CurveKnot): ReturnType<Drag> => options.write?.(i, v) ?? [[p, v]]
    const first = i === 0,
      last = i === knots.length - 1
    const lock = options.lockedEnds && (first || last)
    knotsUI.push({
      x: k.x,
      y: k.y,
      cursor: lock ? 'ns-resize' : 'move',
      focus,
      label: t('{0}번 점', label),
      showFor: options.always ? undefined : linked,
      visual: { kind: 'curveKnot', smooth: k.smooth, index: i },
      drag: (u, v, shift) => {
        let x = lock ? k.x : round(k.x + u),
          y = round(k.y + v)
        if (options.ordered)
          x = Math.max(
            first ? -Infinity : knots[i - 1].x + 0.001,
            Math.min(last ? Infinity : knots[i + 1].x - 0.001, x),
          )
        if (shift && !lock) {
          if (Math.abs(u) > Math.abs(v)) y = k.y
          else x = k.x
        }
        return write({ ...k, x, y })
      },
    })
    for (const side of ['in', 'out'] as const) {
      const vec = k[side]
      if (!vec || options.breakBefore?.(side === 'in' ? i : i + 1)) continue
      tangents.push({
        x: k.x + vec.x,
        y: k.y + vec.y,
        focus,
        showFor: [focus],
        cursor: 'crosshair',
        label: label + (side === 'out' ? t('번 나가는 접선') : t('번 들어오는 접선')),
        visual: { kind: 'curveTangent', dx: vec.x, dy: vec.y, angle: directionOf({ x: 0, y: 0 }, vec) },
        drag: (u, v, shift, _, independent) => {
          let q = { x: round(vec.x + u), y: round(vec.y + v) }
          if (shift) {
            const o = { x: 0, y: 0 }
            q = offsetPoint(o, dragAngle(directionOf(o, q), true), Math.hypot(q.x, q.y))
          }
          return write(changeTangent(k, side, q, independent))
        },
      })
    }
  }
  return { trace, knots: knotsUI, tangents }
}
