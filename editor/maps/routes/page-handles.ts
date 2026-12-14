import type { Handle, Drag } from '../../canvas/gizmo'
import type { Path, Change } from '../../model'
import type { MapGripShape } from '../map-handles'
import type { MapObject } from '../../../src/maps/map-places'
import type { MapPoint } from '../../../src/maps/map-edit'
import { trackWidth } from '../../../src/graphics/route-stroke'
import { insertSite, moveSites, setRoute } from '../../../src/maps/routes/edit'
import { routeKey } from '../../../src/maps/routes/parts'
import { gaugePatch, routeGauges } from '../../../src/maps/routes/stroke-control'
import { visibleSite, routePath } from '../../../src/maps/routes/path'

const round = (n: number) => String(+n.toFixed(3))
const shape = (
  part: MapGripShape['part'],
  tip: string,
  value: string,
  extra: Partial<MapGripShape> = {},
): MapGripShape => ({
  kind: 'mapGrip',
  part,
  tip,
  value,
  width: 0,
  height: 0,
  angle: 0,
  dx: 0,
  dy: 0,
  ...extra,
})

/** An unselected road is a single, generous stroke hit area. Individual
 * vertices appear only on the selected route. Both editors address the
 * same m.routes and use the projected points of the print path. */
export function routeHandles(m: MapObject, base: Path, z: number, ox = 0, oy = 0) {
  const handles: Handle[] = []
  const edits = (next: MapObject): Change[] => (next === m ? [] : [[base, next]])
  const at = (p: MapPoint) => ({ x: p.x + ox, y: p.y + oy })
  for (const [i, r] of (m.routes ?? []).entries()) {
    const g = routePath(m, r)
    if (
      !g ||
      (m.type === 'koreaMap' && !r.via?.length && g.anchors.some((p, j) => !visibleSite(m, g.sites[j], p)))
    )
      continue
    const focus = routeKey(i)
    const title = '노선 ' + (i + 1)
    const showFor = [focus, ...(r.via ?? []).map((_, j) => routeKey(i, j + 1))]
    const list = g.sites.map((_, i) => i)
    const move =
      (points: number[]): Drag =>
      (x, y, shift) =>
        edits(moveSites(m, { route: i, points }, { x, y }, shift))
    const line = g.rulers.reduce((a, b) => (a.length > b.length ? a : b))
    const center = line.at(0.5)
    handles.push({
      ...at(center),
      cursor: 'cell',
      focus,
      label: title + ' 경로',
      drag: move(list),
      click: [],
      grab: (x, y) => {
        const add = insertSite(m, r, { x: center.x + x, y: center.y + y })
        if (!add) return () => []
        const start = setRoute(m, i, add.route)
        return (dx, dy, shift) =>
          edits(moveSites(start, { route: i, points: [add.index] }, { x: dx, y: dy }, shift))
      },
      visual: shape(
        'road',
        '클릭해 경유점 표시 · 더블클릭이나 드래그로 점 추가',
        '경유점 ' + (r.via?.length ?? 0) + '개',
        { d: g.d, dx: center.x, dy: center.y, width: trackWidth(r), clip: [m.width, m.height] },
      ),
    })
    for (const [j, p] of (r.via ?? []).entries()) {
      const point = g.anchors[j + 1]
      if (!visibleSite(m, p, point)) continue
      const index = j + 1
      handles.push({
        ...at(point),
        focus: showFor[index],
        showFor,
        cursor: 'move',
        label: title + ' 경유점 ' + index,
        drag: move([index]),
        jointDrag: { group: focus, index, move },
        visual: shape(
          'waypoint',
          'Shift · Ctrl/⌘로 여러 점 선택 · 두 번 클릭해 모서리 전환',
          round(p.lon) + '°  ' + round(p.lat) + '°',
          { corner: r.mode === 'straight' || p.corner },
        ),
      })
    }
    for (const a of routeGauges(m, r, 1 / z, g)) {
      const drag: Drag = (x, y, shift, _, alt) =>
        edits(setRoute(m, i, { ...r, ...gaugePatch(r, a.part, a.dir, { x, y }, z, shift, alt) }))
      handles.push({
        ...at(a.at),
        cursor: Math.abs(a.dir.x) > 0.7 ? 'ew-resize' : 'ns-resize',
        label: title + ' ' + a.title.replace(/^노선 /, ''),
        handlesAlt: true,
        keepSelection: true,
        showFor,
        drag,
        visual: shape(a.part, '바깥쪽으로 드래그해 확대 · Shift로 큰 단위 · Alt로 정밀 조절', a.value, {
          angle: a.angle,
          stem: a.arm,
        }),
      })
    }
  }
  return handles
}
