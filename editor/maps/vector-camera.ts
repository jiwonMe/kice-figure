import type { Mark } from 'vega'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { hasDrawnBoundary } from '../../src/maps/boundaries/drawn'
import { koreaCamera } from '../../src/maps/korea-geography'
import { koreaMap, koreaForeground } from '../../src/maps/korea-map'
import { regionLabel, type MapRegion } from '../../src/maps/map-regions'
import { worldMap, worldForeground } from '../../src/maps/world-map'
import { ovalProjection, radial } from '../../src/maps/world-projection'
import type { MapMark } from './map-preview'

// Panning a cylindrical projection is a translation with longitude wrap.
// A globe or oval instead has one movable silhouette and no repeats.
export const cylindrical = (m: MapMark) => m.type === 'worldMap' && !radial(m) && !ovalProjection(m)

// Insets, leaders tied to polygon edges and artwork interleaved with the
// shoreline need the full compiler. Fixed-size labels have their own pass.
export function canTrack(m: MapMark) {
  if (m.pins?.some(p => p.area?.underlay) || m.zones?.length || hasDrawnBoundary(m)) return false
  if (m.type === 'worldMap') {
    if (coordinateGrid(m) || m.seam || m.divisions || m.enlargements?.length ||
        m.projection === 'conic' || (cylindrical(m) && m.offsetX)) return false
  } else if (m.insets?.length || m.lenses?.length || m.districtView) return false
  const regions = m.type === 'worldMap' ? m.countries : m.regions
  return !m.categories?.groups.some(g => g.pattern) &&
    !regions?.some(r => r.card || r.leaderOnly || r.leaderHub || r.pattern ||
      (r.leader && (r.leaderStyle === 'fork' || r.leaderTips?.[0])))
}

// A change to a label or its offset leaves the painted polygons intact.
const painted = (r: MapRegion) => r.fill !== undefined || r.value !== undefined || r.category !== undefined
function fills(rows?: MapRegion[]) {
  return rows?.filter(painted).map(({ id, fill, value, category }) => ({ id, fill, value, category }))
}
function sameFills(a: MapRegion[] = [], b: MapRegion[] = []) {
  if (a === b) return true
  const before = a.filter(painted), after = b.filter(painted)
  return before.length === after.length && before.every((r, i) => {
    const next = after[i]
    return r.id === next.id && r.fill === next.fill && r.value === next.value && r.category === next.category
  })
}

type Camera = { x: number; y: number; scale: number }
export type Sheet = {
  original: MapMark
  source: MapMark
  ink: Mark[]
  paper: Mark[]
  wrap: boolean
}
// Pass a projection to the next layout effect without retaining a copy of
// every coastline in the studio's undo history.
const prepared = new WeakMap<MapMark, Sheet>()
export function prepareSheet(map: MapMark, sheet: Sheet) {
  prepared.set(map, { ...sheet, original: map })
}

const movable = new Set([
  'x', 'y', 'centralMeridian', 'equator', 'offsetX', 'view', 'scale', 'scaleBar',
  'pins', 'routes', 'pinScale', 'windStyle', 'pieStyle', 'graticules', 'grid', 'equatorLabel',
  'equatorSide', 'frameStyle', 'frame', 'frameWidth', 'fontSize',
])
export function sameTerrain(a: MapMark, b: MapMark) {
  if (a === b) return true
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if ((key === 'countries' || key === 'regions') && sameFills(Reflect.get(a, key), Reflect.get(b, key))) continue
    if (!movable.has(key) && Reflect.get(a, key) !== Reflect.get(b, key)) return false
  }
  return true
}

// Compile the base map with a margin at the original scale and tolerance.
// Panning within it only changes a transform. A whole cylindrical world can
// wrap using two SVG <use> instances of the same full-resolution coastline.
export function vectorSheet(m: MapMark): Sheet {
  const ready = prepared.get(m)
  if (ready) {
    prepared.delete(m)
    return ready
  }
  const height = m.height * 3
  const width = m.type === 'worldMap' && cylindrical(m) ? Math.min(m.width * 3, m.scale * 360) : m.width * 3
  const common = {
    width, height, scaleBar: undefined, pins: undefined, routes: undefined, pinScale: undefined,
    pieStyle: undefined, windStyle: undefined,
    classes: m.classes && { ...m.classes, legend: undefined },
    categories: m.categories && { ...m.categories, legend: undefined },
  }
  const paper: Mark[] = []
  let source: MapMark
  if (m.type === 'worldMap') {
    source = {
      ...m, ...common, countries: fills(m.countries),
      equator: m.equator + m.height, equatorLabel: false, graticules: undefined, grid: undefined,
      // A polygon clipped at the original date line would show a straight
      // stroke across Greenland. Use the shoreline mesh instead.
      coastStyle: cylindrical(m) ? m.coastStyle ?? {} : m.coastStyle,
      frameStyle: undefined, frame: false,
    }
  } else {
    const { view } = koreaCamera(m)
    source = { ...m, ...common, regions: fills(m.regions), view: { ...view, km: view.km * 3 }, frameWidth: undefined }
  }
  const ink = (source.type === 'worldMap' ? worldMap(source) : koreaMap(source)).marks ?? []
  if (cylindrical(source)) {
    const water = ink.shift()!
    const size = water.encode!.update as Record<string, unknown>
    size.width = { value: m.width }
    size.height = { value: m.height }
    paper.push(water)
  }
  const wrap = source.type === 'worldMap' && cylindrical(source) && width === source.scale * 360
  return { original: m, source, ink, paper, wrap }
}

export function cameraPosition(from: MapMark, m: MapMark): Camera | undefined {
  if (m.type === 'worldMap' && from.type === 'worldMap') {
    const scale = m.scale / from.scale
    const lon = ((from.centralMeridian - m.centralMeridian + 540) % 360) - 180
    if (lon && !cylindrical(m)) return
    return {
      x: m.width / 2 + (m.offsetX ?? 0) + lon * m.scale - (from.width / 2 + (from.offsetX ?? 0)) * scale,
      y: m.equator - from.equator * scale,
      scale,
    }
  }
  if (m.type === 'koreaMap' && from.type === 'koreaMap') {
    const current = koreaCamera(m), previous = koreaCamera(from)
    if (current.view.rotation !== previous.view.rotation) return
    const scale = current.scale / previous.scale
    const [x, y] = previous.transform([current.view.east, current.view.north])!
    return { x: m.width / 2 - x * scale, y: m.height / 2 - y * scale, scale }
  }
}

export function covers(sheet: Sheet, m: MapMark, { x, y, scale }: Camera) {
  return y <= 0 && y + sheet.source.height * scale >= m.height &&
    (sheet.wrap || (x <= 0 && x + sheet.source.width * scale >= m.width))
}

export type Anchor = { id: string; x: number; y: number }
// Reuse the exact hit-region centroids from the studio. While panning, move
// their anchors with the terrain but keep lettering and symbols at print size.
// The new hit regions replace the anchors when projection finishes.
function regionMarks(m: MapMark, origin: MapMark, paths: Anchor[]): Mark[] {
  const rows = m.type === 'worldMap' ? m.countries : m.regions
  if (!rows?.some(r => r.label || r.radius)) return []
  const transform = origin !== m && cameraPosition(origin, m)
  const period = m.type === 'worldMap' && cylindrical(m) ? 360 * m.scale : 0
  const labels: Mark[] = []
  function add(row: MapRegion, p: Anchor) {
    if (!row.label && !row.radius) return
    let { x, y } = p
    if (transform) {
      x = transform.x + x * transform.scale
      y = transform.y + y * transform.scale
      if (period) x -= Math.round((x - m.width / 2) / period) * period
    }
    if (x < 0 || x > m.width || y < 0 || y > m.height) return
    labels.push(...regionLabel(row, x, y, m.fontSize ?? (m.type === 'worldMap' ? 24 : 18)))
  }
  // Match the two compilers' stacking order, even where labels overlap.
  if (m.type === 'worldMap') {
    const anchors = new Map(paths.map(p => [p.id, p]))
    for (const r of rows) {
      const p = anchors.get(r.id)
      if (p) add(r, p)
    }
  } else {
    const byId = new Map(rows.map(r => [r.id, r]))
    for (const p of paths) {
      const r = byId.get(p.id)
      if (r) add(r, p)
    }
  }
  return labels
}

export function frameMarks(m: MapMark, origin: MapMark, paths: Anchor[]) {
  const labels = regionMarks(m, origin, paths)
  if (m.type === 'koreaMap') return { clip: false, marks: koreaForeground(m, labels) }
  const layer = worldForeground(m, labels)
  return { clip: layer.clip, marks: layer.marks ?? [] }
}
