import { t } from '../../../src/i18n/index'
import type { Handle, Drag } from '../../canvas/gizmo'
import type { Change, Path } from '../../model'
import type { MapObject } from '../../../src/maps/map-places'
import type { MapPoint } from '../../../src/maps/map-edit'
import { visibleSite } from '../../../src/maps/routes/path'
import { zoneKey } from '../../../src/maps/zones/parts'
import { moveZones, insertVertex } from '../../../src/maps/zones/edit'
import { zonePath, zoneWidth } from '../../../src/maps/zones/path'
import { zoneGauge, dragZoneGauge } from '../../../src/maps/zones/gauge'
import { mapGrip } from '../page-grip'

/** Only the stroke can be hit until the user selects a zone. In particular
 * a land-clipped polygon must not swallow clicks on the surrounding sea. */
export function zoneHandles(m: MapObject, base: Path, z: number, ox: number, oy: number) {
  const bodies: Handle[] = [],
    outlines: Handle[] = [],
    nodes: Handle[] = []
  const at = (p: MapPoint) => ({ x: p.x + ox, y: p.y + oy })
  const edits = (next: MapObject): Change[] => (next === m ? [] : [[base, next]])
  const translate =
    (ids: number[]): Drag =>
    (x, y, shift) =>
      edits(moveZones(m, { zone: ids[0], others: ids.slice(1), points: [] }, { x, y }, shift))
  for (const [i, row] of (m.zones ?? []).entries()) {
    const g = zonePath(m, row)
    if (!g) continue
    const title = t('영역 {0}', (i + 1)),
      focus = zoneKey(i)
    const showFor = [focus, ...row.vertices.map((_, j) => zoneKey(i, j))]
    const xs = g.anchors.map((p) => p.x),
      ys = g.anchors.map((p) => p.y)
    const limit = (v: number, max: number) => Math.min(max, Math.max(0, v))
    const left = limit(Math.min(...xs), m.width),
      right = limit(Math.max(...xs), m.width)
    const top = limit(Math.min(...ys), m.height),
      bottom = limit(Math.max(...ys), m.height)
    const center = { x: (left + right) / 2, y: (top + bottom) / 2 }
    const geometry = {
      d: g.d,
      extent: { w: right - left, h: bottom - top },
      dx: center.x,
      dy: center.y,
      width: zoneWidth(row),
      clip: [m.width, m.height] as [number, number],
    }
    const value = t('{0}꼭짓점 {1}개', (row.name ? row.name + ' · ' : ''), row.vertices.length)
    const common = {
      ...at(center),
      focus,
      drag: translate([i]),
      jointDrag: { group: 'zones', index: i, move: translate },
    }
    bodies.push({
      ...common,
      showFor,
      cursor: 'move',
      label: t('{0} 이동', title),
      visual: mapGrip('zone', t('드래그로 영역 이동 · Shift로 가로 또는 세로 고정'), value, geometry),
    })
    outlines.push({
      ...common,
      cursor: 'cell',
      label: t('{0} 경계', title),
      click: [],
      grab: (x, y) => {
        const add = insertVertex(m, i, { x: center.x + x, y: center.y + y })
        if (!add) return () => []
        const drag: Drag = (dx, dy, shift) => edits(moveZones(add.next, add.pick, { x: dx, y: dy }, shift))
        return { drag, point: at(add.at) }
      },
      visual: mapGrip('zoneEdge', t('클릭해 꼭짓점 표시 · 경계 더블클릭이나 드래그로 점 추가'), value, geometry),
    })
    const move =
      (points: number[]): Drag =>
      (x, y, shift) =>
        edits(moveZones(m, { zone: i, points }, { x, y }, shift))
    for (const [j, p] of row.vertices.entries()) {
      const pt = g.anchors[j]
      if (!visibleSite(m, p, pt)) continue
      nodes.push({
        ...at(pt),
        focus: showFor[j + 1],
        showFor,
        cursor: 'move',
        label: t('{0} 꼭짓점 {1}', title, (j + 1)),
        drag: move([j]),
        jointDrag: { group: focus, index: j, move },
        visual: mapGrip(
          'zoneNode',
          t('드래그해 경계·교점에 맞추기 · Shift 또는 Ctrl/⌘ 클릭으로 여러 점 선택 · 두 번 눌러 모서리 전환'),
          +p.lon.toFixed(4) + '°  ' + +p.lat.toFixed(4) + '°',
          { corner: row.mode === 'straight' || p.corner },
        ),
      })
    }
    const dial = zoneGauge(m, row, 1 / z)
    if (!dial) continue
    nodes.push({
      ...at(dial.at),
      showFor: [focus],
      handlesAlt: true,
      keepSelection: true,
      cursor: 'grab',
      label: title + ' ' + dial.label,
      drag: (x, y, shift, _, alt) =>
        edits(
          dragZoneGauge(
            m,
            { zone: i, points: [] },
            dial.origin,
            dial.at,
            { x: dial.at.x + x, y: dial.at.y + y },
            z,
            shift,
            alt,
          ),
        ),
      visual: mapGrip(
        'zoneInk',
        t('{0} · Shift로 큰 단위 · Alt로 미세 조절', (row.pattern ? t('돌려서 각도 · 당겨서 간격') : t('당겨서 번짐 폭'))),
        dial.value,
        { angle: dial.angle, stem: dial.arm },
      ),
    })
  }
  return [...bodies, ...outlines, ...nodes]
}
