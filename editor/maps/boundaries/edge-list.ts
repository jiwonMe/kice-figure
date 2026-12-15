import { divisionKey } from '../../../src/maps/division-index'
import { countries, divisionPlaces, placeKeys, type Place } from '../../../src/maps/map-places'
import { inScope, pairId, type SharedEdge } from '../../../src/maps/boundaries/network'
import { contrasting, divisionPaint } from '../../../src/maps/boundaries/divisions'
import { overridesFor } from '../../../src/maps/boundaries/edit'
import type { WorldMapMark } from '../../../src/maps/world-types'

export type PairLayer = 'borders' | 'divisions'
const compare = new Intl.Collator('ko', { numeric: true }).compare
export function edgeList(m: WorldMapMark | undefined, layer: PairLayer, edges: SharedEdge[]) {
  const d = m?.divisions
  const domestic = layer === 'divisions' && d
  const names = new Map<string, Place>()
  const keys = new Map<string, string[]>()
  if (edges.length) {
    for (const place of domestic ? divisionPlaces(divisionKey(domestic)) : countries) {
      names.set(place.id, place)
      keys.set(place.id, [...placeKeys(place), place.group ?? ''])
    }
  }
  const rows = edges
    .map((edge) => {
      const [a, b] = edge.ids
      const left = names.get(a),
        right = names.get(b)
      const group =
        domestic && domestic.country === 'world' && domestic.countries?.length !== 1 ? left?.group : undefined
      const title = [left?.name ?? a, right?.name ?? b].sort(compare).join(' · ')
      return { ...edge, name: title, group }
    })
    .sort((a, b) => compare(a.group ?? '', b.group ?? '') || compare(a.name, b.name))
  const index = new Map(rows.map((q) => [q.id, q]))
  const title = (id: string) => index.get(id)?.name ?? id.replace('/', ' · ')
  const find = (text: string) => {
    const terms = text
      .normalize('NFKC')
      .toLowerCase()
      .split(/[\s·,，/–—]+/)
      .flatMap((token) => (/^[a-z]{2,3}-[a-z\d]+$/.test(token) ? [token.replace('-', '')] : token.split('-')))
      .filter(Boolean)
    return (p: SharedEdge) =>
      terms.every((term) => p.ids.some((id) => keys.get(id)?.some((alias) => alias.includes(term))))
  }
  return { rows, index, title, find }
}

/** Dashed edit guides can be selected even when intentionally hidden on paper. */
export function edgeVisibility(m: WorldMapMark | undefined, layer: PairLayer) {
  const overrides = m && overridesFor(m, layer)
  const edits = new Map(overrides?.map((row) => [pairId(...row.ids), row]))
  const d = layer === 'divisions' ? m?.divisions : undefined
  const styles = m && d?.boundaries === 'contrast' ? divisionPaint(m) : undefined
  function hidden({ id, ids }: SharedEdge) {
    if (!m) return true
    const edit = edits.get(id)
    if (edit?.hidden) return true
    if (d) return d.boundaries === 'none' || (!edit && (!!d.borderOverridesOnly || !contrasting(styles, ...ids)))
    return !m.borders || (!edit && !!m.borderOverridesOnly) || !inScope(m, ids)
  }
  return { edits, hidden }
}
