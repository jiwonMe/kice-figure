import { insertSite, setCorners, setRoute, type RouteSelection } from '../../../src/maps/routes/edit'
import { projectSites, visibleSite } from '../../../src/maps/routes/path'
import type { Studio } from '../useMapStudio'
import { inBox, type MapTarget } from '../../../src/maps/map-drag'
import type { MapObject } from '../../../src/maps/map-places'
import type { MapPoint } from '../../../src/maps/map-edit'
import type { MapBox } from '../../../src/maps/map-labels'
import { pickedSites } from './routeActions'

export const routePart = ({ part }: MapTarget) =>
  part === 'road' || part === 'waypoint' || part === 'routeWidth' || part === 'trackGap'
type Drag = { start: MapObject; target: MapTarget; at: MapPoint; add: boolean; road?: RouteSelection }
export function prepareRoute(s: Studio, g: Drag, z: number) {
  const t = g.target,
    index = Number(t.id)
  const route = g.start.routes?.[index]
  if (!route) return false
  if (t.part === 'road') {
    const added = insertSite(g.start, route, g.at)
    if (!added) return false
    g.start = setRoute(g.start, index, added.route)
    t.tip = added.index
    t.part = 'waypoint'
  }
  if (t.part === 'waypoint') {
    g.road = pickedSites(s.road.pick, index, t.tip, g.add, true)
    t.sites = g.road.points
  } else {
    t.scale = z
    g.road = s.road.index === index ? s.road.pick : { route: index, points: [] }
  }
  if (g.road) s.select([], g.road)
  return true
}
export function clickRoute(s: Studio, t: MapTarget, multi: boolean, alt: boolean) {
  const index = Number(t.id)
  if (t.part === 'routeWidth' || t.part === 'trackGap') return
  const selection = pickedSites(s.road.pick, index, t.tip, multi)
  const r = s.m.routes?.[index],
    p = t.tip != null ? r?.via?.[t.tip - 1] : undefined
  if (r && t.tip != null && alt && p) {
    const next = setRoute(s.m, index, setCorners(r, [t.tip], !p.corner))
    s.change(next, [], undefined, { route: index, points: [t.tip] })
    return
  }
  s.select([], selection)
}
export function selectSitesInBox(s: Studio, b: MapBox, add: boolean) {
  if (!s.road.row) return false
  const points = projectSites(s.m, s.road.sites).flatMap((p, i) =>
    inBox(p, b) && visibleSite(s.m, s.road.sites[i], p) ? [i] : [],
  )
  if (!points.length) return false
  s.road.focus(s.road.index, add ? [...new Set([...s.road.points, ...points])] : points)
  return true
}
