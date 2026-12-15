import { insideFrame } from '../../src/maps/enlargement-frame'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { detailMap, overviewMap } from '../../src/maps/world-enlargement'
import { pinIndex, mapItems, type MapItem } from '../../src/maps/map-labels'
import { onGlobe } from '../../src/maps/world-projection'
import type { WorldMapMark } from '../../src/maps/world-types'
import type { MapMark } from './map-preview'

export function overviewItems(m: MapMark, original: MapItem[]) {
  if (m.type !== 'worldMap' || !m.enlargements?.length || coordinateGrid(m)) return original
  return [
    ...original.filter((q) => !q.pin),
    ...mapItems(overviewMap(m), []).filter(
      ({ pin }) =>
        pin?.symbol !== 'none' ||
        pin.area ||
        pin.label ||
        pin.card ||
        pin.placeLabel ||
        pin.readout ||
        pin.pie ||
        pin.windRose,
    ),
  ]
}
export function detailItems(m: WorldMapMark, i: number) {
  const q = m.enlargements?.[i]
  if (!q || coordinateGrid(m) || !onGlobe(m, q.lon, q.lat)) return []
  return mapItems(detailMap(m, q), [])
    .map((t) => ({ ...t, x: t.x + q.x, y: t.y + q.y }))
    .filter((t) => insideFrame(q, t))
}
export function detailLabel(m: MapMark, key: string) {
  if (m.type !== 'worldMap') return
  const [, index, ...tail] = key.split(':')
  const item = detailItems(m, Number(index)).find((t) => t.id === tail.join(':'))
  if (!item || m.enlargements?.[Number(index)]?.labels !== 'overview') return item
  const original = m.pins?.[pinIndex(item.id)]
  return original
    ? { ...item, pin: original, row: { ...item.row, label: original.label, card: original.card } }
    : item
}
