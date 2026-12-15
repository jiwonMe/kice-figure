import { hasColumns, type InkKind, type InkPattern } from '../../src/drawing/pattern-motifs'
import { minimumMapPitch } from '../../src/maps/map-patterns'
import { fontOf, mapRound } from '../../src/maps/map-edit'
import type { MapObject } from '../../src/maps/map-places'

/** Both inspectors must respect the same minimum pitch as the print renderer. */
export function patternControls(
  m: MapObject,
  p: InkPattern | undefined,
  apply: (pattern?: InkPattern, key?: string) => void,
) {
  const r = Math.hypot(m.width, m.height) / 2
  const min = (kind: InkKind, style?: InkPattern) => minimumMapPitch(kind, r, style)
  function pick(kind?: InkKind) {
    if (!kind) return apply()
    if (kind === p?.kind) return
    const u = fontOf(m) / 18
    const dots = kind === 'dots' || kind === 'grain'
    const spacing = Math.max(min(kind), mapRound((kind === 'tile' ? 24 : dots ? 5 : 7) * u))
    apply({ kind, spacing, size: mapRound(Math.max(0.1, (dots ? 0.8 : 1) * u)), color: p?.color ?? '#111111' })
  }
  function change(field: keyof InkPattern, n: number, key?: string) {
    if (!p) return
    const next = { ...p, [field]: n }
    const limit = min(next.kind, next)
    next.spacing = Math.max(next.spacing, limit)
    if (next.pitch && hasColumns(next.kind)) next.pitch = Math.max(next.pitch, limit)
    apply(next, key)
  }

  return { r, min, pick, change }
}
