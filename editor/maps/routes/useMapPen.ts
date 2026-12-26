import { t } from '../../../src/i18n/index'
import { defaultBoundary } from '../../../src/maps/boundaries/drawn'
import type { MapRoute } from '../../../src/maps/world-types'
import { useState } from 'react'
import { detailAt, fromDetail } from '../../../src/maps/world-enlargement'
import type { mapMagnets } from '../../../src/maps/point-snap'
import { appendZone, type ZoneStyle } from '../../../src/maps/zones/edit'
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
type Key = { shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean; pointerType?: string }
export function useMapPen(
  m: MapObject,
  zone: boolean,
  magnetic: boolean,
  magnets: ReturnType<typeof mapMagnets>,
  notify: (message: string) => void,
  accept: (m: MapObject) => void,
) {
  const [history, record] = useState<History>(empty)
  const [route, paint] = useState<RouteStyle>({
    mode: m.type === 'koreaMap' ? 'curve' : 'greatCircle',
    strokeWidth: 2,
  })
  const [border, line] = useState<RouteStyle>(defaultBoundary)
  const [drawingBorder, setDrawingBorder] = useState(false)
  const style = drawingBorder ? border : route
  function chooseBrush(next: boolean | MapRoute) {
    setDrawingBorder(!!next)
    if (typeof next === 'object') {
      const { from, to, via, bend, ...brush } = next
      line(brush)
    }
  }
  const [wash, area] = useState<ZoneStyle>({ fill: '#999999', mode: 'curve' })
  const { sites, undone } = history
  const minimum = zone ? 3 : 2
  const limit = zone ? maxWaypoints : maxWaypoints + 2
  const preview = (draft = sites) => (zone ? appendZone(m, draft, wash) : appendSites(m, draft, style))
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
  function begin(pin?: number, reuse?: ZoneStyle) {
    if (reuse) area(reuse)
    const p = pin != null ? m.pins?.[pin] : null
    record(p ? { sites: [{ lon: p.lon, lat: p.lat, pin }], undone: [] } : empty)
  }
  function snap(p: MapPoint, u: number, e: Key) {
    const detail = m.type === 'worldMap' ? detailAt(m, p) : -1
    const panel = m.type === 'worldMap' ? m.enlargements?.[detail] : undefined
    const plain = (point: MapPoint) => (panel && m.type === 'worldMap' ? fromDetail(m, panel, point) : point)
    const ground = plain(p),
      zoom = panel?.zoom ?? 1
    const paper = (point: MapPoint) =>
      panel ? { x: p.x + (point.x - ground.x) * zoom, y: p.y + (point.y - ground.y) * zoom } : point
    const free = e.ctrlKey || e.metaKey
    const unit = u / zoom
    if (zone && sites.length >= 3 && !free && gap(ground, points[0]) <= 10 * unit) return points[0]
    const touch = e.pointerType === 'touch'
    // Reusing a pin creates a real shared endpoint. Preserve its index ahead of coincident ink.
    const pos = snapSite(m, ground, zone || free || !magnetic ? 0 : (touch ? 13 : 9) * unit, last, e.shiftKey)
    const contact =
      magnetic && !free && pos.pin == null
        ? magnets(paper(pos), 1 / u, {
            detail,
            touch,
            axis: e.shiftKey && last ? paper(last) : undefined,
          })
        : undefined
    const q = contact ? { ...plain(contact.at), contact } : pos
    return e.altKey ? { ...q, corner: true } : q
  }
  function complete(draft: DraftSite[] = sites) {
    const next = preview(draft)
    if (next === m) {
      notify(
        zone
          ? t('일직선 위에 있지 않은 점을 세 개 이상 찍으세요.')
          : draft.length < 2
            ? t('출발점과 도착점을 차례로 찍으세요.')
            : t('두 끝점이 겹칩니다. Ctrl이나 ⌘를 누르면 자동 연결을 끌 수 있습니다.'),
      )
      return false
    }
    record(empty)
    accept(next)
    return true
  }
  function add(q: RoutePoint, u: number) {
    if (zone && sites.length >= 3 && gap(q, points[0]) < 0.001) {
      complete()
      return
    }
    if (last && gap(q, last) < 2.4 * u) {
      return
    }
    if (sites.length >= limit)
      return notify(
        zone ? t('한 영역의 꼭짓점은 500개까지입니다.') : t('경유점이 500개입니다. 이 노선을 끝낸 뒤 이어서 그리세요.'),
      )
    const p = captureSite(m, q)
    if (!p) return notify(t('지도 안을 눌러 지점을 추가하세요.'))
    notify('')
    record({ sites: [...sites, p], undone: [] })
  }
  function stroke(ink: RoutePoint[], u: number) {
    const path = traceRoute(ink, u)
    const draft = sites.slice()
    if (last && gap(path[0], last) < 4 * u) path.shift()
    if (zone && path.length > 1 && gap(path.at(-1)!, points[0] ?? path[0]) < 8 * u) path.pop()
    if (draft.length + path.length > limit)
      return notify(
        zone ? t('한 영역의 꼭짓점은 500개까지입니다.') : t('한 노선의 경유점은 500개까지입니다. 구간을 나눠 그리세요.'),
      )
    for (const q of path) {
      const p = captureSite(m, q)
      if (!p) return notify(t('지도 밖으로 나간 획입니다. 지도 안에서 다시 그리세요.'))
      const prev = draft.at(-1)
      if (prev?.lon === p.lon && prev.lat === p.lat) continue
      draft.push(p)
    }
    if (zone && draft.length < minimum) record({ sites: draft, undone: [] })
    else complete(draft)
  }
  return {
    style,
    chooseBrush,
    patch: (patch: RouteStyle) => (drawingBorder ? line : paint)((old) => ({ ...old, ...patch })),
    sites,
    points,
    step,
    canRedo: !!undone.length,
    begin,
    snap,
    complete,
    add,
    stroke,
    preview: () => preview(),
    minimum,
    wash,
    shade: (patch: ZoneStyle) => area({ ...wash, ...patch }),
  }
}
