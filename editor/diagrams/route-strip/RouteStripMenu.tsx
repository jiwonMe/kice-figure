import { t as tr } from '../../../src/i18n/index'
import {
  Merge,
  Split,
  ArrowLeftRight,
  Copy,
  Plus,
  MapPinPlus,
  Trash2,
  AlignCenterHorizontal,
  Columns3,
  ArrowDownToLine,
  ArrowUpFromLine,
  MoveHorizontal,
  RotateCcw,
  CaseSensitive,
  UnfoldHorizontal,
} from 'lucide-react'
import type { SelectionTools } from '../../canvas/useSelection'
import { DropdownMenuItem } from '../../components/ui/dropdown-menu'
import {
  addRoute,
  toggleRouteHub,
  hubKey,
  insertStop,
  removeRouteStripPart,
  routeStripPart,
  rowKey,
  legKey,
  stopKey,
  routeTextKey,
  moveStops,
  stopIndex,
  spaceRow,
  patchRow,
  patchStop,
  type RouteChange,
} from '../../../src/diagrams/route-strip/edit'
import { routeRows, routeStops } from '../../../src/diagrams/route-strip/types'
import { routeLayout, fitRouteWidth } from '../../../src/diagrams/route-strip/layout'
import { routeWeights } from '../../../src/diagrams/route-strip/distance'

export function RouteStripMenu({ tools: t }: { tools: SelectionTools }) {
  const m = t.journey
  if (!m) return null
  const keys = t.parts.map((p) => p.focus)
  const parts = keys.map((k) => routeStripPart(m, k)).filter((p) => p != null)
  if (keys.length !== parts.length) return null
  const g = routeLayout(m),
    last = parts.at(-1),
    i = last?.i ?? 0
  const { row, stops, legs } = g.rows[i]
  const j = last && last.kind !== 'row' && last.kind !== 'hub' ? last.j : 0
  const rows = parts.length ? [...new Set(parts.map((p) => p.i))] : [i]
  const menu = (title: string, Icon: typeof Plus, run: () => RouteChange) => (
    <DropdownMenuItem key={title} onSelect={() => t.editJourney(run())}>
      <Icon />
      {title}
    </DropdownMenuItem>
  )
  const items = []
  if (m.hub || m.rows.length > 1)
    items.push(
      menu(m.hub ? tr('도착지 분리') : tr('도착지 하나로 모으기'), m.hub ? Split : Merge, () => ({
        next: toggleRouteHub(m),
        key: m.hub ? rowKey(i) : hubKey,
      })),
    )
  if (last?.kind === 'hub') {
    items.push(
      menu(tr('도착지 위치 초기화'), RotateCcw, () => {
        const { dy, reach, ...hub } = m.hub!
        return { next: { ...m, hub }, key: hubKey }
      }),
    )
    return <>{items}</>
  }
  const allStops = parts.length > 0 && parts.every((p) => p.kind === 'stop' && !p.end)
  if (parts.length < 2) {
    if (row.stops.length < routeStops) {
      const leg =
        last?.kind === 'leg' || (last?.kind === 'text' && last.field === 'distance')
          ? j
          : last?.kind === 'stop' || last?.kind === 'text'
            ? Math.min(j + 1, stops.length - 1)
            : legs.reduce((a, l) => (a.room > l.room ? a : l)).j
      items.push(menu(tr('경유지 추가'), MapPinPlus, () => insertStop(m, i, leg)))
    }
    if (last?.kind === 'stop' && last.stop.label)
      items.push(
        menu(g.hub?.squareStops ? tr('기호 안 글자 옮기기') : tr('원 안 글자 옮기기'), CaseSensitive, () => ({
          next: m,
          key: routeTextKey(i, j, 'label'),
        })),
      )
    if (last?.kind === 'text')
      items.push(
        menu(tr('글자 위치 초기화'), RotateCcw, () => {
          const { dx, dy, ...label } = last.stop[last.field]!
          return { next: patchStop(m, i, j, { [last.field]: label }), key: keys[0] }
        }),
      )
    if (m.rows.length < routeRows) {
      items.push(
        menu(tr('경로 복제'), Copy, () => addRoute(m, i, true)),
        menu(tr('빈 경로 추가'), Plus, () => addRoute(m, i)),
      )
    }
    if (last?.kind === 'row' && m.rows.length > 1)
      items.push(
        menu(tr('경로 삭제'), Trash2, () => ({
          next: removeRouteStripPart(m, rowKey(i))!,
          key: rowKey(Math.max(0, i - 1)),
        })),
      )
  }
  if (allStops) {
    const selected = parts.filter((p) => p.kind === 'stop')
    const below = !selected.every((p) => p.stop.below)
    if (selected.some((p) => p.stop.caption))
      items.push(
        menu(below ? tr('지점명을 아래로') : tr('지점명을 위로'), below ? ArrowDownToLine : ArrowUpFromLine, () => ({
          next: selected.reduce((n, p) => patchStop(n, p.i, p.j, { below }), m),
          keys,
        })),
      )
    if (rows.length === selected.length && rows.length > 1)
      items.push(
        menu(tr('마지막 경유지에 세로 정렬'), AlignCenterHorizontal, () => {
          const x = stops[j].center.x
          return {
            next: selected.reduce(
              (n, p) => moveStops(n, [stopIndex(p.i, p.j)], x - g.rows[p.i].stops[p.j].center.x),
              m,
            ),
            keys,
          }
        }),
      )
    if (selected.length === 1 && rows.length === 1) {
      const linked = g.rows.flatMap((r) =>
        r.stops
          .filter((s) => !s.end && Math.abs(s.center.x - stops[j].center.x) < 0.1)
          .map((s) => stopKey(r.i, s.j)),
      )
      if (linked.length > 1) items.push(menu(tr('같은 열 경유지 선택'), Columns3, () => ({ next: m, keys: linked })))
    }
    items.push(
      menu(selected.length > 1 ? tr('선택한 경유지 삭제') : tr('경유지 삭제'), Trash2, () => ({
        next: selected.sort((a, b) => b.j - a.j).reduce((n, p) => removeRouteStripPart(n, stopKey(p.i, p.j))!, m),
        key: rowKey(i),
      })),
    )
  }
  if (parts.length > 1 && parts.every((p) => p.kind === 'leg'))
    items.push(
      menu(tr('선택한 구간 거리 지우기'), Trash2, () => ({
        next: parts.reduce((n, p) => removeRouteStripPart(n, legKey(p.i, p.j!))!, m),
        keys,
      })),
    )
  const keep = keys.length ? keys : [rowKey(i)]
  if (rows.some((r) => m.rows[r].stops.length > 2)) {
    items.push(
      menu(tr('같은 간격으로 배치'), MoveHorizontal, () => ({
        next: rows.reduce((n, r) => spaceRow(n, r), m),
        keys: keep,
      })),
    )
    if (rows.every((r) => routeWeights(m.rows[r])))
      items.push(
        menu(tr('거리 비례로 배치'), UnfoldHorizontal, () => ({
          next: rows.reduce((n, r) => spaceRow(n, r, 'distance'), m),
          keys: keep,
        })),
      )
  }
  const fit = fitRouteWidth(m, g)
  if (fit > m.width + 0.1 && fit <= 10000)
    items.push(menu(tr('글자에 맞게 폭 넓히기'), UnfoldHorizontal, () => ({ next: { ...m, width: fit }, keys: keep })))
  items.push(
    menu(tr('경로 방향 반전'), ArrowLeftRight, () => ({
      next: rows.reduce((n, r) => patchRow(n, r, { reverse: !m.rows[r].reverse }), m),
      keys: keep,
    })),
  )
  return <>{items}</>
}
