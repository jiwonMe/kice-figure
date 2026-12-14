import type { Handle } from '../canvas/gizmo'

/** Large pointer targets overlap at crossings. Prefer the closest printed
 * observation, and the active series only when two marks share a position. */
export function comboPointAt(
  handles: Handle[],
  fallback: number,
  focus: string | undefined,
  z: number,
  x: number,
  y: number,
) {
  const h = handles[fallback]
  if (h?.visual?.kind !== 'comboNode') return fallback
  const series = /^(?:series|value):(\d+)/.exec(focus ?? '')?.[1]
  const priority = (v: Handle) =>
    v.focus === focus ? 2 : series !== undefined && v.focus?.startsWith('value:' + series + ':') ? 1 : 0
  let index = fallback
  let distance = Math.hypot(h.x * z - x, h.y * z - y)
  for (let i = 0; i < handles.length; i++) {
    const p = handles[i]
    if (p.visual?.kind !== 'comboNode') continue
    const d = Math.hypot(p.x * z - x, p.y * z - y)
    if (d < distance - 0.01 || (Math.abs(d - distance) <= 0.01 && priority(p) > priority(handles[index]))) {
      index = i
      distance = d
    }
  }
  return index
}
