import { t } from '../../../src/i18n/index'
import { asDrawnBoundary } from '../../../src/maps/boundaries/drawn'
import {
  branchRoute,
  insertSite,
  internalSites,
  moveSites,
  removeRoute,
  reverseRoute,
  routeSelection,
  setCorners,
  setRoute,
  withoutSites,
  type RouteSelection,
} from '../../../src/maps/routes/edit'
import { routeSites } from '../../../src/maps/routes/path'
import type { MapObject } from '../../../src/maps/map-places'
import type { MapPoint } from '../../../src/maps/map-edit'
import type { MapRoute, RouteWaypoint } from '../../../src/maps/world-types'

type Props = {
  m: MapObject
  selected?: RouteSelection
  select: (ids: string[], selection?: RouteSelection) => void
  change: (m: MapObject, ids: string[], key?: string, selection?: RouteSelection) => void
  notify: (message: string) => void
}
export function pickedSites(
  selection: RouteSelection | undefined,
  route: number,
  site?: number,
  toggle = false,
  drag = false,
): RouteSelection {
  const prior = selection?.route === route ? selection.points : []
  if (site == null) return { route, points: [] }
  if (drag && prior.includes(site)) return { route, points: prior }
  return {
    route,
    points: !toggle ? [site] : prior.includes(site) ? prior.filter((i) => i !== site) : [...prior, site],
  }
}
export function routeActions({ m, selected, select, change, notify }: Props) {
  const pick = routeSelection(m, selected),
    index = pick?.route ?? -1
  const row = m.routes?.[index]
  const sites = row ? routeSites(m, row) : []
  const points = pick?.points ?? []
  const inner = row ? internalSites(row, points) : []
  const corner = inner.length > 0 && inner.every((i) => sites[i].corner)
  function focus(route: number, points: number[] = []) {
    select([], { route, points })
  }
  function update(route: MapRoute, which = points, key?: string) {
    change(setRoute(m, index, route), [], key && 'route-' + index + '-' + key, { route: index, points: which })
  }
  function patch(fields: Partial<MapRoute>, key?: string) {
    if (row) update({ ...row, ...fields }, points, key)
  }
  function at(i: number, fields: Partial<Pick<RouteWaypoint, 'lon' | 'lat'>>, key?: string) {
    if (!row || !sites[i]) return
    const pin = i === 0 ? row.from : i === sites.length - 1 ? row.to : undefined
    const p = { ...sites[i], ...fields }
    if (Math.abs(p.lon) > 180 || Math.abs(p.lat) > 90 || !Number.isFinite(p.lon + p.lat)) return
    if (pin != null) {
      const pins = m.pins!.with(pin, { ...m.pins![pin], ...fields })
      change({ ...m, pins }, [], key && 'route-pin-' + pin + '-' + key, pick)
    } else if (row.via) patch({ via: row.via.with(i - 1, p) }, key && i + '-' + key)
  }
  function toggleCorner() {
    if (row && inner.length) update(setCorners(row, inner, !corner))
  }
  function branch() {
    if (inner.length !== 1) return
    const result = branchRoute(m, index, inner[0])
    if (!result) return
    change(result.map, ['pin:' + result.pin])
    notify(t('두 구간이 같은 분기점을 공유합니다. 노선을 그릴 때 이 점에 끝을 붙일 수 있습니다.'))
  }
  function reverse() {
    if (row)
      update(
        reverseRoute(row),
        points.map((i) => sites.length - 1 - i),
      )
  }
  function remove(all = false) {
    if (!row) return
    if (!points.length || all) change(removeRoute(m, index), [])
    else if (inner.length) update(withoutSites(row, inner), [])
    else notify(t('출발점과 도착점은 노선을 유지한 채 옮길 수 있습니다. 전체를 지우려면 노선 삭제를 누르세요.'))
  }
  function nudge(dx: number, dy: number) {
    if (!pick || !points.length) return
    const next = moveSites(m, pick, { x: dx, y: dy })
    change(next, [], 'nudge-route-' + index + '-' + points.join(','), pick)
  }
  function insert(index: number, q: MapPoint, corner = false) {
    const r = m.routes?.[index]
    const added = r && insertSite(m, r, q, corner)
    if (!added) return notify(t('이 구간에는 경유점을 추가할 수 없습니다.'))
    change(setRoute(m, index, added.route), [], undefined, { route: index, points: [added.index] })
  }
  function selectAll() {
    focus(index, sites.map((_, i) => i).slice(1, -1))
  }
  return {
    pick,
    index,
    row,
    sites,
    points,
    inner,
    corner,
    focus,
    at,
    patch,
    boundary: (land: boolean) => {
      if (row) update(asDrawnBoundary(row, land ? 'land' : undefined))
    },
    reverse,
    toggleCorner,
    branch,
    remove,
    nudge,
    insert,
    selectAll,
  }
}
