import { useState } from 'react'
import {
  appendSites,
  captureSite,
  gap,
  snapSite,
  traceRoute,
  type DraftSite,
  type RoutePoint,
  type RouteStyle,
} from '../../../src/maps/routes/draw'
import { projectSites } from '../../../src/maps/routes/path'
import type { MapObject } from '../../../src/maps/map-places'
import { maxWaypoints } from '../../../src/maps/world-types'
import type { MapPoint } from '../../../src/maps/map-edit'

type History = { sites: DraftSite[]; undone: DraftSite[] }
const empty: History = { sites: [], undone: [] }
type Key = { shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean }
export function useRoadPen(m: MapObject, notify: (message: string) => void, accept: (m: MapObject) => void) {
  const [history, record] = useState<History>(empty)
  const [style, paint] = useState<RouteStyle>({
    mode: m.type === 'koreaMap' ? 'curve' : 'greatCircle',
    strokeWidth: 2,
  })
  const { sites, undone } = history
  const points = sites.length ? projectSites(m, sites) : []
  const last = points.at(-1)
  function step(redo = false) {
    if (redo ? !undone.length : !sites.length) return false
    record(
      redo
        ? { sites: [...sites, undone.at(-1)!], undone: undone.slice(0, -1) }
        : { sites: sites.slice(0, -1), undone: [...undone, sites.at(-1)!] },
    )
    notify('')
    return true
  }
  function begin(pin?: number) {
    const p = pin != null ? m.pins?.[pin] : null
    record(p ? { sites: [{ lon: p.lon, lat: p.lat, pin }], undone: [] } : empty)
  }
  function snap(p: MapPoint, u: number, e: Key) {
    const q = snapSite(m, p, e.ctrlKey || e.metaKey ? 0 : 9 * u, last, e.shiftKey)
    return e.altKey ? { ...q, corner: true } : q
  }
  function complete(draft: DraftSite[] = sites) {
    const next = appendSites(m, draft, style)
    if (next === m) {
      notify(
        draft.length < 2
          ? '출발점과 도착점을 차례로 찍으세요.'
          : '두 끝점이 겹칩니다. Ctrl이나 ⌘를 누르면 자동 연결을 끌 수 있습니다.',
      )
      return false
    }
    record(empty)
    accept(next)
    return true
  }
  function add(q: RoutePoint, u: number) {
    if (last && gap(q, last) < 2.4 * u) {
      return
    }
    if (sites.length >= maxWaypoints + 2) return notify('경유점이 500개입니다. 이 노선을 끝낸 뒤 이어서 그리세요.')
    const p = captureSite(m, q)
    if (!p) return notify('지도 안을 눌러 지점을 추가하세요.')
    notify('')
    record({ sites: [...sites, p], undone: [] })
  }
  function stroke(ink: RoutePoint[], u: number) {
    const path = traceRoute(ink, u)
    const draft = sites.slice()
    if (last && gap(path[0], last) < 4 * u) path.shift()
    if (draft.length + path.length > maxWaypoints + 2)
      return notify('한 노선의 경유점은 500개까지입니다. 구간을 나눠 그리세요.')
    for (const q of path) {
      const p = captureSite(m, q)
      if (!p) return notify('지도 밖으로 나간 획입니다. 지도 안에서 다시 그리세요.')
      const prev = draft.at(-1)
      if (prev?.lon === p.lon && prev.lat === p.lat) continue
      draft.push(p)
    }
    complete(draft)
  }
  return {
    style,
    patch: (patch: RouteStyle) => paint({ ...style, ...patch }),
    sites,
    points,
    step,
    canRedo: !!undone.length,
    begin,
    snap,
    complete,
    add,
    stroke,
    preview: () => appendSites(m, sites, style),
  }
}
