import type { Handle } from '../../canvas/gizmo'
/** Multiple narrow contours share the same 11 screen pixel hit area. */
export function pickContour(handles: Handle[], fallback: number, z: number, x: number, y: number) {
  let best = Infinity,
    index = fallback
  for (const [i, h] of handles.entries()) {
    const s = h.visual
    if (s?.kind !== 'isoTrace') continue
    const d = s.nearest({ x: x / z - h.x + s.x, y: y / z - h.y + s.y }).distance
    if (d < best) {
      best = d
      index = i
    }
  }
  return index
}
