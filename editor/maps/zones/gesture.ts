import type { Studio } from '../useMapStudio'
import { inBox, type MapTarget } from '../../../src/maps/map-drag'
import type { MapObject } from '../../../src/maps/map-places'
import type { MapPoint } from '../../../src/maps/map-edit'
import type { MapBox } from '../../../src/maps/map-labels'
import { insertVertex, moveZones, pickedZone, type ZoneSelection } from '../../../src/maps/zones/edit'
import { dragZoneGauge } from '../../../src/maps/zones/gauge'
import type { Snap } from '../../../src/graphics/snap/pick'
import { projectSites, visibleSite } from '../../../src/maps/routes/path'

type Drag = {
  start: MapObject
  target: MapTarget
  at: MapPoint
  add: boolean
  zone?: ZoneSelection
  contact?: Snap
}
export const zonePart = (p: MapTarget) => p.part.startsWith('zone')
export function prepareZone(s: Studio, g: Drag, z: number) {
  const t = g.target,
    i = Number(t.id)
  if (!g.start.zones?.[i]) return false
  t.scale = z
  if (t.part === 'zoneEdge') {
    const hit = insertVertex(g.start, i, g.at)
    if (!hit) return false
    g.start = hit.next
    t.tip = hit.pick.points[0]
    t.part = 'zoneNode'
    g.zone = hit.pick
    return true
  }
  g.zone = t.part === 'zoneInk' ? s.zone.pick : pickedZone(s.zone.pick, i, t.tip, g.add, true)
  if (g.zone) s.select([], undefined, g.zone)
  return !!g.zone
}
export function dragZone(s: Studio, g: Drag, p: MapPoint, shift: boolean, alt: boolean, free: boolean) {
  const pick = g.zone!,
    t = g.target,
    z = t.scale ?? 1
  if (t.part === 'zoneInk' && t.normal) return dragZoneGauge(g.start, pick, t.normal, g.at, p, z, shift, alt)
  let dx = p.x - g.at.x,
    dy = p.y - g.at.y
  if (shift) {
    if (Math.abs(dx) > Math.abs(dy)) dy = 0
    else dx = 0
  }
  g.contact = undefined
  if (!free && t.tip != null) {
    const site = g.start.zones?.[pick.zone].vertices[t.tip]
    if (site) {
      const [v] = projectSites(g.start, [site])
      const snap = s.magnets({ x: v.x + dx, y: v.y + dy }, z, pick.zone, shift ? v : undefined)
      if (snap) {
        g.contact = snap
        dx = snap.at.x - v.x
        dy = snap.at.y - v.y
      }
    }
  }
  return moveZones(g.start, pick, { x: dx, y: dy })
}
export function selectZoneBox(s: Studio, b: MapBox, add: boolean) {
  const z = s.zone.row
  if (!z) return false
  const points = projectSites(s.m, z.vertices).flatMap((p, i) =>
    inBox(p, b) && visibleSite(s.m, z.vertices[i], p) ? [i] : [],
  )
  if (!points.length) return false
  s.zone.focus(s.zone.index, add ? [...new Set([...s.zone.points, ...points])] : points)
  return true
}
