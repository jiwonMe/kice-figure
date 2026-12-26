import { t as tr } from '../../../src/i18n/index'
import { routeLayout } from '../../../src/diagrams/route-strip/layout'
import { routeTotal } from '../../../src/diagrams/route-strip/distance'
import {
  hubKey,
  rowKey,
  stopKey,
  legKey,
  routeTextKey,
  stopIndex,
  stopAddress,
  moveStops,
  insertStop,
} from '../../../src/diagrams/route-strip/edit'
import { routeStops, type RouteStripMark as Strip } from '../../../src/diagrams/route-strip/types'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { offsetGrip } from '../../properties/label-handles'
import type { Handle, Drag } from '../../canvas/gizmo'
import { round, type Change, type Path } from '../../model'

export type RouteShape = {
  kind: 'routeGrip'
  part:
    | 'hub'
    | 'bend'
    | 'stop'
    | 'end'
    | 'row'
    | 'leg'
    | 'radius'
    | 'add'
    | 'gap'
    | 'head'
    | 'wing'
    | 'shaft'
    | 'reverse'
  tip: string
  value: string
  radius?: number
  text?: boolean
  square?: boolean
  open?: boolean
  width?: number
  height?: number
  dir?: number
  path?: string
  origin?: Point
}
const fmt = (n: number) => String(+n.toFixed(2))
const fit = (v: number, min = 1) => round(Math.max(min, v))
export function routeStripHandles(m: Strip, base: Path, z: number): Handle[] {
  const g = routeLayout(m)
  const links: Handle[] = [],
    stations: Handle[] = [],
    labels: Handle[] = [],
    dials: Handle[] = []
  const write = (path: Path, value: unknown): Change[] => [[[...base, ...path], value]]
  const grip = (
    list: Handle[],
    p: Point,
    part: RouteShape['part'],
    label: string,
    tip: string,
    value: string,
    drag: Drag,
    extras: Partial<Handle>,
    face: Partial<RouteShape> = {},
  ) => {
    list.push({
      ...p,
      label,
      cursor: 'move',
      visual: { kind: 'routeGrip', part, value, tip, ...face },
      drag,
      ...extras,
    })
  }
  const move =
    (indices: number[], keyboard = false): Drag =>
    (dx, _dy, shift, precise) => {
      const next = moveStops(m, indices, dx, precise || keyboard ? 0 : 4 / z, shift, g)
      return [...new Set(indices.map((n) => stopAddress(n)[0]))].flatMap((i) =>
        write(['rows', i, 'stops'], next.rows[i].stops),
      )
    }
  const minimum = Math.min(
    m.width,
    Math.max(...g.rows.map((r) => r.stops.reduce((v, s) => v + (s.end ? 1 : 2) * s.radius, g.height))),
  )
  const half = g.height / 2
  for (const { row, dir, stops, legs, labels: captions, i, y, headLength, neck, path, branch } of g.rows) {
    const name = tr('경로 {0}', (i + 1))
    const key = rowKey(i)
    const pathOf = (j: number) => [...base, 'rows', i, 'stops', j]
    const show = [key, ...legs.map((l) => legKey(i, l.j)), ...stops.map((s) => stopKey(i, s.j))]
    const drop: Drag = (_, dy, shift) => write(['rows', i, 'dy'], shift ? 0 : round((row.dy ?? 0) + dy))
    const side = dir > 0 ? 0 : m.width
    const margin = stops[0].radius + 15 / z
    const start = { x: side - dir * margin, y }
    grip(
      links,
      start,
      'row',
      tr('{0} 이동', name),
      tr('위아래로 경로 이동 · Shift 기본 행으로 복귀 · Alt 전체 이동'),
      routeTotal(row) ?? fmt(y),
      drop,
      { focus: key, cursor: 'ns-resize' },
      { dir, path, origin: start, open: !!branch || !!g.line },
    )
    for (const { j, mid, room, distance } of legs) {
      const leg = tr('{0} 구간 {1}', name, j)
      grip(
        links,
        mid,
        'leg',
        leg,
        tr('구간 선택 · 거리 글자 더블클릭 · 우클릭으로 경유지 추가'),
        distance?.text ?? tr('거리 없음'),
        drop,
        { focus: legKey(i, j), cursor: 'ns-resize' },
        { width: Math.max(0, room), height: Math.max(g.height, 10 / z) },
      )
      if (stops.length >= routeStops || room * z < 10) continue
      const below = !!captions.find((t) => t.j === j && t.field === 'distance' && t.box.y > y + half)
      const add = (dx = 0) => {
        const a = stops[j - 1],
          b = stops[j]
        const u = dx === 0 ? 0.5 : Math.max(0.12, Math.min(0.88, 0.5 + dx / (b.center.x - a.center.x)))
        return write([], insertStop(m, i, j, u).next)
      }
      grip(
        dials,
        { x: mid.x, y: y + (below ? -1 : 1) * (half + 12 / z) },
        'add',
        tr('{0}에 경유지 추가', leg),
        tr('클릭해 반으로 나누기 · 좌우로 끌어 분할 위치 변경'),
        distance?.text ?? leg,
        (dx) => add(dx),
        {
          click: () => add(),
          keepSelection: true,
          cursor: 'copy',
          showFor: i === 0 && m.rows.length === 1 ? undefined : show,
        },
        { dir: below ? -1 : 1 },
      )
    }
    for (const { j, center, spec, end, at, radius, bend } of stops) {
      const focus = stopKey(i, j),
        n = stopIndex(i, j)
      const left = center.x === 0
      const resize: Drag = (dx, _dy, shift) => {
        const width = fit(
          shift ? Math.round((m.width + (left ? -dx : dx)) / 10) * 10 : m.width + (left ? -dx : dx),
          minimum,
        )
        return [...write(['width'], width), ...(left ? write(['x'], round(m.x + m.width - width)) : [])]
      }
      const caption = name + ' ' + (end ? (j ? (g.hub ? tr('합류점') : tr('도착지')) : tr('출발지')) : tr('경유지 {0}', j))
      grip(
        stations,
        center,
        bend ? 'bend' : end ? 'end' : 'stop',
        caption,
        bend
          ? tr('좌우로 꺾이는 위치 조절 · 공통 도착지는 고정')
          : end
            ? tr('좌우로 전체 너비 조절 · 더블클릭해 글자 편집')
            : tr('좌우로 이동 · Shift 5% 단위 · Ctrl/⌘ 맞춤 해제'),
        end ? fmt(g.width) : fmt(100 * at) + '%',
        bend && g.hub
          ? (dx, _dy, shift) => {
              const h = g.hub!
              const width = round(
                Math.min(
                  g.width + h.reach - h.minReach,
                  Math.max(minimum, shift ? Math.round((g.width + dx) / 10) * 10 : g.width + dx),
                ),
              )
              return [...write(['width'], width), ...write(['hub', 'reach'], round(h.reach + g.width - width))]
            }
          : end
            ? resize
            : move([n]),
        {
          focus,
          cursor: 'ew-resize',
          ...(end ? {} : { jointDrag: { group: 'route-stop', index: n, move }, nudge: move([n], true) }),
        },
        { radius, text: !!spec.label?.text, dir: left ? -1 : 1, square: g.hub?.squareStops },
      )
      if (bend) continue
      const k = spec.below ? -1 : 1
      grip(
        dials,
        { x: center.x, y: y + k * radius },
        'radius',
        tr('{0} 반지름', caption),
        tr('위아래로 크기 조절 · Shift 같은 종류의 지점 모두 조절'),
        'R ' + fmt(radius),
        (_, dy, shift) => {
          const size = fit(radius + k * dy)
          if (!shift) return write(['rows', i, 'stops', j, 'radius'], size)
          const rows = m.rows.map((r) => ({
            ...r,
            stops: r.stops.map((s, t) => {
              if (end !== (t === 0 || t === r.stops.length - 1)) return s
              const { radius: _, ...rest } = s
              return rest
            }),
          }))
          return [...write([end ? 'endRadius' : 'stopRadius'], size), ...write(['rows'], rows)]
        },
        { cursor: 'ns-resize', showFor: [focus], keepSelection: true },
        { dir: k },
      )
    }
    for (const { j, field, text, origin, size, dy } of captions) {
      const focus = routeTextKey(i, j, field)
      const nameOf =
        field === 'label'
          ? g.hub?.squareStops
            ? tr('기호 안 글자')
            : tr('원 안 글자')
          : field === 'distance'
            ? tr('거리')
            : tr('지점명')
      const grip = offsetGrip(
        text,
        origin,
        size,
        [...pathOf(j), field],
        focus,
        name + ' ' + nameOf + ' ' + text.text,
        0,
        dy,
      )
      grip.showFor = field === 'caption' ? undefined : field === 'label' ? [focus] : [legKey(i, j), focus]
      labels.push(grip)
    }
    const showFor = i === 0 ? undefined : show
    const dial = { keepSelection: true, showFor }
    const sign = dir > 0 ? -1 : 1
    if (branch && g.hub) {
      const { u, normal, top, bottom } = branch
      const h = g.hub
      const cursor = Math.abs(u.x) > Math.abs(u.y) ? 'ew-resize' : 'ns-resize'
      grip(
        dials,
        top,
        'wing',
        tr('{0} 화살촉 폭', name),
        tr('화살표와 직각으로 끌어 폭 조절'),
        fmt(g.headWidth),
        (dx, dy) => write(['hub', 'headWidth'], fit(g.headWidth - 2 * (dx * normal.x + dy * normal.y), g.height)),
        { ...dial, cursor: cursor === 'ew-resize' ? 'ns-resize' : 'ew-resize' },
      )
      grip(
        dials,
        bottom,
        'head',
        tr('{0} 화살촉 길이', name),
        tr('화살표 방향으로 끌어 길이 조절'),
        fmt(h.headLength),
        (dx, dy) => write(['hub', 'headLength'], fit(h.headLength - (dx * u.x + dy * u.y))),
        { ...dial, cursor },
      )
    } else if (!g.line) {
      grip(
        dials,
        { x: neck, y: y + (sign * g.headWidth) / 2 },
        'wing',
        tr('{0} 화살촉 폭', name),
        tr('위아래로 화살촉 폭 조절'),
        fmt(g.headWidth),
        (_, dy) => write(['headWidth'], fit(g.headWidth + sign * dy * 2, g.height)),
        { ...dial, cursor: 'ns-resize' },
      )
      grip(
        dials,
        { x: neck, y: y - (sign * g.headWidth) / 2 },
        'head',
        tr('{0} 화살촉 길이', name),
        tr('좌우로 화살촉 길이 조절'),
        fmt(headLength),
        (dx) => write(['headLength'], fit(headLength - dir * dx)),
        { ...dial, cursor: 'ew-resize' },
        { dir },
      )
    }
    const roomy = legs.reduce((best, l) => (l.room > best.room ? l : best))
    if (roomy.room * z >= 14)
      grip(
        dials,
        { x: roomy.mid.x, y: y - half },
        'shaft',
        name + (g.line ? tr(' 측선 굵기') : tr(' 화살표 두께')),
        tr('위아래로 몸통 두께 조절'),
        fmt(g.height),
        (_, dy) =>
          write(
            g.line ? ['line', 'strokeWidth'] : g.hub ? ['hub', 'lineWidth'] : ['height'],
            fit(g.height - 2 * dy, g.hub || g.line ? 0.1 : 1),
          ),
        { ...dial, cursor: 'ns-resize' },
      )
    grip(
      dials,
      { x: side - dir * margin, y: y + 19 / z },
      'reverse',
      tr('{0} 방향 반전', name),
      tr('지점 순서와 거리를 유지하고 반대로 그리기'),
      row.reverse ? '←' : '→',
      () => [],
      {
        cursor: 'pointer',
        showFor: [key],
        keepSelection: true,
        click: () => write(['rows', i, 'reverse'], !row.reverse),
      },
      { dir },
    )
  }
  if (g.hub) {
    const { center, reach, dy, radius, gap, minReach } = g.hub
    const moveHub: Drag = (dx, v, shift, precise) => {
      const y = shift && Math.abs(dx) > Math.abs(v) ? dy : dy + v
      return [
        ...write(['hub', 'reach'], fit(reach + (shift && Math.abs(dx) <= Math.abs(v) ? 0 : dx), minReach)),
        ...write(['hub', 'dy'], !precise && Math.abs(y) * z < 4 && v && y !== dy ? 0 : round(y)),
      ]
    }
    grip(
      stations,
      center,
      'hub',
      tr('공통 도착지'),
      tr('더블클릭 이름 편집 · Shift 축 고정 · Ctrl/⌘ 중앙 맞춤 해제'),
      g.hub.label.text,
      moveHub,
      { focus: hubKey },
      { radius },
    )
    grip(
      dials,
      { x: center.x + radius, y: center.y },
      'radius',
      tr('공통 도착지 반지름'),
      tr('좌우로 도착지 원 크기 조절'),
      'R ' + fmt(radius),
      (dx) => write(['hub', 'radius'], fit(radius + dx)),
      { cursor: 'ew-resize', keepSelection: true },
    )
    const dragGap: Drag = (_, v) => write(['hub', 'gap'], fit(gap + v, 0))
    grip(
      dials,
      { x: center.x, y: center.y + radius + gap },
      'shaft',
      tr('화살촉과 원 간격'),
      tr('점선 가이드로 도착지와 화살표 사이의 여백 조절'),
      fmt(gap),
      dragGap,
      { cursor: 'ns-resize', keepSelection: true, showFor: [hubKey] },
      { height: gap },
    )
  }
  if (g.rows.length > 1) {
    const i = 1
    const spans = g.rows.map((r) => r.stops.find((s) => s.center.x === 0)!.radius)
    grip(
      dials,
      { x: -Math.max(...spans) - 16 / z, y: (g.rows[0].y + g.rows[i].y) / 2 },
      'gap',
      tr('전체 경로 간격'),
      tr('위아래로 모든 경로 간격 조절'),
      fmt(g.gap),
      (_, dy) => write(['rowGap'], fit(g.gap + dy)),
      { cursor: 'ns-resize', keepSelection: true },
    )
  }
  if (g.box) {
    const { x, y, width, height, px, py } = g.box
    for (const wide of [true, false]) {
      dials.push({
        x: x + width * (wide ? 1 : 0.5),
        y: y + height * (wide ? 0.5 : 1),
        cursor: wide ? 'ew-resize' : 'ns-resize',
        label: wide ? tr('범례 좌우 여백') : tr('범례 상하 여백'),
        focus: rowKey(0),
        visual: { kind: 'deviceEdge', angle: wide ? 0 : 90, value: wide ? px : py },
        drag(dx, dy, shift) {
          const value = fit(wide ? px + dx : py + dy, 0)
          return shift
            ? write(['line', 'frame'], { ...m.line!.frame, paddingX: value, paddingY: value })
            : write(['line', 'frame', wide ? 'paddingX' : 'paddingY'], value)
        },
      })
    }
  }
  return [...links, ...stations, ...labels, ...dials]
}
