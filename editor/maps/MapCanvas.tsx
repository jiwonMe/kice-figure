import { t } from '../../src/i18n/index'
import { BoundarySurface, BoundaryContext } from './boundaries/BoundarySurface'
import { ProvinceMotion } from './divisions/ProvinceMotion'
import { mapSample, moveOnMap } from './point-drag'
import { MapContact } from './MapContact'
import { ZoneInk, ZonePaths, ZoneNodes } from './zones/ZoneOverlay'
import { ZoneBar, ZoneContext } from './zones/ZoneBar'
import { prepareZone, selectZoneBox, zonePart } from './zones/gesture'
import type { ZoneSelection } from '../../src/maps/zones/edit'
import type { Snap } from '../../src/graphics/snap/pick'
import { RouteContext, RouteBar } from './routes/RouteBar'
import { LineGizmo } from './boundaries/LineGizmo'
import { useDrawnGrip } from './boundaries/useDrawnGrip'
import { RouteInk, RouteNodes, RoutePaths } from './routes/RouteOverlay'
import { prepareRoute, clickRoute, routePart, selectSitesInBox } from './routes/gesture'
import { gap, type RoutePoint } from '../../src/maps/routes/draw'
import type { RouteSelection } from '../../src/maps/routes/edit'
import { PaintSurface } from './categories/PaintSurface'
import { LensOverlay } from './lens/LensOverlay'
import { lensAt, lensPosition } from '../../src/maps/lens/geometry'
import { lensPart } from '../../src/maps/lens/model'
import { zoomLens } from '../../src/maps/lens/edit'
import { detailAt, mapPosition, zoomDetail } from '../../src/maps/world-enlargement'
import { DetailOverlay } from './DetailOverlay'
import { overviewItems, detailLabel } from './detail-items'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import {
  memo,
  useMemo,
  useEffect,
  useEffectEvent,
  useRef,
  useLayoutEffect,
  useState,
  type PointerEvent,
  type MouseEvent,
} from 'react'
import { ContextMenu } from 'radix-ui'
import { flushSync } from 'react-dom'
import { WaterPreview } from './WaterChooser'
import { InlinePlace } from './PlaceLabel'
import { InlineReadout } from './ReadoutControls'
import { InlineWind, WindLegendOverlay, WindFeedback } from './wind/WindOverlay'
import { windTarget } from '../../src/maps/wind/drag'
import { InlinePie, PieKeyOverlay } from './PieOverlay'
import { pieTarget } from '../../src/maps/pie-controls'
import { InlineGraticule } from './GraticuleOverlay'
import { InlineCoordinate } from './CoordinateControls'
import { coordinateLineAt } from '../../src/maps/coordinate-cards'
import { junctionOwner } from '../../src/maps/map-junction'
import { mapItems } from '../../src/maps/map-labels'
import { cardViewport } from '../../src/maps/card-edit'
import { pinLocation } from '../../src/maps/pin-coordinates'
import { fontOf, mapRound, moveMap, type MapPoint } from '../../src/maps/map-edit'
import { inBox, marquee, type MapPart, type MapTarget } from '../../src/maps/map-drag'
import type { MapMark } from './map-preview'
import { MapLayer, Terrain } from './MapLayer'
import { canTrack } from './vector-camera'
import { projectionQueue } from './projection-queue'
import { RouteGrips } from './RouteControls'
import { Areas, Markers, MapFurniture, InlineLabel } from './MapOverlay'
import { Context, Tools, ZoomTools } from './MapTools'
import { linkedLabels } from '../../src/maps/map-labels'
import { DistrictOverlay, DistrictInput } from './DistrictOverlay'
import { styleDistrict } from './district-actions'
import { modifier, toggle, union, type Studio } from './useMapStudio'

type CameraChange = { map: MapMark; key?: string }
type CameraView = CameraChange & { base: MapMark; prior?: CameraChange[] }
type ContinuePan = { map: MapMark; resume(map?: MapMark): void }
type Gesture = {
  pointer: number
  touch: boolean
  at: MapPoint
  target: MapTarget
  start: MapMark
  continuation?: ContinuePan
  ids: string[]
  add: boolean
  moved: boolean
  road?: RouteSelection
  zone?: ZoneSelection
  contact?: Snap
  samples?: RoutePoint[]
  action: 'move' | 'box' | 'area' | 'place' | 'detail' | 'ink'
}
type Sample = ReturnType<typeof mapSample>
type Ghost = RoutePoint & { contact?: Snap }
function local(el: SVGSVGElement, e: { clientX: number; clientY: number }) {
  const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(el.getScreenCTM()!.inverse())
  return { x: pos.x, y: pos.y }
}
function hit(el: EventTarget | null): MapTarget {
  const item = el instanceof Element ? el.closest<SVGElement>('[data-ms]') : null
  const panel = item?.closest<SVGElement>('[data-detail]')?.dataset.detail
  return {
    lensRegion: el instanceof SVGElement ? el.dataset.lensRegion : undefined,
    detail: panel == null ? undefined : Number(panel),
    part: (item?.dataset.ms ?? 'background') as MapPart,
    id: item?.dataset.key ?? '',
    tip: item?.dataset.tip === undefined ? undefined : Number(item.dataset.tip),
    normal: item?.dataset.x == null ? undefined : { x: Number(item.dataset.x), y: Number(item.dataset.y) },
  }
}
// Keep the hit paths mounted during a camera gesture. Their positions are
// stale until projection settles, so the parent hides them as one group.
const MapTargets = memo(function MapTargets({ s, u, select }: { s: Studio; u: number; select: boolean }) {
  const { m } = s
  return (
    <>
      <Areas s={s} />
      {select && (
        <>
          <ZonePaths m={m} s={s} u={u} />
          <RoutePaths m={m} s={s} u={u} />
          <RouteGrips m={m} u={u} />
        </>
      )}
      <Markers s={s} items={overviewItems(m, s.items)} u={u} />
      <MapFurniture m={m} u={u} />
      <PieKeyOverlay s={s} />
      <WindLegendOverlay s={s} />
      <DetailOverlay s={s} u={u} />
      <DistrictOverlay s={s} u={u} />
      {m.type === 'koreaMap' && <LensOverlay m={m} s={s} u={u} />}
    </>
  )
})

export function MapCanvas({ s }: { s: Studio }) {
  const { m, mode } = s
  const host = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const gesture = useRef<Gesture | undefined>(undefined)
  const recheck = useRef<Event | undefined>(undefined)
  const contextTarget = useRef<{ target: MapTarget; x: number; y: number; time: number } | undefined>(undefined)
  const next = useRef<Sample | undefined>(undefined)
  const frame = useRef(0)
  const state = useRef(s)
  state.current = s
  const [ink, trace] = useState<RoutePoint[]>([])
  const [ghost, aim] = useState<Ghost>()
  const [rightClick, setRightClick] = useState<{ point: MapPoint; part: MapPart }>()
  const [gesturePreview, show] = useState<MapMark>()
  const projectPan = useRef<((map: MapMark) => void) | undefined>(undefined)
  const continuePan = useRef<(() => ContinuePan | undefined) | undefined>(undefined)
  const preview = gesturePreview ?? s.cardDraft
  const [spot, point] = useState<MapPoint>()
  const [z, fit] = useState(1)
  const [dragging, drag] = useState(false)
  const [pointer, cursor] = useState<MapPoint>()
  const [over, inside] = useState(false)
  const print = mode === 'print',
    tool = s.space ? 'hand' : s.tool
  const zf = Math.max(0.00001, z)
  const g = gesture.current
  const draft = useMemo(
    () => (tool === 'zone' && s.pen.sites.length >= 3 ? s.pen.preview() : m),
    [m, tool, s.pen.sites, s.pen.wash],
  )
  const lining = tool === 'border' && mode === 'edit' && m.type === 'worldMap'
  const frontier = useDrawnGrip(s)
  const view = preview ?? frontier?.preview ?? (lining ? s.border.preview : undefined) ?? draft
  // A wheel preview has no pointer gesture. Keep it local to this canvas
  // so the studio can retain its hit geometry until the view is committed.
  const zooming = !!gesturePreview && !g
  const fast = zooming || !!(preview && (g?.target.part === 'pan' || g?.target.part.startsWith('detail')))
  const terrain = !print && s.atlas.ready && canTrack(view)
  const multiple = (e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => modifier(e) || s.additive
  const editingHub = s.editId.startsWith('hub:')
  const editingBadge = s.editId.startsWith('badge:')
  const axis = s.editId.startsWith('lat:') ? 'lat' : s.editId.startsWith('lon:') ? 'lon' : undefined
  const editKey = editingBadge ? s.editId.slice(6) : axis || editingHub ? s.editId.slice(4) : s.editId
  const edit = editKey.startsWith('detail:') ? detailLabel(m, editKey) : s.byId.get(editKey)
  const scope = !print && !fast && !preview
  const box = g && spot ? marquee(g.at, spot) : undefined
  const hover = s.hover && s.byId.get(s.hover)
  const location = pointer && (m.type === 'worldMap' ? mapPosition(m, pointer) : lensPosition(m, pointer))
  const pos = location && over ? pinLocation(m, location.x, location.y) : null
  const hoverTip = hover ? s.title(hover.id, true) + (s.label(hover.id) ? ' · ' + s.label(hover.id) : '') : ''
  const coord =
    pos && Math.abs(pos[1]) <= 90
      ? [
          Math.abs(pos[0]).toFixed(m.type === 'koreaMap' ? 4 : 1) + '°' + (pos[0] >= 0 ? 'E' : 'W'),
          Math.abs(pos[1]).toFixed(m.type === 'koreaMap' ? 4 : 1) + '°' + (pos[1] >= 0 ? 'N' : 'S'),
        ].join('  ')
      : ''
  function release() {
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
  function cancel() {
    const held = gesture.current?.continuation
    release()
    held?.resume()
  }
  const fitSource = s.cardDraft ?? m
  const fitItems = useMemo(
    () => (s.cardDraft ? mapItems(s.cardDraft, s.paths) : s.items),
    [s.cardDraft, s.paths, s.items],
  )
  const {
    w: fitWidth,
    h: fitHeight,
    dx: shiftX,
    dy: shiftY,
  } = cardViewport(fitSource, overviewItems(fitSource, fitItems))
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
    const el = svg.current!
    let timer = 0, wheelFrame = 0
    let zoom: CameraView | undefined
    const queue = projectionQueue()
    function stopFrames() {
      window.clearTimeout(timer)
      cancelAnimationFrame(wheelFrame)
      wheelFrame = 0
    }
    function remember({ prior, map, key }: CameraView) {
      return [...(prior ?? []).slice(-79), { map, key }]
    }
    function settle() {
      if (!zoom) return
      const { base, map, key, prior } = zoom
      const studio = state.current
      zoom = undefined
      stopFrames()
      if (studio.m === base) {
        // React batches the history writes. Only the final camera needs
        // hit paths, but each completed pan still has its own undo step.
        for (const step of prior ?? []) studio.change(step.map, studio.ids, step.key)
        studio.change(map, studio.ids, key)
      }
      show(undefined)
    }
    function project() {
      const view = zoom
      if (!view) return
      const { base, map } = view
      if (map.type !== 'worldMap' || base.type !== 'worldMap' || !canTrack(map)) return settle()
      queue.run({
        map,
        redraw: Math.abs(map.scale / base.scale - 1) > 1e-8,
        current: () => zoom === view,
        commit: settle,
      })
    }
    projectPan.current = (map) => {
      zoom = { base: state.current.m, map }
      show(map)
      project()
    }
    // A second pan can start while the worker is projecting the previous
    // one. Keep the current view on screen and invalidate that reply. On
    // Escape, only discard the unfinished gesture.
    continuePan.current = () => {
      const held = zoom
      if (!held || held.base !== state.current.m) return
      zoom = undefined
      stopFrames()
      show(held.map)
      return {
        map: held.map,
        resume(map) {
          zoom = map ? { base: held.base, map, prior: remember(held) } : { ...held }
          show(zoom.map)
          project()
        },
      }
    }
    // A save, undo or new drag must see even the last wheel delta before
    // the idle timer. Do not rebuild the inspector/history for each sample.
    function flush(e: Event) {
      if (!zoom) return
      const studio = state.current
      if (e instanceof KeyboardEvent && ['Shift', 'Alt', 'Control', 'Meta', ' '].includes(e.key)) return
      if (e instanceof window.PointerEvent && e.isPrimary && e.target instanceof Node && el.contains(e.target) &&
          (e.button === 1 || (e.button === 0 && (studio.space || studio.tool === 'hand'))) &&
          !studio.editId && zoom.base === studio.m && zoom.map.type === 'worldMap' && canTrack(zoom.map)) return
      // Pointer targeting has already happened on the temporary sheet.
      // Resolve it again after the committed hit regions have mounted.
      if (e.type === 'pointerdown' && e.target === el) recheck.current = e
      flushSync(settle)
    }
    function wheel(e: WheelEvent) {
      const studio = state.current
      if (studio.mode === 'print' || studio.editId || gesture.current) return
      e.preventDefault()
      if (studio.cancelDrag.current) return
      const pixels = e.deltaY * (e.deltaMode ? 16 : 1)
      const factor = Math.exp(Math.max(-0.55, Math.min(0.55, -pixels * 0.002)))
      if (factor === 1) return
      const p = local(el, e)
      const base = studio.m
      const m = zoom?.base === base ? zoom.map : base
      const prior = zoom?.base === base ? zoom.key ? zoom.prior : remember(zoom) : undefined
      const detail = m.type === 'worldMap' ? detailAt(m, p) : lensAt(m, p)
      if (!zoom && studio.hover) studio.highlight('')
      if (detail >= 0 && m.type === 'worldMap') {
        studio.focusDetail(detail)
        zoom = { base, map: zoomDetail(m, detail, factor, p), key: 'detail-wheel-' + detail }
      } else if (detail >= 0 && m.type === 'koreaMap') {
        studio.focusDetail(detail)
        zoom = { base, map: zoomLens(m, detail, factor, p), key: 'lens-wheel-' + detail }
      } else zoom = { base, map: moveMap(m, p, p, factor), key: 'wheel', prior }
      if (!wheelFrame) wheelFrame = requestAnimationFrame(() => {
        wheelFrame = 0
        if (zoom?.base === state.current.m) show(zoom.map)
      })
      window.clearTimeout(timer)
      timer = window.setTimeout(project, 140)
    }
    function blur() {
      if (gesture.current) state.current.cancelDrag.current?.()
      settle()
    }
    el.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('pointerdown', flush, true)
    window.addEventListener('keydown', flush, true)
    window.addEventListener('blur', blur)
    return () => {
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('pointerdown', flush, true)
      window.removeEventListener('keydown', flush, true)
      window.removeEventListener('blur', blur)
      continuePan.current = projectPan.current = undefined
      queue.dispose()
      stopFrames()
      cancelAnimationFrame(frame.current)
      state.current.cancelDrag.current = null
    }
  }, [])
  function down(e: PointerEvent<SVGSVGElement>) {
    contextTarget.current = undefined
    if (print || !e.isPrimary || gesture.current) return
    if (zooming && e.button !== 1 && tool !== 'hand') return
    const here = hit(recheck.current === e.nativeEvent ? document.elementFromPoint(e.clientX, e.clientY) : e.target)
    recheck.current = undefined
    // Browsers can round contextmenu coordinates to whole CSS pixels. Near a
    // boundary that can put the menu in a different region than pointerdown.
    if (e.button === 2)
      contextTarget.current = { target: here, x: e.clientX, y: e.clientY, time: e.timeStamp }
    if (e.button > 1) return
    if (s.editId) {
      const focused = document.activeElement
      if (focused instanceof HTMLElement) focused.blur()
      return
    }
    e.preventDefault()
    e.currentTarget.focus({ preventScroll: true })
    const at = local(e.currentTarget, e)
    const inside = here.detail
    let target: MapTarget = here
    if (lensPart(here.part)) s.focusDetail(Number(here.id))
    if (inside != null) s.focusDetail(inside)
    if (here.part === 'detailSource' || here.part === 'detailZoom') s.focusDetail(Number(here.id))
    if (tool === 'hand' || e.button === 1)
      target =
        here.part === 'lensPan'
          ? here
          : inside != null
            ? { part: 'detailPan', id: String(inside) }
            : { part: 'pan', id: '' }
    else if (
      tool === 'detail' ||
      (here.part === 'detailPan' && (tool === 'area' || tool === 'route' || tool === 'point'))
    )
      target = { part: 'background', id: '' }
    if (target.part === 'pinCore') target.scale = zf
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
    const continuation = target.part === 'pan' ? continuePan.current?.() : undefined
    const start = {
      pointer: e.pointerId,
      touch: e.pointerType === 'touch',
      at,
      target,
      start: continuation?.map ?? m,
      continuation,
      ids: s.ids,
      add: multiple(e),
      moved: false,
      action,
    } as Gesture
    if (action === 'ink') {
      start.samples = [s.pen.snap(at, 1 / zf, e)]
      aim(start.samples[0])
    }
    gesture.current = start
    s.cancelDrag.current = cancel
    // Keep the original target for native double clicks. Capture only once
    // movement becomes a drag, so click and double-click remain distinct.
    const node = action === 'ink' ? e.currentTarget : (e.target as SVGElement)
    if (node.setPointerCapture) node.setPointerCapture(e.pointerId)
  }
  function update(g: Gesture, sample: Sample) {
    if (g.action === 'move') show(moveOnMap(state.current, g, zf, sample))
    else if (g.action === 'ink' && g.samples) {
      const end = state.current.pen.snap(sample.p, 1 / zf, {
        ctrlKey: sample.free,
        metaKey: false,
        shiftKey: sample.shift,
        altKey: sample.alt,
        pointerType: g.touch ? 'touch' : 'mouse',
      })
      aim(end)
      trace(strokeTo(g.samples, end))
    } else point(sample.p)
  }
  function strokeTo(samples: RoutePoint[], end: RoutePoint) {
    // Never permanently add a temporary snap to the user's freehand stroke.
    const keep = samples.length > 1 && gap(samples.at(-1)!, end) * zf < 2 ? samples.length - 1 : samples.length
    return [...samples.slice(0, keep), end]
  }
  function placement(p: MapPoint, e: { ctrlKey: boolean; metaKey: boolean; pointerType?: string }) {
    if (!s.magnetic || e.ctrlKey || e.metaKey || (m.type === 'koreaMap' && lensAt(m, p) >= 0)) return
    return s.magnets(p, zf, {
      detail: m.type === 'worldMap' ? detailAt(m, p) : undefined,
      touch: e.pointerType === 'touch',
    })
  }
  function hoverPen(p: MapPoint, e: MouseEvent | KeyboardEvent | PointerEvent) {
    if (tool === 'hand') return
    if (s.drawing) aim(s.pen.snap(p, 1 / zf, e))
    else if (tool === 'point' || tool === 'route') {
      const contact = placement(p, e)
      aim(contact && { ...contact.at, contact })
    }
  }
  // Ctrl/⌘ and Shift change the visible result immediately, even if the
  // pointer has stopped between the last move and mouseup.
  const onModifier = useEffectEvent((e: KeyboardEvent) => {
    if (e.repeat || !['Shift', 'Meta', 'Control', 'Alt'].includes(e.key) || print || s.editId) return
    const active = gesture.current
    if (!active) {
      if (pointer && over) hoverPen(pointer, e)
    } else if (active.moved && (active.action === 'move' || active.action === 'ink') && next.current) {
      if (frame.current) cancelAnimationFrame(frame.current)
      frame.current = 0
      next.current = mapSample(next.current.p, e)
      update(active, next.current)
    }
  })
  useEffect(() => {
    // The modal handles its shortcuts in the bubbling phase and stops them
    // from reaching the page editor.
    const keys = (e: KeyboardEvent) => onModifier(e)
    window.addEventListener('keydown', keys, true)
    window.addEventListener('keyup', keys, true)
    return () => {
      window.removeEventListener('keydown', keys, true)
      window.removeEventListener('keyup', keys, true)
    }
  }, [])
  function move(e: PointerEvent<SVGSVGElement>) {
    if (print || (zooming && !gesture.current)) return
    const g = gesture.current,
      p = local(e.currentTarget, e)
    if (!g) {
      const target = hit(e.target)
      cursor(p)
      hoverPen(p, e)
      const hovered =
        target.lensRegion ??
        (routePart(target) || zonePart(target) || target.part === 'district' || lensPart(target.part)
          ? ''
          : target.id)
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
      if (gap(pos, g.samples.at(-1)!) * zf >= 1.8) g.samples.push(pos)
    }
    next.current = mapSample(p, e)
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
    release()
    if (g.continuation) {
      g.continuation.resume(g.moved ? moveOnMap(s, g, zf, mapSample(p, e)) : undefined)
      if (g.moved) s.feature('drag')
      return
    }
    if (g.action === 'ink' && g.samples) {
      if (g.moved) {
        const end = s.pen.snap(p, 1 / zf, e)
        s.pen.stroke(strokeTo(g.samples, end), 1 / zf)
      } else s.pen.add(s.pen.snap(at, 1 / zf, e), 1 / zf)
      return
    }
    if (lensPart(part) && !g.moved) {
      if (g.target.lensRegion) s.pick(g.target.lensRegion, modifier(e))
      else s.select([])
      s.focusDetail(Number(id))
      s.side('options')
      return
    }
    if (part === 'district' && !g.moved) {
      if (tool === 'stamp') styleDistrict(s, 'stamp', [id])
      s.selectDistricts(g.add ? toggle(s.districts, id) : [id])
      return
    }
    if (g.action === 'detail') {
      const w = m.width * 0.135,
        h = m.height * 0.15
      s.enlarge(g.moved ? marquee(at, p) : { x: at.x - w / 2, y: at.y - h / 2, width: w, height: h })
    } else if (g.moved && g.action === 'move') {
      const map = moveOnMap(s, g, zf, mapSample(p, e))
      if (g.zone) {
        if (map === g.start && g.start === m)
          s.notify(t('영역을 지도 안에서 옮기세요. 지도를 축소하면 더 멀리 옮길 수 있습니다.'))
        else s.change(map, [], undefined, undefined, g.zone)
        s.feature('zone')
        return
      }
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
                part === 'placeLabel' ||
                part === 'readout' ||
                part === 'leaderJoint' ||
                part === 'leaderTip') &&
              !s.ids.includes(id)
            ? [id]
            : s.ids
      if (part === 'pan' && map.type === 'worldMap' && canTrack(map) && projectPan.current) projectPan.current(map)
      else s.change(map, part === 'district' ? [] : selected)
      if (part === 'district') s.selectDistricts([id])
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
    } else if (g.action === 'place') s.addPoint(placement(at, e)?.at ?? at)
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
      part === 'placeLabel' ||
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
    if (lining) return
    const press = contextTarget.current
    contextTarget.current = undefined
    const same =
      press &&
      e.timeStamp - press.time < 1500 &&
      Math.abs(press.x - e.clientX) < 1.1 &&
      Math.abs(press.y - e.clientY) < 1.1
    const target = same ? press.target : hit(e.target)
    const { part, id, detail, tip } = target
    s.paint.context(
      tool === 'paint' && (part === 'region' || part === 'district')
        ? { id, district: part === 'district' }
        : undefined,
    )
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
    if (part === 'district') {
      if (!s.districts.includes(id)) s.selectDistricts(multiple(e) ? union(s.districts, [id]) : [id])
      return
    }
    if (s.districts.length) s.select([])
    if (lensPart(part)) {
      s.select([])
      s.focusDetail(Number(id))
      s.menuDetail(Number(id))
      return
    }
    s.menuDetail(part.startsWith('detail') ? Number(id) : (detail ?? -1))
    if (
      part === 'point' ||
      windTarget(part) ||
      pieTarget(part) ||
      part === 'placeLabel' ||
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
  return (
    <div className="ms-canvas" data-mode={mode} data-tool={tool} data-moving={dragging || undefined}>
      {!print && (
        <div className="ms-hud">
          {tool === 'zone' || s.zone.row ? (
            <ZoneBar s={s} />
          ) : tool === 'track' || s.road.row ? (
            <RouteBar s={s} />
          ) : (
            <span>
              {lining
                ? s.border.hot
                  ? s.border.title(s.border.hot)
                  : s.border.caption
                : s.cardDraft
                  ? t('카드 배치 미리 보기 · 클릭해 적용')
                  : hoverTip || coord || m.width.toFixed(0) + ' × ' + m.height.toFixed(0)}
            </span>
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
              {(fitWidth > m.width || fitHeight > m.height) &&
                fitItems.some((q) => q.row.card || q.pin?.placeLabel) && (
                  <div
                    data-card-paper=""
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      pointerEvents: 'none',
                      background: '#fff',
                      left: ((m.width - fitWidth) / 2 - shiftX) * zf - 8,
                      top: ((m.height - fitHeight) / 2 - shiftY) * zf - 8,
                      width: fitWidth * zf + 16,
                      height: fitHeight * zf + 16,
                    }}
                  />
                )}
              {terrain && <Terrain m={view} quick={fast} z={zf} origin={m} paths={s.paths} />}
              <svg
                ref={svg}
                className="ms-sheet"
                role="application"
                data-card-preview={s.cardDraft ? true : undefined}
                aria-label={t('지도 캔버스')}
                tabIndex={0}
                style={{
                  overflow:
                    lining ||
                    !!frontier ||
                    m.type === 'koreaMap' ||
                    m.enlargements?.length ||
                    coordinateGrid(m) ||
                    m.graticules?.length ||
                    m.pieStyle ||
                    m.windStyle ||
                    s.items.some((q) => q.row.card || q.pin?.placeLabel || q.pin?.readout)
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
                  const { id, part, detail, tip, lensRegion } = hit(e.target)
                  if (part === 'categoryLegend') {
                    s.paint.open(true)
                    return
                  }
                  if (lensRegion && s.byId.has(lensRegion)) {
                    s.select([lensRegion])
                    s.edit(lensRegion)
                    return
                  }
                  if (part === 'district') {
                    s.selectDistricts([id])
                    s.edit('district:' + id)
                    return
                  }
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
                  if (part === 'placeLabel') {
                    s.select([id])
                    s.edit('place:' + (detail == null ? '' : 'detail:' + detail + ':') + id)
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
                  if (part === 'graticuleAngle' && m.type === 'worldMap' && m.graticules) {
                    s.change(
                      {
                        ...m,
                        graticules: m.graticules.map((g, i) => (i === +id ? { ...g, labelAngle: undefined } : g)),
                      },
                      s.ids,
                    )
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
                {terrain ? null : s.atlas.ready &&
                view.type === 'worldMap' &&
                view.divisions?.country === 'world' &&
                !coordinateGrid(view) ? (
                  <ProvinceMotion m={view} quick={fast} />
                ) : (
                  <MapLayer
                    m={
                      s.atlas.ready
                        ? view
                        : view.type === 'koreaMap'
                          ? {
                              ...view,
                              rivers: undefined,
                              districtView: view.districtView && { ...view.districtView, rivers: undefined },
                            }
                          : { ...view, divisions: undefined }
                    }
                    quick={fast}
                  />
                )}
                {scope && tool === 'paint' && mode === 'edit' && s.atlas.ready && (
                  <>
                    <PaintSurface s={s} u={1 / zf} />
                    <MapFurniture m={m} u={1 / zf} categoryOnly />
                  </>
                )}
                {scope && lining && s.atlas.ready && <BoundarySurface s={s} m={m} u={1 / zf} />}
                {(scope || (terrain && fast)) && !lining && (tool !== 'paint' || mode !== 'edit') && (
                  <g display={scope ? undefined : 'none'}>
                    <MapTargets s={s} u={1 / zf} select={tool === 'select'} />
                  </g>
                )}
                {scope && m.type === 'worldMap' && s.waterFocus && <WaterPreview m={m} focus={s.waterFocus} />}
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
                {!print && !fast && (
                  <MapContact
                    m={m}
                    u={1 / zf}
                    snap={
                      preview
                        ? g?.contact
                        : over && (s.drawing || tool === 'point' || tool === 'route')
                          ? ghost?.contact
                          : undefined
                    }
                    zone={tool === 'zone' || !!g?.zone}
                  />
                )}
                {!print && !fast && !preview && frontier && (
                  <LineGizmo s={s} u={1 / zf} controls={frontier.controls} />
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
                {box &&
                  (g?.action === 'box' || g?.action === 'detail') &&
                  (g.action === 'detail' && m.type === 'koreaMap' ? (
                    <circle
                      cx={box.x + box.width / 2}
                      cy={box.y + box.height / 2}
                      r={Math.hypot(box.width, box.height) / 2}
                      className="ms-marquee"
                      vectorEffect="non-scaling-stroke"
                    />
                  ) : (
                    <rect {...box} className="ms-marquee" vectorEffect="non-scaling-stroke" />
                  ))}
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
              {s.editId.startsWith('place:') && <InlinePlace key={s.editId} s={s} z={zf} />}
              {s.editId.startsWith('readout:') && <InlineReadout key={s.editId} s={s} z={zf} />}
              {s.editId.startsWith('wind:') && <InlineWind key={s.editId} s={s} z={zf} />}
              {s.editId.startsWith('pie:') && <InlinePie key={s.editId} s={s} z={zf} />}
              {s.editId.startsWith('graticule:') && m.type === 'worldMap' && (
                <InlineGraticule key={s.editId} s={s} m={m} i={Number(s.editId.slice(10))} z={zf} />
              )}
              {s.editId.startsWith('district:') && <DistrictInput key={s.editId} s={s} z={zf} />}
              {edit &&
                (axis ? (
                  <InlineCoordinate key={s.editId} item={edit} axis={axis} z={zf} s={s} />
                ) : (
                  <InlineLabel key={s.editId} hub={editingHub} badge={editingBadge} s={s} item={edit} z={zf} />
                ))}
            </div>
          </ContextMenu.Trigger>
          {!print &&
            (lining ? (
              <BoundaryContext s={s} restore={() => svg.current?.focus({ preventScroll: true })} />
            ) : rightClick && (tool === 'zone' || s.zone.row) ? (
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
