import { t } from '../../../src/i18n/index'
import type { MapObject } from '../../../src/maps/map-places'
import { duplicateZones, reorderZone } from '../../../src/maps/zones/parts'
import type { MapPoint } from '../../../src/maps/map-edit'
import {
  insertVertex,
  moveZones,
  patchZones,
  pickedZone,
  removeZones,
  setVertices,
  zoneCorners,
  zoneIndices,
  type ZoneSelection,
  type ZoneStyle,
} from '../../../src/maps/zones/edit'

export function zoneActions(
  m: MapObject,
  chosen: ZoneSelection | undefined,
  change: (m: MapObject, pick?: ZoneSelection, key?: string) => void,
  select: (pick?: ZoneSelection) => void,
  notify: (message: string) => void,
) {
  const pick = chosen && m.zones?.[chosen.zone] ? chosen : undefined
  const index = pick?.zone ?? -1
  const row = m.zones?.[index]
  const ids = pick ? zoneIndices(pick) : []
  const points = pick?.points ?? []
  const corner = !!row && points.length > 0 && points.every((i) => row.vertices[i]?.corner)
  function focus(zone = index, points: number[] = []) {
    select({ zone, points })
  }
  function selectAll() {
    if (row)
      focus(
        index,
        row.vertices.map((_, i) => i),
      )
  }
  function choose(i: number, j?: number, multi = false, alt = false) {
    const next = pickedZone(pick, i, j, multi)
    if (alt && j != null && next) change(zoneCorners(m, next), next)
    else select(next)
  }
  function patch(fields: ZoneStyle, key?: string) {
    if (pick) change(patchZones(m, pick, fields), pick, key && 'zone-' + ids.join('-') + '-' + key)
  }
  function at(i: number, axis: 'lon' | 'lat', v: number, k?: string) {
    if (!row) return
    const next = setVertices(m, index, row.vertices.with(i, { ...row.vertices[i], [axis]: v }))
    if (next === m) notify(t('이웃한 꼭짓점과 겹칠 수 없습니다.'))
    else change(next, pick, k && 'zone-' + index + '-' + i + '-' + axis + '-' + k)
  }
  function insert(i: number, point: MapPoint, corner = false) {
    const added = insertVertex(m, i, point, corner)
    if (!added) return notify(t('두 꼭짓점 사이의 선 위를 눌러 주세요. 한 영역에 500개까지 둘 수 있습니다.'))
    change(added.next, added.pick)
  }
  function toggleCorner() {
    if (pick && points.length) change(zoneCorners(m, pick), pick)
  }
  function nudge(x: number, y: number) {
    if (!pick) return
    const next = moveZones(m, pick, { x, y })
    if (next !== m) change(next, pick, 'zone-move-' + ids.join('-') + '-' + points.join('-'))
    else notify(t('영역을 지도 안에서 옮기세요. 지도를 축소하면 더 멀리 옮길 수 있습니다.'))
  }
  function remove(whole = false) {
    if (!pick) return
    const next = removeZones(m, whole ? { ...pick, points: [] } : pick)
    if (next === m) return notify(t('영역에는 꼭짓점이 세 개 이상 필요합니다. 영역 전체를 지우려면 우클릭하세요.'))
    change(next, !whole && points.length ? { zone: index, points: [] } : undefined)
  }
  function layer(dir: number) {
    const shifted = pick && reorderZone(m, pick, dir)
    if (shifted) change(shifted.next, shifted.pick)
  }
  function duplicate() {
    const added = pick && duplicateZones(m, pick)
    if (!added) return
    change(added.next, added.pick)
    if (!added.offset) notify(t('같은 위치에 복제했습니다. 꼭짓점을 움직이거나 방향키로 위치를 조정하세요.'))
  }
  const wash = (): ZoneStyle | undefined => {
    if (!row) return
    const { vertices, name, ...style } = row
    return style
  }
  return {
    row,
    index,
    pick,
    points,
    ids,
    corner,
    focus,
    choose,
    patch,
    at,
    insert,
    toggleCorner,
    selectAll,
    nudge,
    remove,
    duplicate,
    layer,
    wash,
  }
}
