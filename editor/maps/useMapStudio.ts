import { t as tr } from '../../src/i18n/index'
import { useBoundaryTool } from './boundaries/useBoundaryTool'
import { useMapPaint } from './categories/useMapPaint'
import { resolveCategory } from '../../src/maps/categories/model'
import { editRegionStyle } from '../../src/maps/categories/edit'
import { usePointSnapping } from '../canvas/snapping/PointSnapSwitch'
import { sectionSelection } from '../../src/maps/sections/layout'
import { useMapPen } from './routes/useMapPen'
import type { MapRoute } from '../../src/maps/world-types'
import type { ZoneSelection, ZoneStyle } from '../../src/maps/zones/edit'
import { mapMagnets } from '../../src/maps/point-snap'
import { encloseSelection } from '../../src/maps/zones/enclose'
import { zoneActions } from './zones/zoneActions'
import { routeActions } from './routes/routeActions'
import type { RouteSelection } from '../../src/maps/routes/edit'
import { lensPosition } from '../../src/maps/lens/geometry'
import { addLens, lensSelection } from '../../src/maps/lens/edit'
import { pointWindow, regionWindow } from '../../src/maps/enlargement-selection'
import { addDetail, mapPosition, type DetailBox } from '../../src/maps/world-enlargement'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { choiceGroups, validPanelCount } from '../../src/maps/map-choices'
import { divisionKey, divisionGroup } from '../../src/maps/division-index'
import { bareLeader } from '../../src/maps/map-leader'
import { useMapAtlas } from './useMapAtlas'
import { composeKorea } from '../../src/maps/map-compose'
import { metric } from '../workspace/analytics'
import type { Dimensions } from '../../src/workspace/product-events'
import { useMemo, useState, useRef } from 'react'
import { koreaPaths } from '../../src/maps/korea-map'
import { type City, atCity, revealLocation } from '../../src/maps/world-cities'
import { setBackgroundHidden } from '../../src/maps/world-scope'
import { worldPaths, mapProjection } from '../../src/maps/world-map'
import { mapPlaces, shortName, placeName } from '../../src/maps/map-places'
import { type MapMark } from './map-preview'
import {
  rowsOf,
  focusDivisions,
  withWorldDivisions,
  patchRows,
  mapSymbols,
  removeMapItems,
  fontOf,
  mapRound,
  groundPoint,
  moveMap,
  frameCountries,
  framePins,
  frameKoreaPins,
  frameKorea,
} from '../../src/maps/map-edit'
import {
  arrangeLabels,
  labelIssues,
  mapItems,
  changeLabels,
  pinIndex,
  nudgeLabels,
} from '../../src/maps/map-labels'
import type { MapRegion } from '../../src/maps/map-regions'

export const sequences = [
  ['latin', 'A · B · C'],
  ['korean', tr('(가) · (나) · (다)')],
  ['jamo', '㉠ · ㉡ · ㉢'],
  ['circle', '① · ② · ③'],
  ['number', '1 · 2 · 3'],
]
export type Mode = 'edit' | 'proof' | 'print'
export type Tool =
  | 'select'
  | 'stamp'
  | 'hand'
  | 'point'
  | 'area'
  | 'route'
  | 'track'
  | 'zone'
  | 'detail'
  | 'paint'
  | 'border'
type Entry = { districts?: string[]; map: MapMark; ids: string[]; road?: RouteSelection; zone?: ZoneSelection }
type Timeline = { back: Entry[]; now: Entry; next: Entry[]; key?: string; time?: number }
export const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]
export const toggle = (a: string[], id: string) => (a.includes(id) ? a.filter((k) => k !== id) : [...a, id])
export const modifier = (e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) =>
  e.shiftKey || e.ctrlKey || e.metaKey

export type Studio = ReturnType<typeof useMapStudio>
export function useMapStudio(
  initial: MapMark,
  page: { width: number; height: number },
  initialTool: Tool = 'select',
  initialFocus: import('./MapProvider').MapFocus = {},
) {
  const seen = useRef(new Set<string>())
  const map = initial.type === 'koreaMap' ? 'korea' : 'world'
  function feature(feature: Dimensions<'Map Feature'>['feature']) {
    if (seen.current.has(feature)) return
    seen.current.add(feature)
    metric('Map Feature', { feature, map })
  }
  const [stack, history] = useState<Timeline>(() => ({
    back: [],
    now: {
      map: initial,
      ids: (initialFocus.pins ?? []).map((i) => 'pin:' + i),
      road: initialFocus.route == null ? undefined : { route: initialFocus.route, points: [] },
    },
    next: [],
  }))
  const { map: m, ids } = stack.now
  const districts = stack.now.districts ?? []
  function selectDistricts(next: string[]) {
    if (next.length > 1) feature('multiple')
    history((old) => ({ ...old, now: { map: old.now.map, ids: [], districts: next }, key: undefined }))
    notify('')
  }
  const atlas = useMapAtlas(m)
  const [cardDraft, previewCards] = useState<{ source: MapMark; map: MapMark }>()
  const [waterFocus, lightWater] = useState<{ type: 'rivers' | 'lakes'; names: string[] }>()
  const [hover, highlight] = useState('')
  const [detailIndex, focusDetail] = useState(-1)
  const [detailMenu, menuDetail] = useState(-1)
  const [selectedTool, switchTool] = useState<Tool>(initialTool)
  const tool =
    m.type === 'worldMap' && coordinateGrid(m)
      ? selectedTool === 'stamp'
        ? 'point'
        : selectedTool === 'detail' || selectedTool === 'paint' || selectedTool === 'border'
          ? 'select'
          : selectedTool
      : selectedTool
  const [mode, view] = useState<Mode>('edit')
  const [additive, multi] = useState(false)
  const [kind, sequence] = useState('latin')
  const [paintOnStamp, stampFill] = useState(true)
  const [editId, edit] = useState('')
  const [notice, notify] = useState('')
  const [dataOpen, data] = useState(false)
  const [choiceOpen, choices] = useState(false)
  const [sheetOpen, worksheet] = useState(false)
  const [sectionOpen, openSection] = useState(false)
  const [panel, side] = useState<'regions' | 'options' | 'canvas'>('canvas')
  const [space, hold] = useState(false)
  const [routeStart, from] = useState<number>()
  const search = useRef<HTMLInputElement>(null)
  const cancelDrag = useRef<(() => void) | null>(null)
  const scope =
    m.type === 'koreaMap'
      ? JSON.stringify([m.level, m.province, m.provinces, m.include])
      : coordinateGrid(m)
        ? 'coordinate-grid'
        : m.divisions
          ? divisionKey(m.divisions)
          : JSON.stringify([m.include, m.exclude])
  const places = useMemo(() => (scope === 'coordinate-grid' ? [] : mapPlaces(m)), [scope])
  const names = useMemo(() => new Map(places.map((p) => [p.id, p])), [places])
  const rows = useMemo(() => new Map(rowsOf(m).map((r) => [r.id, resolveCategory(r, m.categories)])), [m])
  const paths = useMemo(
    () => (m.type === 'koreaMap' ? koreaPaths(m) : worldPaths(m)),
    [m, atlas.ready],
  )
  const items = useMemo(() => mapItems(m, paths), [m, paths])
  const byId = useMemo(() => new Map(items.map((q) => [q.id, q])), [items])
  const issues = useMemo(() => labelIssues(m, items), [m, items])
  const regions = ids.filter((id) => pinIndex(id) < 0)
  const points = ids.filter((id) => pinIndex(id) >= 0)
  const canCompare =
    regions.length >= 2 &&
    !points.length &&
    (validPanelCount(regions.length) ||
      (() => {
        const groups = choiceGroups(m, regions)
        return validPanelCount(groups.length) && groups.flat().length === regions.length
      })())
  const title = (id: string, full = false) => {
    const place = names.get(id)
    if (place) return full ? placeName(place) : shortName(place)
    const pin = m.pins?.[pinIndex(id)]
    if (pin?.placeLabel) return pin.placeLabel.text
    if (pin?.routeAnchor && pin.symbol === 'none' && !pin.label) {
      const i = pinIndex(id)
      const paths = (m.routes ?? []).flatMap((q, j) => (q.from === i || q.to === i ? [j + 1] : []))
      if (paths.length) {
        const name =
          paths.length > 1
            ? tr('분기점 {0}', (i + 1))
            : m.routes![paths[0] - 1].boundary
              ? tr('경계선 {0}{1}', paths[0], (m.routes![paths[0] - 1].from === i ? tr(' 시작점') : tr(' 끝점')))
              : tr('노선 {0}{1}', paths[0], (m.routes![paths[0] - 1].from === i ? tr(' 출발점') : tr(' 도착점')))
        return full ? name + ' · ' + pin.lon.toFixed(4) + '°, ' + pin.lat.toFixed(4) + '°' : name
      }
    }
    const city = pin && atCity(pin)
    if (city) return full ? city.name + ' · ' + city.country : city.name
    if (pin && full)
      return tr('지점 {0} · {1}°, {2}°', (pinIndex(id) + 1), pin.lon.toFixed(4), pin.lat.toFixed(4))
    return pinIndex(id) >= 0 ? tr('지점 {0}', (pinIndex(id) + 1)) : id
  }
  const label = (id: string) => {
    if (pinIndex(id) >= 0) return m.pins?.[pinIndex(id)]?.label
    const row = rows.get(id)
    return row && bareLeader(row) ? undefined : row?.label
  }
  const marked = useMemo(
    () => [...rows.keys()].filter((id) => names.has(id)).concat((m.pins ?? []).map((_, i) => 'pin:' + i)),
    [m, rows, names],
  )
  const symbols = marked.filter((id) => !!label(id))
  const next = mapSymbols(m, kind, 1)[0]
  const road = routeActions({ m, selected: stack.now.road, change, select, notify })
  const drawing = tool === 'zone' || tool === 'track'
  const section =
    !drawing && !regions.length && atlas.ready && !road.row?.boundary && (road.row || points.length === 2)
      ? sectionSelection(m, points.map(pinIndex), road.index)
      : undefined
  const zone = zoneActions(
    m,
    stack.now.zone,
    (next, pick, key) => change(next, [], key, undefined, pick),
    (pick) => select([], undefined, pick),
    notify,
  )
  const magnetic = usePointSnapping()
  const magnets = useMemo(() => mapMagnets(m, atlas.ready ? undefined : []), [m, atlas.ready])
  const pen = useMapPen(m, tool === 'zone', magnetic, magnets, notify, (map) => {
    if (tool === 'zone') {
      feature('zone')
      switchTool('select')
      change(map, [], undefined, undefined, { zone: map.zones!.length - 1, points: [] })
      return
    }
    feature('track')
    switchTool('select')
    change(map, [], undefined, { route: (map.routes?.length ?? 1) - 1, points: [] })
  })
  const penHistory = drawing && (!!pen.sites.length || pen.canRedo)
  function change(
    map: MapMark,
    selection = ids,
    key?: string,
    road = map.routes === m.routes && !selection.length ? stack.now.road : undefined,
    area = map.zones === m.zones && !selection.length && !road ? stack.now.zone : undefined,
  ) {
    const time = performance.now()
    history((old) => {
      const same = key && key === old.key && time - (old.time ?? 0) < 900
      const keep = !road && !area && !selection.length && map.type === 'koreaMap' && map.districtView
      const now = {
        map,
        ids: selection,
        road,
        zone: area,
        districts: keep ? old.now.districts?.filter((id) => id.startsWith(keep.province)) : undefined,
      }
      if (JSON.stringify(map) === JSON.stringify(old.now.map)) return { ...old, now }
      return { back: same ? old.back : [...old.back.slice(-79), old.now], now, next: [], time, key }
    })
    notify('')
  }
  function select(selected: string[], road?: RouteSelection, area?: ZoneSelection) {
    if (
      selected.length > 1 ||
      (road?.points.length ?? 0) > 1 ||
      (area?.points.length ?? 0) > 1 ||
      area?.others?.length
    )
      feature('multiple')
    history((old) => ({ ...old, now: { map: old.now.map, ids: selected, road, zone: area }, key: undefined }))
    notify('')
  }
  function step(redo = false) {
    cancelDrag.current?.()
    if (penHistory) {
      pen.step(redo)
      return
    }
    history((old) => {
      const entries = redo ? old.next : old.back
      if (!entries.length) return old
      return {
        now: entries.at(-1)!,
        back: redo ? [...old.back, old.now] : old.back.slice(0, -1),
        next: redo ? old.next.slice(0, -1) : [...old.next, old.now],
      }
    })
    edit('')
    highlight('')
    from(undefined)
    notify('')
  }
  function drawBoundary(reuse?: MapRoute) {
    setTool('track', undefined, reuse ?? true)
  }
  function setTool(t: Tool, reuse?: ZoneStyle, boundary: boolean | MapRoute = false) {
    if (t === 'border' && (m.type !== 'worldMap' || coordinateGrid(m))) return
    if (tool === 'border' && t !== 'border' && cancelDrag.current) cancelDrag.current()
    if ((t === 'detail' || t === 'paint') && m.type === 'worldMap' && coordinateGrid(m)) return
    if (t === 'detail' && ((m.type === 'worldMap' ? m.enlargements : m.lenses)?.length ?? 0) >= 8) {
      notify(tr('확대도는 여덟 개까지 놓을 수 있습니다.'))
      return
    }
    if (drawing && tool === t) {
      if (t === 'track' && !!pen.style.boundary !== !!boundary) pen.chooseBrush(boundary)
      return
    }
    if (drawing && pen.sites.length >= pen.minimum && !pen.complete()) return
    if (t === 'zone') {
      pen.begin(undefined, reuse)
      select([])
    } else if (t === 'track') {
      pen.chooseBrush(boundary)
      pen.begin(points.length === 1 ? pinIndex(points[0]) : undefined)
      select([])
    } else {
      pen.begin()
      if (t === 'detail' || t === 'border' || (t !== 'select' && (road.pick || zone.pick || districts.length)))
        select([])
    }
    if (t === 'paint' || t === 'border') side('options')
    switchTool(t)
    view('edit')
    from(undefined)
    edit('')
    notify('')
  }
  function cancelPen() {
    pen.begin()
    switchTool('select')
    notify('')
  }
  function setMode(mode: Mode) {
    if (mode !== 'edit' && drawing) {
      if (pen.sites.length >= pen.minimum) {
        if (!pen.complete()) return
      } else cancelPen()
    }
    if (mode === 'proof' || mode === 'print') feature(mode)
    view(mode)
    hold(false)
    highlight('')
    edit('')
    notify('')
  }
  function style(patch: Partial<MapRegion>, key?: string) {
    if (patch.fill || patch.pattern) feature('shade')
    change(
      patchRows(m, regions, (r) => editRegionStyle(m, r, patch)),
      ids,
      key,
    )
  }
  function mark(which = ids, seq = kind, fill = false) {
    if (!which.length) return
    feature(seq === 'name' ? 'names' : 'stamp')
    const values = mapSymbols(m, seq, which.length, which)
    const changed = changeLabels(m, which, (id, i) => ({ label: seq === 'name' ? title(id) : values[i] }))
    const colored = fill
      ? patchRows(
          changed,
          which.filter((id) => pinIndex(id) < 0),
          (r) => (r.fill || r.category || r.value !== undefined ? r : { ...r, fill: '#c4c4c4' }),
        )
      : changed
    change(colored, which)
    setMode('edit')
  }
  function pick(id: string, mod = false, fromList = false) {
    if (mode === 'print') setMode('edit')
    if (tool === 'paint' && pinIndex(id) < 0 && !mod && !additive) {
      if (paint.action === 'sample') paint.sample({ id })
      else paint.assign([{ id }], paint.action === 'erase', undefined, true)
      return
    }
    if (tool === 'route' && pinIndex(id) >= 0) return connect(pinIndex(id))
    if (tool === 'stamp' && pinIndex(id) < 0 && !mod) {
      if (label(id)) {
        select([id])
        notify(tr('이미 기호가 있습니다. 더블클릭해 수정하세요.'))
        return
      }
      feature('stamp')
      const map = changeLabels(m, [id], () => ({ label: next }))
      const filled = paintOnStamp
        ? patchRows(map, [id], (r) =>
            r.fill || r.category || r.value !== undefined ? r : { ...r, fill: '#c4c4c4' },
          )
        : map
      const result = arrangeLabels(filled, mapItems(filled, paths), [id])
      change(result, union(ids, [id]))
      return
    }
    select(mod || additive ? toggle(ids, id) : [id])
    if (fromList && !byId.has(id)) notify(tr('도곽 밖의 지역입니다. 범위를 넓혀 확인하세요.'))
  }
  function remove() {
    change(removeMapItems(m, ids), [])
    from(undefined)
    edit('')
    highlight('')
  }
  function move(x: number, y: number, key?: string) {
    const labeled = ids.filter((id) => !!label(id) || rows.get(id)?.leaderOnly)
    if (labeled.length) change(nudgeLabels(m, labeled, x, y), ids, key)
  }
  function arrange(all = false) {
    const chosen = ids.filter((id) => !!label(id))
    const targets = all || !chosen.length ? symbols : chosen
    feature('arrange')
    change(arrangeLabels(m, items, targets))
    const count = targets.filter((id) => byId.has(id)).length
    notify(count ? tr('{0}개 기호의 위치를 정리했습니다.', count) : tr('도곽 안에 정리할 기호가 없습니다.'))
  }
  function frame() {
    if (!regions.length && points.length) {
      feature('frame')
      change(m.type === 'koreaMap' ? frameKoreaPins(m, points.map(pinIndex)) : framePins(m, points.map(pinIndex)))
      highlight('')
      return
    }
    if (!regions.length) return
    feature('frame')
    change(m.type === 'koreaMap' ? composeKorea(frameKorea(m, regions)) : frameCountries(m, regions))
    highlight('')
  }
  function connect(i: number) {
    if (!m.pins?.[i]) return
    if (routeStart === undefined || routeStart === i) {
      from(routeStart === i ? undefined : i)
      select(['pin:' + i])
      return
    }
    feature('route')
    const routes = m.routes ?? []
    if (routes.some((r) => (r.from === routeStart && r.to === i) || (r.from === i && r.to === routeStart)))
      notify(tr('두 지점 사이에 이미 경로가 있습니다.'))
    else change({ ...m, routes: [...routes, { from: routeStart, to: i }] }, ['pin:' + routeStart, 'pin:' + i])
    from(i)
  }
  function addPoint(pos: { x: number; y: number }, area?: { rx: number; ry: number }) {
    const ll = groundPoint(m, m.type === 'worldMap' ? mapPosition(m, pos) : lensPosition(m, pos))
    if (!ll) {
      notify(tr('유효한 경위도 안에 지점을 찍어 주세요.'))
      return
    }
    feature(tool === 'route' ? 'route' : 'point')
    const size = fontOf(m),
      pins = m.pins ?? []
    const pin = {
      ...ll,
      label: next,
      dx: 0,
      dy: area ? 0 : mapRound(pos.y > 2 * size ? -1.1 * size : 1.1 * size),
      ...(area ? { area } : { radius: mapRound(Math.max(0.1, size * 0.21)) }),
    }
    const routes =
      tool === 'route' && routeStart !== undefined
        ? [...(m.routes ?? []), { from: routeStart, to: pins.length }]
        : m.routes
    change({ ...m, pins: [...pins, pin], routes }, ['pin:' + pins.length])
    if (tool === 'route') from(pins.length)
  }
  function enclose() {
    const next = encloseSelection(m, ids, paths, items)
    if (next === m) {
      notify(tr('같은 지도 안에서 여백이 있는 지역이나 지점을 선택해 주세요. 삽도는 따로 묶을 수 있습니다.'))
      return
    }
    feature('zone')
    switchTool('select')
    change(next, [], undefined, undefined, { zone: next.zones!.length - 1, points: [] })
    notify(tr('점선으로 묶었습니다. 선 위의 점을 끌어 모양을 다듬어 보세요.'))
  }
  const enlargeLabel =
    m.type === 'koreaMap'
      ? tr('원형 확대도 만들기')
      : points.length
        ? tr('선택 지점 확대도 만들기')
        : tr('선택 지역 확대도 만들기')
  function enlargeSelection() {
    const box =
      m.type === 'koreaMap'
        ? lensSelection(ids, paths, items)
        : points.length
          ? pointWindow(m, points, items)
          : regionWindow(m, regions, paths)
    if (!box) {
      notify(tr('선택이 전도를 벗어나거나 너무 넓습니다. 지도 범위를 조정한 뒤 다시 시도하세요.'))
      return
    }
    enlarge(box, !points.length)
  }
  function enlarge(box: DetailBox, fitted = false) {
    if (m.type === 'koreaMap') {
      const next = addLens(m, box, fitted)
      if (next === m) {
        notify(
          (m.lenses?.length ?? 0) >= 8
            ? tr('확대도는 여덟 개까지 놓을 수 있습니다.')
            : tr('지도 안에서 더 좁은 범위를 선택하세요.'),
        )
        return
      }
      feature('inset')
      setTool('select')
      change(next, [])
      focusDetail(next.lenses!.length - 1)
      side('options')
      return
    }
    const next = addDetail(m, box, fitted)
    if (next === m) {
      notify(
        (m.enlargements?.length ?? 0) >= 8
          ? tr('확대도는 여덟 개까지 놓을 수 있습니다.')
          : tr('지도 안에서 확대할 범위를 지정하세요.'),
      )
      return
    }
    feature('inset')
    setTool('select')
    change(next, [])
    focusDetail(next.enlargements!.length - 1)
    side('options')
  }
  function addCity(city: City, asName: boolean, multiple = false) {
    if (m.type !== 'worldMap') return
    feature('places')
    if (mode === 'print') setMode('edit')
    const { lon, lat, name } = city
    const map = revealLocation(m, city)
    const pins = m.pins ?? []
    const old = pins.findIndex((p) => p.lon === lon && p.lat === lat)
    const i = old < 0 ? pins.length : old
    const id = 'pin:' + i
    if (old >= 0 && map === m) {
      pick(id, multiple)
      if (tool !== 'route') notify(tr('{0} 지점이 이미 있습니다.', name))
      return
    }
    const size = fontOf(m)
    const [x, y] = mapProjection(map)([lon, lat])!
    const label = asName ? name : next
    const w = Math.min(map.width / 2, size * (label.length * 0.49 + 0.3))
    const pin = {
      lon,
      lat,
      label,
      dx: mapRound(Math.min(map.width - w, Math.max(w, x)) - x),
      dy: mapRound(y > size * 2 ? -1.1 * size : 1.1 * size),
      radius: mapRound(Math.max(0.1, size * 0.21)),
    }
    const routes = m.routes ?? []
    const connectFrom =
      tool === 'route' &&
      routeStart !== undefined &&
      routeStart !== i &&
      !routes.some((r) => (r.from === i && r.to === routeStart) || (r.to === i && r.from === routeStart))
        ? routeStart
        : undefined
    const added = {
      ...map,
      pins: old >= 0 ? pins : [...pins, pin],
      routes: connectFrom === undefined ? m.routes : [...routes, { from: connectFrom, to: i }],
    }
    const selection = multiple || additive ? union(ids, [id]) : [id]
    if (old >= 0) change(added, selection)
    else {
      const countries =
        map === m
          ? paths
          : worldPaths(
              map,
              rowsOf(map).map((q) => q.id),
            )
      const items = mapItems(added, countries)
      const issues = labelIssues(added, items)
      change(issues.has(id) ? arrangeLabels(added, items, [id]) : added, selection)
    }
    if (tool === 'route') from(i)
    if (map !== m) notify(tr('{0} 지점이 보이도록 지도 중심을 옮겼습니다.', name))
  }
  function showOnly(ids: string[] = []) {
    if (m.type !== 'worldMap') return
    feature('background')
    const next = { ...m, include: ids.length ? [...new Set(ids)] : undefined, exclude: undefined }
    change(ids.length ? frameCountries(next, ids) : next, [])
    highlight('')
    setTool('select')
    notify(ids.length ? tr('선택한 국가만 표시합니다. 숨긴 국가의 표시는 보관됩니다.') : tr('모든 국가를 복원했습니다.'))
  }
  function background(ids: string[], hidden: boolean) {
    if (m.type !== 'worldMap' || !ids.length) return
    feature('background')
    change(setBackgroundHidden(m, ids, hidden), [])
    highlight('')
    edit('')
    setTool('select')
    notify(
      hidden
        ? tr('{0}개국을 숨겼습니다. 왼쪽에서 국가별로 복원할 수 있습니다.', ids.length)
        : tr('국가와 저장된 표시를 복원했습니다.'),
    )
  }
  function worldLayer(codes?: string[], fit = false) {
    if (m.type !== 'worldMap') return
    feature('worldDivisions')
    const next = withWorldDivisions(m, codes)
    change(fit ? focusDivisions(next, divisionGroup(codes)) : next, [])
    highlight('')
    edit('')
    if (tool !== 'paint') setTool('select')
  }
  function divisions(country: string) {
    if (m.type !== 'worldMap') return
    if (country) feature('divisions')
    const map = country ? focusDivisions(m, country) : { ...m, divisions: undefined }
    change(map, [])
    highlight('')
    edit('')
    setTool('select')
  }
  function zoom(factor: number) {
    const center = { x: m.width / 2, y: m.height / 2 }
    change(moveMap(m, center, center, factor), ids, 'zoom')
  }
  const border = useBoundaryTool({
    m,
    editing: tool === 'border' && mode === 'edit',
    ready: atlas.ready,
    hasRegions: !!regions.length,
    change,
    notify,
    feature,
    cancelDrag,
    activate: () => setTool('border'),
  })
  const paint = useMapPaint({
    m,
    paths,
    change,
    select,
    selectDistricts,
    notify,
    activate: () => setTool('paint'),
    shade: () => {
      feature('paint')
      if (paint.shape !== 'free') feature('paintArea')
    },
  })
  return {
    m,
    paint,
    border,
    page,
    road,
    zone,
    drawing,
    magnets,
    magnetic,
    pen,
    cancelPen,
    feature,
    atlas,
    ids,
    districts,
    selectDistricts,
    hover,
    highlight,
    previewCards,
    cardDraft: cardDraft?.source === m ? cardDraft.map : undefined,
    waterFocus,
    lightWater,
    tool,
    setTool,
    drawBoundary,
    enlarge,
    enclose,
    canEnclose: !!ids.length && !drawing && atlas.ready,
    enlargeLabel,
    enlargeSelection,
    detailIndex,
    focusDetail,
    detailMenu,
    menuDetail,
    mode,
    setMode,
    additive,
    multi,
    kind,
    sequence,
    paintOnStamp,
    stampFill,
    editId,
    edit,
    notice,
    notify,
    dataOpen,
    choiceOpen,
    choices,
    canCompare,
    sheetOpen,
    worksheet,
    canSheet: regions.length >= 1 && regions.length <= 14 && !points.length && !drawing,
    section,
    sectionOpen,
    openSection,
    dialogOpen: dataOpen || choiceOpen || sheetOpen || sectionOpen,
    data,
    panel,
    side,
    space,
    hold,
    routeStart,
    from,
    search,
    cancelDrag,
    places,
    names,
    rows,
    paths,
    items,
    byId,
    issues,
    regions,
    points,
    title,
    label,
    marked,
    symbols,
    next,
    change,
    select,
    step,
    divisions,
    worldLayer,
    showOnly,
    background,
    style,
    mark,
    pick,
    remove,
    move,
    arrange,
    frame,
    connect,
    addPoint,
    addCity,
    zoom,
    canUndo: penHistory ? !!pen.sites.length : !!stack.back.length,
    canRedo: penHistory ? pen.canRedo : !!stack.next.length,
    dirty: m !== initial || (drawing && !!pen.sites.length),
  }
}
