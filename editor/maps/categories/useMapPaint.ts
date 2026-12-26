import { t } from '../../../src/i18n/index'
import { useMemo, useRef, useState } from 'react'
import type { MapObject } from '../../../src/maps/map-places'
import { regionFill } from '../../../src/maps/map-regions'
import { rowsOf } from '../../../src/maps/map-edit'
import { displayedDivisions, divisionParent, divisionRows } from '../../../src/maps/division-index'
import {
  collectCategories,
  editCategory,
  paintRegions,
  removeCategory,
  reorderCategory,
} from '../../../src/maps/categories/edit'
import {
  applyPalette,
  defaultCategories,
  newCategory,
  sampleStyle,
  type MapPalette,
} from '../../../src/maps/categories/palette'
import type { MapCategory, MapCategories, CategoryLegend } from '../../../src/maps/categories/model'
import { positionCategoryKey, type Footprint } from './position'

export type PaintAction = 'brush' | 'erase' | 'sample'
export type PaintShape = 'free' | 'rect' | 'ellipse' | 'polygon'
type Params = {
  m: MapObject
  paths: Footprint[]
  change: (next: MapObject, selection?: string[], key?: string) => void
  select: (ids: string[]) => void
  selectDistricts: (ids: string[]) => void
  notify: (text: string) => void
  activate: () => void
  shade: () => void
}
export type RegionHit = { id: string; district?: boolean }

export function useMapPaint({ m, paths, change, select, selectDistricts, notify, activate, shade }: Params) {
  const [current, choose] = useState('')
  const [action, mode] = useState<PaintAction>('brush')
  const [shape, draw] = useState<PaintShape>('free')
  const [menu, context] = useState<RegionHit>()
  const [national, byCountry] = useState(false)
  const whole = national && m.type === 'worldMap' && m.divisions?.country === 'world'
  const [emptyOnly, protect] = useState(false)
  const [page, panel] = useState<'palette' | 'legend'>('palette')
  const [stay, remember] = useState<CategoryLegend>()
  const colorFocus = useRef<HTMLButtonElement>(null)
  const set = useMemo(() => m.categories ?? defaultCategories(m), [m])
  const rows = useMemo(
    () =>
      new Map(
        (m.type === 'worldMap' && m.divisions ? displayedDivisions(m) : rowsOf(m)).map((row) => [row.id, row]),
      ),
    [m],
  )
  const districts = useMemo(
    () => new Map((m.type === 'koreaMap' ? m.districtView?.regions : undefined)?.map((r) => [r.id, r])),
    [m],
  )
  const counts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of [...rows.values(), ...districts.values()])
      if (r.category) counts.set(r.category, (counts.get(r.category) ?? 0) + 1)
    return counts
  }, [rows, districts])
  const active = set.groups.find((g) => g.id === current) ?? set.groups[0]
  const rowFor = (hit: RegionHit) => (hit.district ? districts : rows).get(hit.id)
  function pick(id: string) {
    choose(id)
    mode('brush')
    panel('palette')
  }
  function save(next: MapCategories, key?: string) {
    if (next !== set) change({ ...m, categories: next }, undefined, key)
  }
  function protectedArea(hit: RegionHit) {
    if (!emptyOnly) return false
    const row = rowFor(hit)
    return !!row && !!(row.category || row.fill || row.pattern || row.value != null)
  }
  function expand(hits: RegionHit[]): RegionHit[] {
    if (!whole) return hits
    const codes = new Set(hits.map((q) => divisionParent(q.id)))
    return [...codes].flatMap((code) => (code ? divisionRows(code).map(([id]) => ({ id })) : []))
  }
  function assign(hits: RegionHit[], erase = false, target = active.id, byArea = false) {
    const regular: string[] = [],
      local: string[] = []
    for (const hit of byArea ? expand(hits) : hits) {
      if (!erase && protectedArea(hit)) continue
      if (hit.district) local.push(hit.id)
      else regular.push(hit.id)
    }
    const next = paintRegions(m, set, regular, erase ? undefined : target, local)
    if (next === m) {
      if (!erase && emptyOnly && regular.length + local.length === 0) notify(t('빈 곳만 칠하기가 켜져 있습니다.'))
      return
    }
    shade()
    change(next, [])
  }
  function sample(hit: RegionHit) {
    const row = rowFor(hit)
    if (row?.category) {
      pick(row.category)
      notify(t('같은 분류로 이어서 칠할 수 있습니다.'))
      return
    }
    const fill = row && regionFill(row, m.classes)
    if (!fill && !row?.pattern) {
      notify(t('색이나 무늬가 있는 지역을 선택하세요.'))
      return
    }
    const style = { fill: fill ?? m.landFill ?? '#ffffff', pattern: row?.pattern }
    const found = set.groups.find((g) => sampleStyle(g) === sampleStyle(style))
    if (found) pick(found.id)
    else add(style)
  }
  function add(style?: Pick<MapCategory, 'fill' | 'pattern'>) {
    if (set.groups.length >= 64) {
      notify(t('분류가 64개입니다. 비슷한 항목을 먼저 합쳐 주세요.'))
      return
    }
    const group = newCategory(m, set.groups, style)
    save({ ...set, groups: [...set.groups, group] })
    pick(group.id)
  }
  function update(id: string, patch: Partial<Omit<MapCategory, 'id'>>, key?: string) {
    save(editCategory(set, id, patch), key && 'category-' + id + '-' + key)
  }
  function drop(id: string, merge?: string) {
    const prior = set.groups.findIndex((g) => g.id === id)
    const next = removeCategory({ ...m, categories: set }, id, merge)
    if (!m.categories && set.groups.length === 1) return
    change(next, [])
    if (current === id || id === active.id)
      pick(merge ?? next.categories?.groups[Math.max(0, prior - 1)]?.id ?? '')
  }
  function move(id: string, to: number) {
    save(reorderCategory(set, id, to))
  }
  function members(id: string) {
    return [...rows.values()].filter((row) => row.category === id).map((r) => r.id)
  }
  function selectGroup(id: string) {
    const ids = members(id)
    const local = [...districts.values()].filter((r) => r.category === id).map((r) => r.id)
    if (!ids.length && local.length) {
      selectDistricts(local)
      return
    }
    if (!ids.length) {
      notify(t('현재 지도에서 이 분류에 속하는 지역이 없습니다.'))
      return
    }
    select(ids)
    if (local.length) notify(t('기본 지도 지역을 선택했습니다. 확대도의 자치구는 별도로 선택하세요.'))
  }
  function applyPreset(id: MapPalette) {
    save(applyPalette(m, set, id))
    pick(active.id)
  }
  function collect() {
    try {
      const next = collectCategories(m)
      if (next === m) {
        notify(t('아직 분류하지 않은 지역의 색과 무늬가 없습니다.'))
        return
      }
      change(next, [])
      pick(next.categories!.groups[m.categories?.groups.length ?? 0]?.id ?? next.categories!.groups[0].id)
      notify(t('같은 음영과 무늬를 묶었습니다. 이름을 바꿔 범례를 완성하세요.'))
    } catch (e) {
      notify((e as Error).message)
    }
  }
  function legend(patch: Partial<CategoryLegend>, key?: string) {
    const base = set.legend ?? stay ?? positionCategoryKey(m, set, paths)
    save({ ...set, legend: { ...base, ...patch } }, key && 'category-key-' + key)
  }
  function toggleLegend(on: boolean) {
    if (on) legend({})
    else {
      remember(set.legend)
      const { legend, ...next } = set
      save(next)
    }
  }
  function fitLegend() {
    save({ ...set, legend: positionCategoryKey(m, set, paths) })
  }
  function borders() {
    if (m.type === 'koreaMap') change({ ...m, boundaries: m.boundaries === false })
    else if (m.divisions)
      change({
        ...m,
        divisions: { ...m.divisions, boundaries: m.divisions.boundaries === 'none' ? 'all' : 'none' },
      })
    else change({ ...m, borders: !m.borders })
  }
  function open(key = false) {
    activate()
    panel(key ? 'legend' : 'palette')
  }
  function shortcut(k: string) {
    if (/^\d$/.test(k)) {
      const n = (Number(k) || 10) - 1
      const group = set.groups[n]
      if (group) {
        pick(group.id)
        notify(t('{0} 선택', group.text))
      }
      return true
    }
    if (k === 'b') borders()
    else if (k === 'f') {
      mode('sample')
      draw('free')
    } else if (k === 'c') {
      panel('palette')
      requestAnimationFrame(() => colorFocus.current?.click())
    } else if (k === 'x') mode(action === 'erase' ? 'brush' : 'erase')
    else if (k === 's' || k === 'r' || k === 'e' || k === 'p') {
      if (action === 'sample') mode('brush')
      draw(k === 's' ? 'free' : k === 'r' ? 'rect' : k === 'e' ? 'ellipse' : 'polygon')
    } else return false
    return true
  }
  return {
    active,
    set,
    action,
    mode,
    shape,
    draw,
    menu,
    context,
    emptyOnly,
    protect,
    page,
    panel,
    colorFocus,
    counts,
    rowFor,
    protectedArea,
    pick,
    assign,
    whole,
    byCountry,
    expand,
    sample,
    add,
    update,
    drop,
    move,
    members,
    selectGroup,
    applyPreset,
    collect,
    legend,
    toggleLegend,
    fitLegend,
    borders,
    open,
    shortcut,
  }
}
