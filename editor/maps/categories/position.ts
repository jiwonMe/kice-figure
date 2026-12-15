import { placeCategoryKey } from '../../../src/maps/categories/placement'
import type { MapCategories } from '../../../src/maps/categories/model'
import { mapItems, type MapBox } from '../../../src/maps/map-labels'
import type { MapObject } from '../../../src/maps/map-places'
import { rowsOf } from '../../../src/maps/map-edit'
import { worldPaths } from '../../../src/maps/world-map'

export type Footprint = { id: string; d: string; x: number; y: number }

/** A country centroid can lie far away from its coast. Sample the actual
 * projected land once when arranging a key, then score each candidate in O(1).
 * No bitmap enters the saved figure or the print renderer. */
function regionCover(m: MapObject, paths: Footprint[]) {
  if (!paths.length || typeof Path2D === 'undefined') return
  const scale = Math.min(1, 208 / Math.max(1, m.width, m.height))
  const canvas = document.createElement('canvas')
  const w = (canvas.width = Math.ceil(m.width * scale))
  const h = (canvas.height = Math.ceil(m.height * scale))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx || w < 1 || h < 1) return
  ctx.scale(scale, scale)
  const marked = new Set(
    rowsOf(m)
      .filter((r) => r.fill || r.value != null || r.pattern || r.category)
      .map((r) => r.id),
  )
  // Include surrounding countries when only some have subdivision lines.
  if (
    m.type === 'worldMap' &&
    m.divisions &&
    !m.divisions.isolate &&
    (m.divisions.country !== 'world' || m.divisions.countries?.length)
  ) {
    ctx.fillStyle = '#0006'
    for (const p of worldPaths({ ...m, divisions: undefined })) ctx.fill(new Path2D(p.d))
  }
  for (const p of paths) {
    ctx.fillStyle = marked.has(p.id) ? '#000' : '#0009'
    ctx.fill(new Path2D(p.d))
  }
  const bits = ctx.getImageData(0, 0, w, h).data
  const stride = w + 1
  const integral = new Uint32Array(stride * (h + 1))
  for (let y = 0; y < h; y++) {
    let sum = 0
    for (let x = 0; x < w; x++) {
      sum += bits[(y * w + x) * 4 + 3]
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + sum
    }
  }
  const at = (x: number, y: number) => integral[y * stride + x]
  const clamp = (n: number, max: number) => Math.min(max, Math.max(0, Math.round(n * scale)))
  return (b: MapBox) => {
    const x = clamp(b.x, w),
      y = clamp(b.y, h)
    const right = clamp(b.x + b.width, w),
      bottom = clamp(b.y + b.height, h)
    return (
      (at(right, bottom) + at(x, y) - at(x, bottom) - at(right, y)) / 255 / Math.max(1, (right - x) * (bottom - y))
    )
  }
}

export function positionCategoryKey(m: MapObject, set: MapCategories, paths: Footprint[]) {
  const items = mapItems(m, paths)
  return placeCategoryKey(m, set, items, regionCover(m, paths))
}
