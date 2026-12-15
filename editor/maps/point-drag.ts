import type { Snap } from '../../src/graphics/snap/pick'
import { dragMap, type MapTarget } from '../../src/maps/map-drag'
import type { MapPoint } from '../../src/maps/map-edit'
import { pinIndex } from '../../src/maps/map-labels'
import type { MapObject } from '../../src/maps/map-places'
import { mapWindow } from '../../src/maps/point-snap'
import type { RouteSelection } from '../../src/maps/routes/edit'
import { projectSites, routeSites } from '../../src/maps/routes/path'
import { moveZones, type ZoneSelection } from '../../src/maps/zones/edit'
import { dragZoneGauge } from '../../src/maps/zones/gauge'
import type { Studio } from './useMapStudio'

type Anchor = { origin: MapPoint; moving: Set<string> }
type Drag = {
  at: MapPoint
  start: MapObject
  target: MapTarget
  ids: string[]
  road?: RouteSelection
  zone?: ZoneSelection
  anchor?: Anchor
  contact?: Snap
  touch: boolean
}
type Modifiers = { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }
export function mapSample(p: MapPoint, e: Modifiers) {
  return { p, shift: e.shiftKey, alt: e.altKey, free: e.ctrlKey || e.metaKey }
}

// Use the centre of the actual grip, even for an off-centre mouse down
// and a vertex inserted along a curve. Keep this origin stable across previews.
function anchorFor({ start: m, target: t, ids, road, zone }: Drag): Anchor | undefined {
  const moving = new Set<string>()
  let site
  if (t.part === 'zoneNode' && zone && t.tip != null) {
    site = m.zones?.[zone.zone]?.vertices[t.tip]
    moving.add('zone:' + zone.zone)
  } else if (t.part === 'waypoint' && road && t.tip != null) {
    const r = m.routes?.[road.route]
    if (!r) return
    const sites = routeSites(m, r)
    site = sites[t.tip]
    moving.add('road:' + road.route)
    if (road.points.includes(0)) moving.add('pin:' + r.from)
    if (road.points.includes(sites.length - 1)) moving.add('pin:' + r.to)
  } else if (t.part === 'point') {
    site = m.pins?.[pinIndex(t.id)]
    for (const id of ids.includes(t.id) ? ids : [t.id]) if (pinIndex(id) >= 0) moving.add(id)
  }
  if (!site) return
  const { map, x, y } = mapWindow(m, t.detail)
  const [v] = projectSites(map, [site])
  return { origin: { x: v.x + x, y: v.y + y }, moving }
}

export function moveOnMap(
  s: Studio,
  g: Drag,
  scale: number,
  { p, shift, alt, free }: ReturnType<typeof mapSample>,
) {
  const { target: t, start, at } = g
  if (g.zone && t.part === 'zoneInk' && t.normal)
    return dragZoneGauge(start, g.zone, t.normal, at, p, scale, shift, alt)
  const previous = g.contact
  g.contact = undefined
  if (s.magnetic && !free) {
    const anchor = (g.anchor ??= anchorFor(g))
    if (anchor) {
      const { origin, moving } = anchor
      let dx = p.x - at.x,
        dy = p.y - at.y
      if (shift) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0
        else dx = 0
      }
      const snap = s.magnets({ x: origin.x + dx, y: origin.y + dy }, scale, {
        moving,
        detail: t.detail,
        axis: shift ? origin : undefined,
        touch: g.touch,
        previous,
      })
      if (snap) {
        p = { x: at.x + snap.at.x - origin.x, y: at.y + snap.at.y - origin.y }
        g.contact = snap
      }
    }
  }
  const map = g.zone
    ? moveZones(start, g.zone, { x: p.x - at.x, y: p.y - at.y }, shift)
    : dragMap(
        start,
        t,
        at,
        p,
        g.ids,
        shift,
        alt || ((t.part === 'graticule' || t.part === 'graticuleAngle') && free),
      )
  if (map === start) g.contact = undefined
  return map
}
