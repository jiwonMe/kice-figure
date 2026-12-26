import { t } from '../../src/i18n/index'
import { editRegionStyle } from '../../src/maps/categories/edit'
import type { Studio } from './useMapStudio'
import { composeKorea } from '../../src/maps/map-compose'
import { districts } from '../../src/maps/korea-geography'
import { districtMap, newDistrictView, type DistrictView } from '../../src/maps/district-view'
import { mapSymbols, patchRows, rowsOf } from '../../src/maps/map-edit'
import type { MapRegion } from '../../src/maps/map-regions'

export function openDistrict(s: Studio, province: string) {
  const m = s.m
  if (m.type !== 'koreaMap') return
  const prev = m.districtView
  const districtView =
    prev?.province === province
      ? prev
      : prev
        ? { ...prev, province, regions: undefined, rivers: undefined }
        : newDistrictView(m, province)
  s.change(prev ? { ...m, districtView } : composeKorea({ ...m, districtView }), [])
  s.feature('inset')
  s.setTool('select')
}
export function changeDistrict(s: Studio, patch: Partial<DistrictView>, key?: string) {
  const m = s.m
  if (m.type === 'koreaMap' && m.districtView)
    s.change({ ...m, districtView: { ...m.districtView, ...patch } }, [], key)
}
export function styleDistrict(
  s: Studio,
  patch: Partial<MapRegion> | 'clear' | 'mark' | 'stamp',
  ids = s.districts,
  key?: string,
) {
  const m = s.m
  if (m.type !== 'koreaMap' || !m.districtView || !ids.length) return
  const child = districtMap(m, m.districtView)
  const labels = patch === 'mark' || patch === 'stamp' ? mapSymbols(m, s.kind, ids.length) : []
  const rows = patchRows(child, ids, (r, i) => {
    if (patch === 'clear') return { id: r.id }
    if (patch === 'stamp' || patch === 'mark')
      return { ...r, label: labels[i], ...(patch === 'stamp' && s.paintOnStamp && { fill: r.fill ?? '#b2b2b2' }) }
    return editRegionStyle(m, r, patch)
  })
  changeDistrict(s, { regions: rowsOf(rows) }, key)
}
export function districtTitle(ids: string[]) {
  return ids.length > 1 ? t('{0}곳 선택', ids.length) : (districts.find((r) => r.id === ids[0])?.name ?? t('시군구 선택'))
}
export function selectAllDistricts(s: Studio) {
  const m = s.m
  if (m.type === 'koreaMap' && m.districtView)
    s.selectDistricts(districts.filter((r) => r.id.startsWith(m.districtView!.province)).map((r) => r.id))
}
