import { useMemo, useRef, useState } from 'react'
import {
  changeBoundary,
  clearBoundary,
  dragBoundary,
  getOverride,
  lineInk,
  selectedEdges,
  type LinePick,
  type BoundaryHandle,
} from '../../../src/maps/boundaries/edit'
import { edgeIds } from '../../../src/maps/boundaries/network'
import { boundaryFrames } from './frames'
import { countryPairs, type MapBoundaryStyle, type WorldMapMark } from '../../../src/maps/world-map'
import { type LineLayer, type BoundaryInk } from '../../../src/maps/boundaries/lines'
import { frameCountries } from '../../../src/maps/map-edit'
import { divisionParent } from '../../../src/maps/division-index'
import { countries, type MapObject } from '../../../src/maps/map-places'
import { coordinateGrid } from '../../../src/maps/coordinate-grid'

const names = new Map(countries.map((p) => [p.id, p.name]))
const title = (id: string) =>
  edgeIds(id)
    .map((k) => names.get(k) ?? k)
    .sort((a, b) => a.localeCompare(b, 'ko'))
    .join(' · ')

type Edit = MapBoundaryStyle & { hidden?: boolean }
type Props = {
  m: MapObject
  editing: boolean
  change: (m: WorldMapMark, ids?: string[], key?: string) => void
  activate: () => void
  notify: (v: string) => void
  feature: (v: 'boundary' | 'countryPair' | 'lineGrip') => void
  cancelDrag: React.MutableRefObject<(() => void) | null>
}
type Drag = {
  start: WorldMapMark
  pick: LinePick
  kind: BoundaryHandle
  origin: BoundaryInk
  target: WorldMapMark
}

export function useBoundaryTool({ m, editing, change, activate, notify, feature, cancelDrag }: Props) {
  const [target, set] = useState<LinePick>({ layer: 'borders', edges: [] })
  const [hot, highlight] = useState('')
  const [clipboard, save] = useState<BoundaryInk>()
  const [preview, display] = useState<WorldMapMark>()
  const drag = useRef<Drag | undefined>(undefined)
  const world = m.type === 'worldMap' && !coordinateGrid(m) ? m : undefined
  const solo = !!(world?.divisions?.isolate && world.divisions.country !== 'world')
  const pairs = useMemo(() => {
    const edges = world && !solo ? countryPairs(world) : []
    return edges.map((e) => ({ ...e, name: title(e.id) })).sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  }, [!!world, solo, world?.joins, world?.include, world?.divisions?.isolate, world?.divisions?.countries])
  const index = useMemo(() => new Map(pairs.map((q) => [q.id, q])), [pairs])
  const pick: LinePick =
    target.layer === 'divisions' && !world?.divisions
      ? { layer: 'borders', edges: [] }
      : solo && target.layer === 'borders'
        ? { layer: 'divisions', edges: [] }
        : { ...target, edges: target.edges.filter((k) => index.has(k)) }
  const { edges, layer } = pick
  const frames = useMemo(() => (editing && world && !solo ? boundaryFrames(world) : []), [editing, world, solo])
  const visible = useMemo(() => new Set(frames.flatMap((f) => f.edges.map((e) => e.id))), [frames])
  const current = preview ?? world
  const ink = current && lineInk(current, pick)
  const last = edges.at(-1)
  const active = current && getOverride(current, last)
  const caption =
    edges.length > 1
      ? edges.length + '개 국경선'
      : last
        ? title(last)
        : layer === 'frame'
          ? '도곽'
          : layer === 'coast'
            ? '해안선·외곽선'
            : layer === 'divisions'
              ? world?.divisions?.scheme
                ? '권역 경계'
                : '주·도 경계'
              : '기본 국경선'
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
    set({ layer, edges: layer === 'borders' ? [...new Set(edges)] : [] })
  }
  function open(layer: LineLayer = 'borders', edges: string[] = []) {
    if (!world) return
    activate()
    select(layer, edges)
    feature('boundary')
  }
  function choose(key: string, add = false) {
    if (!index.has(key)) return
    const list = add ? (edges.includes(key) ? edges.filter((k) => k !== key) : [...edges, key]) : [key]
    select('borders', list)
    if (list.length) feature('countryPair')
  }
  function selectVisible() {
    if (!world || solo) return
    const edges = [...visible]
    select('borders', edges)
    if (!edges.length) notify('현재 지도 안에 선택할 국경선이 없습니다.')
  }
  function fromRegions(ids: string[], mode: 'between' | 'outline' | 'each' = 'between') {
    const parents = [...new Set(ids.map((id) => divisionParent(id) ?? id))]
    return selectedEdges(pairs, parents, mode)
  }
  function patch(value: Edit, key?: string) {
    if (!world) return
    if (edges.length) feature('countryPair')
    change(changeBoundary(world, pick, value), [], key && 'ink-' + layer + '-' + edges.join('+') + '-' + key)
  }
  function reset() {
    if (!world) return
    change(clearBoundary(world, pick), [])
  }
  function frame(keys: string[]) {
    if (!world || !keys.length) return
    const ids = [...new Set(keys.flatMap(edgeIds))]
    const framed = frameCountries({ ...world, divisions: undefined }, ids)
    change({ ...framed, divisions: world.divisions }, [])
  }
  function copy() {
    if (!ink) return
    save({ ...ink, casing: ink.casing ?? { stroke: '#ffffff', width: 0 } })
    notify('선 모양을 복사했습니다. 다른 선에서 붙여넣으세요.')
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
    open,
    layer,
    edges,
    ink,
    active,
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
