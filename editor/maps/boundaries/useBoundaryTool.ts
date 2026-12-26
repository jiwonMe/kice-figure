import { t } from '../../../src/i18n/index'
import { useMemo, useRef, useState } from 'react'
import {
  changeBoundary,
  clearBoundary,
  dragBoundary,
  lineInk,
  selectedEdges,
  type LinePick,
  type BoundaryHandle,
} from '../../../src/maps/boundaries/edit'
import { edgeIds } from '../../../src/maps/boundaries/network'
import { boundaryFrames } from './frames'
import { countryPairs, divisionPairs, type MapBoundaryStyle, type WorldMapMark } from '../../../src/maps/world-map'
import { type LineLayer, type BoundaryInk } from '../../../src/maps/boundaries/lines'
import { frameCountries } from '../../../src/maps/map-edit'
import { divisionKey, divisionParent } from '../../../src/maps/division-index'
import type { MapObject } from '../../../src/maps/map-places'
import { coordinateGrid } from '../../../src/maps/coordinate-grid'
import { edgeList, edgeVisibility, type PairLayer } from './edge-list'

type Edit = MapBoundaryStyle & { hidden?: boolean }
type Props = {
  m: MapObject
  editing: boolean
  ready: boolean
  hasRegions: boolean
  change: (m: WorldMapMark, ids?: string[], key?: string) => void
  activate: () => void
  notify: (v: string) => void
  feature: (v: 'boundary' | 'countryPair' | 'divisionPair' | 'lineGrip') => void
  cancelDrag: React.MutableRefObject<(() => void) | null>
}
type Drag = {
  start: WorldMapMark
  pick: LinePick
  kind: BoundaryHandle
  origin: BoundaryInk
  target: WorldMapMark
}

export function useBoundaryTool({
  m,
  editing,
  ready,
  hasRegions,
  change,
  activate,
  notify,
  feature,
  cancelDrag,
}: Props) {
  const [target, set] = useState<LinePick>({ layer: 'borders', edges: [] })
  const [hot, highlight] = useState('')
  const [clipboard, save] = useState<BoundaryInk>()
  const [preview, display] = useState<WorldMapMark>()
  const drag = useRef<Drag | undefined>(undefined)
  const world = m.type === 'worldMap' && !coordinateGrid(m) ? m : undefined
  const solo = !!(world?.divisions?.isolate && world.divisions.country !== 'world')
  const layer: LineLayer =
    target.layer === 'divisions' && !world?.divisions
      ? 'borders'
      : solo && target.layer === 'borders'
        ? 'divisions'
        : target.layer
  const listLayer: PairLayer = layer === 'divisions' || solo ? 'divisions' : 'borders'
  const local = listLayer === 'divisions'
  const category = local ? (world?.divisions?.scheme ? t('권역 경계') : t('주·도 경계')) : t('국경선')
  const unitKey = world?.divisions && divisionKey(world.divisions)
  const national = useMemo(
    () => (world && !solo ? countryPairs(world) : []),
    [!!world, solo, world?.joins, world?.include, world?.exclude, world?.divisions?.isolate, unitKey],
  )
  const loadLocal = ready && !!unitKey && (hasRegions || (editing && local))
  const internal = useMemo(() => (loadLocal && world ? divisionPairs(world) : []), [unitKey, loadLocal])
  const activePairs = local ? internal : national
  const {
    rows: pairs,
    index,
    title,
    find,
  } = useMemo(() => edgeList(world, listLayer, activePairs), [listLayer, activePairs])
  const { edits, hidden } = useMemo(() => edgeVisibility(world, listLayer), [world, listLayer])
  const edges = useMemo(
    () => (target.layer === layer ? target.edges.filter((k) => index.has(k)) : []),
    [target, layer, index],
  )
  const pick: LinePick = { layer, edges }
  const frames = useMemo(
    () => (editing && world && ready ? boundaryFrames(world, listLayer) : []),
    [editing, world, ready, listLayer],
  )
  const visible = useMemo(() => new Set(frames.flatMap((f) => f.edges.map((e) => e.id))), [frames])
  const current = preview ?? world
  const ink = current && lineInk(current, pick)
  const last = edges.at(-1)
  const hiddenCount = useMemo(() => edges.filter((id) => hidden(index.get(id)!)).length, [edges, index, hidden])
  const selectionHidden = hiddenCount > 0
  const caption =
    edges.length > 1
      ? t('{0}개 {1}', edges.length, category)
      : last
        ? title(last)
        : layer === 'frame'
          ? t('도곽')
          : layer === 'coast'
            ? t('해안선·외곽선')
            : layer === 'divisions'
              ? world?.divisions?.scheme
                ? t('권역 경계')
                : t('주·도 경계')
              : t('기본 국경선')
  function clear() {
    drag.current = undefined
    display(undefined)
    cancelDrag.current = null
  }
  function start(kind: BoundaryHandle) {
    if (!world || !ink) return
    drag.current = { start: world, kind, pick, origin: ink, target: world }
    cancelDrag.current = clear
    feature('lineGrip')
  }
  function move(delta: number, snap: boolean) {
    const g = drag.current
    if (!g) return
    g.target = changeBoundary(g.start, g.pick, dragBoundary(g.kind, g.origin, delta, snap))
    display(g.target)
  }
  function finish() {
    const g = drag.current
    clear()
    if (g && world === g.start && g.target !== world) change(g.target, [])
  }
  function select(layer: LineLayer, edges: string[] = []) {
    if (drag.current) clear()
    highlight('')
    set({ layer, edges: layer === 'borders' || layer === 'divisions' ? [...new Set(edges)] : [] })
  }
  function open(layer: LineLayer = world?.divisions ? 'divisions' : 'borders', edges: string[] = []) {
    if (!world) return
    activate()
    select(layer, edges)
    feature('boundary')
  }
  function choose(key: string, add = false) {
    if (!index.has(key)) return
    const list = add ? (edges.includes(key) ? edges.filter((k) => k !== key) : [...edges, key]) : [key]
    select(listLayer, list)
    if (list.length) feature(local ? 'divisionPair' : 'countryPair')
  }
  function selectVisible() {
    if (!world) return
    const edges = [...visible]
    select(listLayer, edges)
    if (!edges.length) notify(t('현재 지도 안에 선택할 선이 없습니다.'))
  }
  function fromRegions(ids: string[], mode: 'between' | 'outline' | 'each' = 'between') {
    const parents = [...new Set(ids.map((id) => divisionParent(id) ?? id))]
    return selectedEdges(national, parents, mode)
  }
  function fromDivisions(ids: string[], mode: 'between' | 'outline' | 'each' = 'between') {
    return selectedEdges(internal, ids, mode)
  }
  function openFor(regions: string[]) {
    if (!world?.divisions || !regions.length) {
      open()
      return
    }
    const between = regions.length > 1 ? fromDivisions(regions) : []
    open('divisions', between.length ? between : fromDivisions(regions, 'outline'))
  }
  function patch(value: Edit, key?: string) {
    if (!world) return
    if (edges.length) feature(local ? 'divisionPair' : 'countryPair')
    change(changeBoundary(world, pick, value), [], key && 'ink-' + layer + '-' + edges.join('+') + '-' + key)
  }
  function reset() {
    if (!world) return
    change(clearBoundary(world, pick), [])
  }
  function frame(keys: string[]) {
    if (!world || !keys.length) return
    const ids = [...new Set(keys.flatMap(edgeIds))]
    if (local) {
      change(frameCountries(world, ids), [])
      return
    }
    const framed = frameCountries({ ...world, divisions: undefined }, ids)
    change({ ...framed, divisions: world.divisions }, [])
  }
  function copy() {
    if (!ink) return
    save({ ...ink, casing: ink.casing ?? { stroke: '#ffffff', width: 0 } })
    notify(t('선 모양을 복사했습니다. 다른 선에서 붙여넣으세요.'))
  }
  function paste() {
    if (clipboard) patch(clipboard)
  }
  function showAll() {
    if (world) change({ ...world, borders: true, borderScope: undefined, borderOverridesOnly: undefined }, [])
  }
  function hover(id: string) {
    highlight(id)
  }
  function nudge(kind: BoundaryHandle, amount: number) {
    if (ink) patch(dragBoundary(kind, ink, amount, false), 'nudge-' + kind)
  }
  return {
    solo,
    local,
    category,
    find,
    hidden,
    edits,
    listLayer,
    fromDivisions,
    open,
    openFor,
    layer,
    edges,
    ink,
    selectionHidden,
    hiddenCount,
    hot,
    title,
    caption,
    preview,
    pairs,
    index,
    hover,
    choose,
    select,
    frames,
    visible,
    selectVisible,
    fromRegions,
    patch,
    reset,
    frame,
    fit: () => frame(edges),
    copy,
    paste,
    clipboard,
    showAll,
    start,
    move,
    finish,
    clear,
    nudge,
  }
}
