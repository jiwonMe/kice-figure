import { borderPaths, type WorldMapMark } from '../../../src/maps/world-map'
import type { ProjectedEdge } from '../../../src/maps/boundaries/network'
import { detailMap } from '../../../src/maps/world-enlargement'
import { cornerOf } from '../../../src/maps/enlargement-frame'
import { onGlobe } from '../../../src/maps/world-projection'

type Frame = { x: number; y: number; width: number; height: number; radius: number; edges: ProjectedEdge[] }
export function boundaryFrames(m: WorldMapMark): Frame[] {
  const all: Frame[] = [{ x: 0, y: 0, width: m.width, height: m.height, radius: 0, edges: borderPaths(m) }]
  for (const q of m.enlargements ?? []) {
    if (!onGlobe(m, q.lon, q.lat)) continue
    const detail = detailMap(m, q)
    all.push({ x: q.x, y: q.y, width: q.width, height: q.height, radius: cornerOf(q), edges: borderPaths(detail) })
  }
  return all
}
