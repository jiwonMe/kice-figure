import { constrainLine } from '../../../src/drawing/shape-transform'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { findSnap, type Boundary, type Snap, type Travel } from '../../../src/graphics/snap/pick'
import type { Handle } from '../gizmo'
export type PointKeys = {
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  pointerType?: string
}

export const drawingPoints = (type: string) =>
  ['rule', 'drawingGuide', 'bitmapPlate', 'contourDrawing', 'worldMap', 'koreaMap'].includes(type)

export function pointHandle(h: Handle, type: string) {
  const g = h.visual
  if (!g) return false
  if (g.kind === 'mapGrip') return g.part === 'zoneNode' || g.part === 'waypoint' || !!g.pinKey
  if (g.kind === 'lineEnd') return true
  if (g.kind === 'noteEnd')
    return type === 'drawingGuide' || /^:*annotation:/.test(h.focus ?? '') || h.focus?.startsWith('guides:')
  if (g.kind === 'opticalPoint')
    return type === 'drawingGuide' && (h.focus === 'formula' || h.focus?.startsWith('angles:'))
  if (g.kind === 'curveKnot') return type === 'contourDrawing'
  if (g.kind === 'bitmapGrip') return g.part === 'target' || g.part === 'edge'
  return false
}

export function pointMagnet(
  targets: Boundary[],
  p: Point,
  z: number,
  keys: PointKeys,
  previous?: Snap,
  base?: Point,
  step = 45,
) {
  if (keys.ctrlKey || keys.metaKey) return
  let travel: Travel | undefined
  if (keys.shiftKey && base) {
    // Intersect the restricted ray with the ink. Projecting an already
    // snapped point to the ray would quietly break the alignment.
    const dx = p.x - base.x,
      dy = p.y - base.y
    const delta =
      step === 90 ? (Math.abs(dx) > Math.abs(dy) ? { x: dx, y: 0 } : { x: 0, y: dy }) : constrainLine(dx, dy, step)
    const n = Math.hypot(delta.x, delta.y)
    if (n < 1e-7) return
    const k = 1 + 25 / (z * n)
    travel = { edges: [{ a: base, b: { x: base.x + delta.x * k, y: base.y + delta.y * k } }] }
    p = { x: base.x + delta.x, y: base.y + delta.y }
  }
  return findSnap(targets, p, z, { touch: keys.pointerType === 'touch', previous, travel })
}

export function gripMagnet(
  h: Handle,
  others: Handle[],
  z: number,
  read: (parts: Set<string>, detail?: number) => Boundary[],
) {
  const all = others.length ? [h, ...others.filter((o) => o !== h)] : [h]
  const parts = new Set(
    all.flatMap((item) => {
      const pin = item.visual?.kind === 'mapGrip' ? item.visual.pinKey : undefined
      return pin || item.focus || []
    }),
  )
  let targets: Boundary[] | undefined
  let previous: Snap | undefined
  return (dx: number, dy: number, e: PointKeys) => {
    targets ??= read(parts, h.visual?.kind === 'mapGrip' ? h.visual.detail : undefined)
    let best: { dx: number; dy: number; snap: Snap } | undefined
    for (const handle of all) {
      const g = handle.visual
      // The position handle for a labelled ellipse is offset from its geographic centre.
      const origin = g?.kind === 'mapGrip' && g.pinKey ? { x: handle.x + g.dx, y: handle.y + g.dy } : handle
      const base =
        g?.kind === 'lineEnd'
          ? { x: handle.x + g.dx, y: handle.y + g.dy }
          : g?.kind === 'curveKnot' || g?.kind === 'mapGrip'
            ? origin
            : undefined
      if (e.shiftKey && !base) continue
      const snap = pointMagnet(
        targets,
        { x: origin.x + dx, y: origin.y + dy },
        z,
        e,
        previous,
        base,
        g?.kind === 'lineEnd' ? 45 : 90,
      )
      if (!snap) continue
      if (
        best &&
        (best.snap.kind === 'intersection'
          ? snap.kind !== 'intersection' || snap.distance >= best.snap.distance
          : snap.kind !== 'intersection' && snap.distance >= best.snap.distance)
      )
        continue
      best = { dx: snap.at.x - origin.x, dy: snap.at.y - origin.y, snap }
    }
    previous = best?.snap
    return best
  }
}
