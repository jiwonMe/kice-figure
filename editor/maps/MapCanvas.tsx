import { ZoneInk, ZonePaths, ZoneNodes } from './zones/ZoneOverlay'
import { ZoneBar, ZoneContext } from './zones/ZoneBar'
import { prepareZone, dragZone, selectZoneBox, zonePart } from './zones/gesture'
import type { ZoneSelection } from '../../src/maps/zones/edit'
import type { Snap } from '../../src/graphics/snap/pick'
import { RouteContext, RouteBar } from './routes/RouteBar'
import { RouteInk, RouteNodes, RoutePaths } from './routes/RouteOverlay'
import { prepareRoute, clickRoute, routePart, selectSitesInBox } from './routes/gesture'
import { gap, type RoutePoint } from '../../src/maps/routes/draw'
import type { RouteSelection } from '../../src/maps/routes/edit'
import { detailAt, mapPosition, zoomDetail } from '../../src/maps/world-enlargement'
import { DetailOverlay } from './DetailOverlay'
import { overviewItems, detailLabel } from './detail-items'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import {
  memo,
  useMemo,
  useEffect,
  useRef,
  useLayoutEffect,
  useState,
  type PointerEvent,
  type MouseEvent,
} from 'react'
import { ContextMenu } from 'radix-ui'
import { koreaMap } from '../../src/maps/korea-map'
import { InlineReadout } from './ReadoutControls'
import { InlineWind, WindLegendOverlay, WindFeedback } from './wind/WindOverlay'
import { windTarget } from '../../src/maps/wind/drag'
import { InlinePie, PieKeyOverlay } from './PieOverlay'
import { pieTarget } from '../../src/maps/pie-controls'
import { InlineGraticule } from './GraticuleOverlay'
import { InlineCoordinate } from './CoordinateControls'
import { coordinateLineAt } from '../../src/maps/coordinate-cards'
import { junctionOwner } from '../../src/maps/map-junction'
import { cardViewport } from '../../src/maps/card-edit'
import { pinLocation } from '../../src/maps/pin-coordinates'
import { worldMap } from '../../src/maps/world-map'
import { fontOf, mapRound, moveMap, type MapPoint } from '../../src/maps/map-edit'
import { dragMap, inBox, marquee, type MapPart, type MapTarget } from '../../src/maps/map-drag'
import { coarse, paint, type MapMark } from './map-preview'
import { RouteGrips } from './RouteControls'
import { Areas, Markers, MapFurniture, InlineLabel } from './MapOverlay'
import { Context, Tools, ZoomTools } from './MapTools'
import { linkedLabels } from '../../src/maps/map-labels'
import { modifier, union, type Studio } from './useMapStudio'

type Gesture = {
  pointer: number
  at: MapPoint
  target: MapTarget
  start: MapMark
  ids: string[]
  add: boolean
  moved: boolean
  road?: RouteSelection
  zone?: ZoneSelection
  contact?: Snap
  samples?: RoutePoint[]
  action: 'move' | 'box' | 'area' | 'place' | 'detail' | 'ink'
}
type Sample = { p: MapPoint; shift: boolean; alt: boolean; free: boolean }
const Layer = memo(function Layer({ m, quick }: { m: MapMark; quick: boolean }) {
  const g = useRef<SVGGElement>(null)
  useLayoutEffect(() => {
    const layer = m.type === 'worldMap' ? worldMap(m, quick ? coarse : undefined) : koreaMap(m)
    paint(g.current!, layer.marks ?? [])
  }, [m, quick])
  return <g ref={g} pointerEvents="none" data-map-layer="true" />
})
function local(el: SVGSVGElement, e: { clientX: number; clientY: number }) {
  const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(el.getScreenCTM()!.inverse())
  return { x: pos.x, y: pos.y }
}
function hit(el: EventTarget | null): MapTarget {
  const item = el instanceof Element ? el.closest<SVGElement>('[data-ms]') : null
  const panel = item?.closest<SVGElement>('[data-detail]')?.dataset.detail
  return {
    detail: panel == null ? undefined : Number(panel),
    part: (item?.dataset.ms ?? 'background') as MapPart,
    id: item?.dataset.key ?? '',
    tip: item?.dataset.tip === undefined ? undefined : Number(item.dataset.tip),
    normal: item?.dataset.x == null ? undefined : { x: Number(item.dataset.x), y: Number(item.dataset.y) },
  }
}
export function MapCanvas({ s }: { s: Studio }) {
  const { m, mode } = s
  const host = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const gesture = useRef<Gesture | undefined>(undefined)
  const contextTarget = useRef<{ target: MapTarget; x: number; y: number; time: number } | undefined>(undefined)
  const next = useRef<Sample | undefined>(undefined)
  const frame = useRef(0)
  const state = useRef(s)
  state.current = s
  const [ink, trace] = useState<RoutePoint[]>([])
  const [ghost, aim] = useState<RoutePoint>()
  const [rightClick, setRightClick] = useState<{ point: MapPoint; part: MapPart }>()
  const [preview, show] = useState<MapMark>()
  const [spot, point] = useState<MapPoint>()
  const [z, fit] = useState(1)
  const [dragging, drag] = useState(false)
  const [pointer, cursor] = useState<MapPoint>()
  const [over, inside] = useState(false)
  const print = mode === 'print',
    tool = s.space ? 'hand' : s.tool
  const g = gesture.current
  const draft = useMemo(
    () => (tool === 'zone' && s.pen.sites.length >= 3 ? s.pen.preview() : m),
    [m, tool, s.pen.sites, s.pen.wash],
  )
  const view = preview ?? draft
  const fast = s.zooming || !!(preview && (g?.target.part === 'pan' || g?.target.part.startsWith('detail')))
  const multiple = (e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => modifier(e) || s.additive
  const editingHub = s.editId.startsWith('hub:')
  const editingBadge = s.editId.startsWith('badge:')
  const axis = s.editId.startsWith('lat:') ? 'lat' : s.editId.startsWith('lon:') ? 'lon' : undefined
  const editKey = editingBadge ? s.editId.slice(6) : axis || editingHub ? s.editId.slice(4) : s.editId
  const edit = editKey.startsWith('detail:') ? detailLabel(m, editKey) : s.byId.get(editKey)
  const scope = !print && !fast && !preview
  const box = g && spot ? marquee(g.at, spot) : undefined
  const hover = s.hover && s.byId.get(s.hover)
  const location = pointer && m.type === 'worldMap' ? mapPosition(m, pointer) : pointer
  const pos = location && over ? pinLocation(m, location.x, location.y) : null
  const hoverTip = hover ? s.title(hover.id, true) + (s.label(hover.id) ? ' · ' + s.label(hover.id) : '') : ''
  const coord =
    pos && Math.abs(pos[1]) <= 90
      ? [
          Math.abs(pos[0]).toFixed(m.type === 'koreaMap' ? 4 : 1) + '°' + (pos[0] >= 0 ? 'E' : 'W'),
          Math.abs(pos[1]).toFixed(m.type === 'koreaMap' ? 4 : 1) + '°' + (pos[1] >= 0 ? 'N' : 'S'),
        ].join('  ')
      : ''
  function cancel() {
    if (frame.current) cancelAnimationFrame(frame.current)
    frame.current = 0
    next.current = undefined
    const g = gesture.current
    gesture.current = undefined
    if (g && svg.current?.hasPointerCapture(g.pointer)) svg.current.releasePointerCapture(g.pointer)
    s.cancelDrag.current = null
    drag(false)
    show(undefined)
    point(undefined)
    trace([])
    aim(undefined)
  }
  const { w: fitWidth, h: fitHeight, dx: shiftX, dy: shiftY } = cardViewport(m, overviewItems(m, s.items))
  useLayoutEffect(() => {
    const target = host.current!
    const observer = new ResizeObserver(() => {
      const scale = Math.min(target.clientWidth / fitWidth, target.clientHeight / fitHeight)
      if (scale > 0 && Number.isFinite(scale)) fit(scale)
    })
    observer.observe(target)
    return () => observer.disconnect()
  }, [fitWidth, fitHeight])
  useEffect(() => {
    let timer = 0
    const el = svg.current!
    function wheel(e: WheelEvent) {
      const studio = state.current
      if (studio.mode === 'print' || studio.editId || gesture.current) return
      e.preventDefault()
      const p = local(el, e)
      const pixels = e.deltaY * (e.deltaMode ? 16 : 1)
      const factor = Math.exp(Math.max(-0.55, Math.min(0.55, -pixels * 0.002)))
      if (factor === 1) return
      studio.spin(true)
      const detail = studio.m.type === 'worldMap' ? detailAt(studio.m, p) : -1
      if (detail >= 0 && studio.m.type === 'worldMap') {
        studio.focusDetail(detail)
        studio.change(zoomDetail(studio.m, detail, factor, p), studio.ids, 'detail-wheel-' + detail)
      } else studio.change(moveMap(studio.m, p, p, factor), studio.ids, 'wheel')
      studio.highlight('')
      window.clearTimeout(timer)
      timer = window.setTimeout(() => state.current.spin(false), 140)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', wheel)
      window.clearTimeout(timer)
      cancelAnimationFrame(frame.current)
      state.current.cancelDrag.current = null
    }
  }, [])
  function down(e: PointerEvent<SVGSVGElement>) {
    contextTarget.current = undefined
    if (print || s.zooming || !e.isPrimary || gesture.current) return
    // Browsers can round contextmenu coordinates to whole CSS pixels. Near a
    // boundary that can put the menu in a different region than pointerdown.
    if (e.button === 2)
      contextTarget.current = { target: hit(e.target), x: e.clientX, y: e.clientY, time: e.timeStamp }
    if (e.button > 1) return
    if (s.editId) {
      const focused = document.activeElement
      if (focused instanceof HTMLElement) focused.blur()
      return
    }
    e.preventDefault()
    e.currentTarget.focus({ preventScroll: true })
    const at = local(e.currentTarget, e)
    const here = hit(e.target)
    const inside = here.detail
    let target: MapTarget = here
    if (inside != null) s.focusDetail(inside)
    if (here.part === 'detailSource' || here.part === 'detailZoom') s.focusDetail(Number(here.id))
    if (tool === 'hand' || e.button === 1)
      target = inside != null ? { part: 'detailPan', id: String(inside) } : { part: 'pan', id: '' }
    else if (
      tool === 'detail' ||
      (here.part === 'detailPan' && (tool === 'area' || tool === 'route' || tool === 'point'))
    )
      target = { part: 'background', id: '' }
    if (target.part === 'leaderTip') target.shape = s.paths.find((p) => p.id === target.id)?.d
    const draggable = target.part !== 'background' && target.part !== 'region'
    const action =
      s.drawing && tool !== 'hand' && e.button !== 1
        ? 'ink'
        : tool === 'detail' && e.button !== 1
          ? 'detail'
          : draggable
            ? 'move'
            : tool === 'area'
              ? 'area'
              : tool === 'point' || tool === 'route'
                ? 'place'
                : 'box'
    const start = {
      pointer: e.pointerId,
      at,
      target,
      start: m,
      ids: s.ids,
      add: multiple(e),
      moved: false,
      action,
    } as Gesture
    if (action === 'ink') {
      const p = m.type === 'worldMap' ? mapPosition(m, at) : at
      start.samples = [s.pen.snap(p, 1 / zf, e)]
      aim(start.samples[0])
    }
    gesture.current = start
    s.cancelDrag.current = cancel
    // Keep the original target for native double clicks. Capture only once
    // movement becomes a drag, so click and double-click remain distinct.
    const node = action === 'ink' ? e.currentTarget : (e.target as SVGElement)
    if (node.setPointerCapture) node.setPointerCapture(e.pointerId)
  }
  function update(g: Gesture, { p, shift, alt, free }: Sample) {
    if (g.action === 'move') {
      const draft = g.zone
        ? dragZone(s, g, p, shift, alt, free)
        : dragMap(g.start, g.target, g.at, p, g.ids, shift, alt)
      show(draft)
    } else point(p)
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (print || s.zooming) return
    const g = gesture.current,
      p = local(e.currentTarget, e)
    if (!g) {
      const target = hit(e.target)
      cursor(p)
      if (s.drawing && tool !== 'hand') aim(s.pen.snap(m.type === 'worldMap' ? mapPosition(m, p) : p, 1 / zf, e))
      const hovered = routePart(target) || zonePart(target) ? '' : target.id
      if (s.hover !== hovered) s.highlight(hovered)
      return
    }
    if (g.pointer !== e.pointerId || g.action === 'place') return
    if (!g.moved && Math.hypot(p.x - g.at.x, p.y - g.at.y) * z < 3) return
    if (!g.moved) {
      if (g.action === 'move' && zonePart(g.target) && !prepareZone(s, g, zf)) return
      if (g.action === 'move' && routePart(g.target) && !prepareRoute(s, g, zf)) return
      g.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
      drag(true)
      s.highlight('')
    }
    if (g.action === 'ink' && g.samples) {
      const pos = m.type === 'worldMap' ? mapPosition(m, p) : p
      if (gap(pos, g.samples.at(-1)!) * zf >= 1.8) {
        g.samples.push(pos)
        if (!frame.current)
          frame.current = requestAnimationFrame(() => {
            frame.current = 0
            if (gesture.current === g) trace(g.samples!.slice())
          })
      }
      return
    }
    next.current = {
      p,
      shift: e.shiftKey,
      free: e.ctrlKey || e.metaKey,
      alt: e.altKey || (g.target.part === 'graticule' && (e.ctrlKey || e.metaKey)),
    }
    if (!frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        if (gesture.current === g && next.current) update(g, next.current)
      })
  }
  function finish(e: PointerEvent<SVGSVGElement>) {
    const g = gesture.current
    if (!g || g.pointer !== e.pointerId) return
    const at = g.at,
      p = local(e.currentTarget, e)
    const { part, id } = g.target
    cancel()
    if (g.action === 'ink' && g.samples) {
      if (g.moved) {
        const q = m.type === 'worldMap' ? mapPosition(m, p) : p
        const end = s.pen.snap(q, 1 / zf, e)
        if (g.samples.length > 1 && gap(g.samples.at(-1)!, end) * zf < 2) g.samples.pop()
        s.pen.stroke([...g.samples, end], 1 / zf)
      } else s.pen.add(g.samples[0], 1 / zf)
      return
    }
    if (g.action === 'detail') {
      const w = m.width * 0.135,
        h = m.height * 0.15
      s.enlarge(g.moved ? marquee(at, p) : { x: at.x - w / 2, y: at.y - h / 2, width: w, height: h })
    } else if (g.moved && g.action === 'move') {
      if (g.zone) {
        const changed = dragZone(s, g, p, e.shiftKey, e.altKey, e.ctrlKey || e.metaKey)
        if (changed === g.start && g.start === m)
          s.notify('영역을 지도 안에서 옮기세요. 지도를 축소하면 더 멀리 옮길 수 있습니다.')
        else s.change(changed, [], undefined, undefined, g.zone)
        s.feature('zone')
        return
      }
      const map = dragMap(
        g.start,
        g.target,
        at,
        p,
        g.ids,
        e.shiftKey,
        e.altKey || (part === 'graticule' && (e.ctrlKey || e.metaKey)),
      )
      if (g.road) {
        s.change(map, [], undefined, g.road)
        s.feature('waypoint')
        return
      }
      const selected =
        (part === 'leaderJoint' || part === 'hubLabel') && s.byId.get(id)?.row.leaderHub
          ? linkedLabels(map, [id])
          : (part === 'point' ||
                windTarget(part) ||
                pieTarget(part) ||
                part === 'label' ||
                part === 'readout' ||
                part === 'leaderJoint' ||
                part === 'leaderTip') &&
              !s.ids.includes(id)
            ? [id]
            : s.ids
      s.change(map, selected)
      s.feature('drag')
    } else if (g.moved && g.action === 'box') {
      const b = marquee(at, p)
      if (selectZoneBox(s, b, g.add)) return
      if (selectSitesInBox(s, b, g.add)) return
      const selected = s.items.filter((q) => inBox(q, b)).map((q) => q.id)
      s.select(g.add ? union(s.ids, selected) : selected)
    } else if (g.action === 'area') {
      const b = marquee(at, p)
      const seed = fontOf(m)
      const ry = g.moved ? Math.max(0.5, b.height / 2) : seed * 0.58
      const rx = g.moved ? Math.max(0.5, b.width / 2) : seed
      s.addPoint(g.moved ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : at, {
        rx: mapRound(rx),
        ry: mapRound(e.shiftKey ? rx : ry),
      })
    } else if (g.action === 'place') s.addPoint(at)
    else if (zonePart(g.target)) {
      if (part !== 'zoneInk') s.zone.choose(Number(id), g.target.tip, g.add, e.altKey)
    } else if (routePart(g.target)) clickRoute(s, g.target, g.add, e.altKey)
    else if ((part === 'leaderJoint' || part === 'hubLabel') && s.byId.get(id)?.row.leaderHub) {
      const members = linkedLabels(m, [id])
      s.select(
        !multiple(e)
          ? members
          : members.every((k) => s.ids.includes(k))
            ? s.ids.filter((k) => !members.includes(k))
            : union(s.ids, members),
      )
    } else if (
      part === 'region' ||
      windTarget(part) ||
      pieTarget(part) ||
      part === 'readout' ||
      part === 'label' ||
      part === 'point' ||
      part === 'leaderJoint' ||
      part === 'leaderTip'
    )
      s.pick(id, modifier(e))
    else if (part === 'bend') {
      const route = m.routes?.[Number(id)]
      if (route) s.select(['pin:' + route.from, 'pin:' + route.to])
    } else if (part === 'background' && !g.add) s.select([])
  }
  function context(e: MouseEvent) {
    if (print || (e.ctrlKey && e.button === 0)) {
      e.preventDefault()
      return
    }
    const press = contextTarget.current
    contextTarget.current = undefined
    const same =
      press &&
      e.timeStamp - press.time < 1500 &&
      Math.abs(press.x - e.clientX) < 1.1 &&
      Math.abs(press.y - e.clientY) < 1.1
    const target = same ? press.target : hit(e.target)
    const { part, id, detail, tip } = target
    if ((tool === 'zone' || zonePart(target)) && svg.current) {
      setRightClick({ point: local(svg.current, e), part })
      if (tool !== 'zone' && (!s.zone.ids.includes(Number(id)) || (tip != null && !s.zone.points.includes(tip))))
        s.zone.focus(Number(id), tip == null ? [] : [tip])
      return
    }
    if ((tool === 'track' || routePart(target)) && svg.current) {
      setRightClick({ point: local(svg.current, e), part })
      if (tool !== 'track' && (s.road.index !== Number(id) || (tip != null && !s.road.points.includes(tip))))
        s.road.focus(Number(id), tip == null ? [] : [tip])
      return
    }
    setRightClick(undefined)
    s.menuDetail(part.startsWith('detail') ? Number(id) : (detail ?? -1))
    if (
      part === 'point' ||
      windTarget(part) ||
      pieTarget(part) ||
      part === 'readout' ||
      part === 'label' ||
      part === 'region' ||
      part === 'hubLabel' ||
      part === 'leaderJoint' ||
      part === 'leaderTip'
    ) {
      if ((part === 'leaderJoint' || part === 'hubLabel') && s.byId.get(id)?.row.leaderHub)
        s.select(linkedLabels(m, [id]))
      else if (!s.ids.includes(id)) s.select(modifier(e) ? union(s.ids, [id]) : [id])
    }
  }
  const zf = Math.max(0.00001, z)
  return (
    <div className="ms-canvas" data-mode={mode} data-tool={tool} data-moving={dragging || undefined}>
      {!print && (
        <div className="ms-hud">
          {tool === 'zone' || s.zone.row ? (
            <ZoneBar s={s} />
          ) : tool === 'track' || s.road.row ? (
            <RouteBar s={s} />
          ) : (
            <span>{hoverTip || coord || m.width.toFixed(0) + ' × ' + m.height.toFixed(0)}</span>
          )}
          <ZoomTools s={s} />
        </div>
      )}
      <div className="ms-fit" ref={host}>
        <ContextMenu.Root>
          <ContextMenu.Trigger asChild disabled={print}>
            <div
              className="ms-paper"
              onContextMenu={context}
              style={{
                width: m.width * zf,
                height: m.height * zf,
                transform: shiftX || shiftY ? `translate(${shiftX * zf}px,${shiftY * zf}px)` : undefined,
              }}
            >
              <svg
                ref={svg}
                className="ms-sheet"
                role="application"
                aria-label="지도 캔버스"
                tabIndex={0}
                style={{
                  overflow:
                    m.type === 'koreaMap' ||
                    m.enlargements?.length ||
                    coordinateGrid(m) ||
                    m.graticules?.length ||
                    m.pieStyle ||
                    m.windStyle ||
                    s.items.some((q) => q.row.card || q.pin?.readout)
                      ? 'visible'
                      : 'hidden',
                }}
                viewBox={'0 0 ' + m.width + ' ' + m.height}
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={finish}
                onPointerCancel={cancel}
                onPointerEnter={() => inside(true)}
                onPointerLeave={() => {
                  inside(false)
                  if (!gesture.current) s.highlight('')
                }}
                onDoubleClick={(e) => {
                  if (print) return
                  if (s.drawing) {
                    s.pen.complete()
                    return
                  }
                  if (tool !== 'select') return
                  const { id, part, detail, tip } = hit(e.target)
                  if (part === 'zoneEdge') {
                    s.zone.insert(Number(id), local(e.currentTarget, e), e.altKey)
                    return
                  }
                  if (part === 'zoneNode') {
                    s.zone.toggleCorner()
                    return
                  }
                  if (part === 'road') {
                    s.road.insert(Number(id), local(e.currentTarget, e), e.altKey)
                    s.feature('waypoint')
                    return
                  }
                  if (part === 'waypoint') {
                    s.road.toggleCorner()
                    return
                  }
                  if (part === 'windKey') {
                    s.edit('wind:windKey')
                    return
                  }
                  if (part === 'windValue' && tip != null) {
                    s.select([id])
                    const key = detail == null ? id : 'detail:' + detail + ':' + id
                    s.edit('wind:value:' + tip + ':' + key)
                    return
                  }
                  if (part === 'pieKey' && tip != null) {
                    s.edit('pie:pieKey:' + tip)
                    return
                  }
                  if (part === 'pie' || part === 'pieValue') {
                    if (part === 'pie' && s.m.pieStyle?.hole === 0) return
                    s.select([id])
                    const key = detail == null ? id : 'detail:' + detail + ':' + id
                    s.edit('pie:' + part + ':' + (tip ?? -1) + ':' + key)
                    return
                  }
                  if (
                    detail != null &&
                    (part === 'point' || part === 'label' || part === 'cardBadge' || part === 'readout')
                  ) {
                    const key = 'detail:' + detail + ':' + id,
                      point = detailLabel(m, key)
                    if (!point) return
                    s.select([id])
                    const a = part === 'label' ? coordinateLineAt(point, local(e.currentTarget, e).y) : undefined
                    s.edit(
                      part === 'readout'
                        ? 'readout:' + key
                        : part === 'cardBadge'
                          ? 'badge:' + key
                          : a
                            ? a + ':' + key
                            : key,
                    )
                    return
                  }
                  if (part === 'readout') {
                    s.select([id])
                    s.edit('readout:' + id)
                    return
                  }
                  if (part === 'graticuleLabel' || part === 'graticule') {
                    s.edit('graticule:' + id)
                    return
                  }
                  if (part === 'leaderJoint' || part === 'hubLabel') {
                    const owner = junctionOwner(s.byId, id)
                    if (owner) {
                      s.select(linkedLabels(m, [id]))
                      s.edit('hub:' + owner.id)
                      return
                    }
                  }
                  if (
                    (part === 'label' ||
                      part === 'region' ||
                      part === 'point' ||
                      part === 'cardBadge' ||
                      part === 'leaderJoint') &&
                    s.byId.has(id)
                  ) {
                    s.select([id])
                    const a =
                      part === 'label' ? coordinateLineAt(s.byId.get(id)!, local(e.currentTarget, e).y) : undefined
                    s.edit(part === 'cardBadge' ? 'badge:' + id : a ? a + ':' + id : id)
                  }
                }}
              >
                <Layer
                  m={
                    s.atlas.ready
                      ? view
                      : view.type === 'koreaMap'
                        ? { ...view, rivers: undefined }
                        : { ...view, divisions: undefined }
                  }
                  quick={fast}
                />
                {scope && (
                  <>
                    <Areas s={s} />
                    {tool === 'select' && (
                      <>
                        <ZonePaths m={m} s={s} u={1 / zf} />
                        <RoutePaths m={m} s={s} u={1 / zf} />
                        <RouteGrips m={m} u={1 / zf} />
                      </>
                    )}
                    <Markers s={s} items={overviewItems(m, s.items)} u={1 / zf} />
                    <MapFurniture m={m} u={1 / zf} />
                    <PieKeyOverlay s={s} />
                    <WindLegendOverlay s={s} />
                    <DetailOverlay s={s} u={1 / zf} />
                  </>
                )}
                {!print && !fast && tool === 'select' && (!preview || g?.road) && (
                  <RouteNodes s={s} m={view} u={1 / zf} moving={preview ? g?.target : undefined} />
                )}
                {!print && !fast && tool === 'select' && (!preview || g?.zone) && (
                  <ZoneNodes s={s} m={view} u={1 / zf} moving={preview ? g : undefined} />
                )}
                {!print && !fast && tool === 'zone' && (
                  <ZoneInk s={s} m={view} u={1 / zf} ink={ink} ghost={over ? ghost : undefined} />
                )}
                {!print && !fast && tool === 'track' && (
                  <RouteInk s={s} m={view} u={1 / zf} ink={ink} ghost={over ? ghost : undefined} />
                )}
                {preview && g && windTarget(g.target.part) && s.byId.has(g.target.id) && (
                  <WindFeedback
                    m={preview}
                    hit={g.target}
                    at={
                      g.target.detail == null
                        ? s.byId.get(g.target.id)!
                        : (detailLabel(m, 'detail:' + g.target.detail + ':' + g.target.id) ??
                          s.byId.get(g.target.id)!)
                    }
                    u={1 / zf}
                  />
                )}
                {box && (g?.action === 'box' || g?.action === 'detail') && (
                  <rect {...box} className="ms-marquee" vectorEffect="non-scaling-stroke" />
                )}
                {box && g?.action === 'area' && (
                  <ellipse
                    cx={box.x + box.width / 2}
                    cy={box.y + box.height / 2}
                    rx={box.width / 2}
                    ry={box.height / 2}
                    className="ms-marquee"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                {s.routeStart !== undefined && pointer && over && s.byId.has('pin:' + s.routeStart) && (
                  <line
                    x1={s.byId.get('pin:' + s.routeStart)!.x}
                    y1={s.byId.get('pin:' + s.routeStart)!.y}
                    x2={pointer.x}
                    y2={pointer.y}
                    className="ms-rubber"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
              </svg>
              {s.editId.startsWith('readout:') && <InlineReadout key={s.editId} s={s} z={zf} />}
              {s.editId.startsWith('wind:') && <InlineWind key={s.editId} s={s} z={zf} />}
              {s.editId.startsWith('pie:') && <InlinePie key={s.editId} s={s} z={zf} />}
              {s.editId.startsWith('graticule:') && m.type === 'worldMap' && (
                <InlineGraticule key={s.editId} s={s} m={m} i={Number(s.editId.slice(10))} z={zf} />
              )}
              {edit &&
                (axis ? (
                  <InlineCoordinate key={s.editId} item={edit} axis={axis} z={zf} s={s} />
                ) : (
                  <InlineLabel key={s.editId} hub={editingHub} badge={editingBadge} s={s} item={edit} z={zf} />
                ))}
            </div>
          </ContextMenu.Trigger>
          {!print &&
            (rightClick && (tool === 'zone' || s.zone.row) ? (
              <ZoneContext
                s={s}
                hit={rightClick}
                restore={() => {
                  setRightClick(undefined)
                  svg.current?.focus({ preventScroll: true })
                }}
              />
            ) : rightClick && (tool === 'track' || s.road.row) ? (
              <RouteContext
                s={s}
                hit={rightClick}
                restore={() => {
                  setRightClick(undefined)
                  svg.current?.focus({ preventScroll: true })
                }}
              />
            ) : (
              <Context
                s={s}
                restoreFocus={() => {
                  // Ignore focus transfers to the inline field or a sub-dialog.
                  const studio = state.current
                  if (!studio.editId && !studio.dialogOpen) svg.current?.focus({ preventScroll: true })
                }}
              />
            ))}
        </ContextMenu.Root>
      </div>
      {!print && <Tools s={s} />}
    </div>
  )
}
