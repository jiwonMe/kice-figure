import { t } from '../../../src/i18n/index'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { delta } from '../../../src/graphics/geometry-clip'
import { curvePath } from '../../../src/graphics/cubic'
import { polyline } from '../../../src/graphics/projected'
import { directionOf } from '../../../src/graphics/diagram-vector'
import {
  smooth,
  dragHeight,
  profileGeometry,
  elevationAt,
  round,
  clamp,
} from '../../../src/earth/profile/geometry'
import { profileLabels, hasDot, dotSize } from '../../../src/earth/profile/layout'
import { moveControl, moveLevels, moveSites } from '../../../src/earth/profile/edit'
import { windSpans } from '../../../src/earth/profile/flow'
import { editWind } from '../../../src/earth/profile/wind-edit'
import { levelKey, measureKey, siteKey, slopeKey, textKey, windKey, winds } from '../../../src/earth/profile/parts'
import type { TerrainProfileMark as Profile } from '../../../src/earth/profile/types'
import { offsetGrip } from '../../properties/label-handles'
import type { Handle, Drag } from '../../canvas/gizmo'
import type { Path, Change } from '../../model'

type Part =
  | 'site'
  | 'slope'
  | 'level'
  | 'wind'
  | 'start'
  | 'end'
  | 'tangent'
  | 'measure'
  | 'gap'
  | 'height'
  | 'font'
  | 'weight'
  | 'dot'
export type ProfileShape = {
  kind: 'profileGrip'
  part: Part
  tip: string
  value: string
  extent?: { x: number; y: number; w: number; h: number }
  radius?: number
  angle?: number
  d?: string
  to?: Point
  linked?: boolean
}
type Face = Omit<ProfileShape, 'kind' | 'part' | 'tip' | 'value'>
function extent(origin: Point, points: Point[]) {
  const x = points.map((p) => p.x - origin.x),
    y = points.map((p) => p.y - origin.y)
  const left = Math.min(...x),
    top = Math.min(...y)
  return { x: left - 2, y: top - 2, w: Math.max(...x) - left + 4, h: Math.max(...y) - top + 4 }
}
const fmt = (n: number) => String(+n.toFixed(2))
const offset = (q: Point, x: number, y: number) => ({ x: q.x + x, y: q.y + y })
export function profileHandles(m: Profile, base: Path, z: number): Handle[] {
  const g = profileGeometry(m),
    fs = m.fontSize ?? 21
  const lines: Handle[] = [],
    texts: Handle[] = [],
    controls: Handle[] = [],
    sites: Handle[] = []
  const write = (path: Path, value: unknown): Change[] => [[[...base, ...path], value]]
  const grip = (
    list: Handle[],
    p: Point,
    part: Part,
    focus: string | undefined,
    label: string,
    tip: string,
    value: string,
    drag: Drag,
    face: Face = {},
    extras: Partial<Handle> = {},
  ) => {
    list.push({
      x: p.x,
      y: p.y,
      cursor: 'move',
      focus,
      label,
      visual: { kind: 'profileGrip', part, tip, value, ...face },
      drag,
      ...extras,
    })
  }
  const move =
    (indices: number[]): Drag =>
    (dx, dy, shift, precise) => {
      const ids = indices.map((j) => m.points[j].id)
      const next = moveSites(m, ids, dx, dy, { shift, snap: precise ? 0 : 4 / z })
      return indices.flatMap((j) => [
        ...write(['points', j, 'at'], next.points[j].at),
        ...write(['points', j, 'elevation'], next.points[j].elevation),
      ])
    }
  const nudge =
    (i: number): Drag =>
    (x, y, shift) =>
      move([i])(x, y, shift, true)
  const heights =
    (idx: number[]): Drag =>
    (_, y, shift, precise) => {
      const v = elevationAt(m, g.levels[idx[0]].y + y)
      const next = moveLevels(m, idx, shift ? Math.round(v) : precise ? v : dragHeight(m, v))
      return [...write(['levels'], next.levels), ...write(['points'], next.points)]
    }
  for (const [i, l] of g.levels.entries()) {
    const x = Math.min(l.x * 0.5, 15 / z)
    const drag = heights([i])
    grip(
      lines,
      { x, y: l.y },
      'level',
      levelKey(i),
      t('고도선 {0}', (i + 1)),
      l.guide.site ? t('{0} 지점과 고도선 함께 이동', l.guide.site) : t('위아래로 고도 변경 · Shift 정수로 맞추기'),
      fmt(l.value),
      drag,
      { d: 'M' + -x + ' 0H' + (l.x - x), linked: !!l.guide.site, extent: { x: -x, y: -2, w: l.x, h: 4 } },
      { cursor: 'ns-resize', jointDrag: { group: 'profile-level', index: i, move: heights } },
    )
  }
  for (const [i, s] of g.slopes.entries()) {
    const a = m.points[i],
      b = m.points[i + 1],
      mid = s.segment.at(0.5)
    const key = slopeKey(i),
      name = a.id + '–' + b.id
    const d = curvePath([s.segment.a, s.segment.b].map((k) => ({ ...k, ...delta(k, mid) })))
    grip(
      lines,
      mid,
      'slope',
      key,
      t('{0} 경사면', name),
      t('함께 이동 · 더블클릭으로 곡선 위에 점 추가'),
      name,
      move([i, i + 1]),
      { d, extent: extent(mid, [s.segment.a, s.segment.b]) },
      {
        jointDrag: {
          group: 'profile-slope',
          index: i,
          move:
            (ids) =>
            (...args) =>
              move([...new Set(ids.flatMap((j) => [j, j + 1]))])(...args),
        },
      },
    )
    for (const [j, prop, q] of [
      [i, 'outgoing', s.segment.c],
      [i + 1, 'incoming', s.segment.d],
    ] as const) {
      const k = g.knots[j],
        p = m.points[j],
        ratio = p[prop] ?? smooth
      const title = t('{0}{1} 기울기', p.id, (j === i ? t(' 오른쪽') : t(' 왼쪽')))
      grip(
        controls,
        q,
        'tangent',
        undefined,
        title,
        t('손잡이를 끌어 곡률 조절 · Shift 수평'),
        fmt(ratio.run * 100) + '%  ' + fmt(ratio.rise * 100) + '%',
        (x, y, shift) =>
          write(['points', j, prop], moveControl(m, j, prop, offset(q, x, y), shift).points[j][prop]),
        { to: delta(k, q) },
        { showFor: [siteKey(j), key], keepSelection: true, cursor: 'crosshair' },
      )
    }
  }
  for (const [i, k] of g.knots.entries()) {
    const p = m.points[i],
      key = siteKey(i)
    const drag = move([i]),
      value = t('가로 {0}%   고도 {1}', fmt(p.at * 100), fmt(p.elevation))
    const r = hasDot(m, i) ? dotSize(m) : 0
    grip(
      sites,
      k,
      'site',
      key,
      t('{0} 지점', p.id),
      t('지점 이동 · Shift 축 고정 · Ctrl/⌘ 맞춤 해제'),
      value,
      drag,
      { radius: r, to: { x: 0, y: m.height - k.y } },
      { jointDrag: { group: 'profile-sites', index: i, move }, nudge: nudge(i) },
    )
    if (p.measure && k.y < m.height) {
      const h = m.height - k.y
      grip(
        lines,
        { x: k.x, y: k.y + h / 2 },
        'measure',
        measureKey(i),
        t('{0} 높이선', p.id),
        t('위아래로 지점 높이 변경'),
        fmt(p.elevation - (m.datum ?? 0)),
        (_, y, shift, precise) => drag(0, y, shift, precise),
        { d: 'M0 ' + -h / 2 + 'V' + h / 2, extent: { x: -2, y: -h / 2, w: 4, h } },
        { cursor: 'ns-resize' },
      )
    }
    if (r && i === 0)
      grip(
        controls,
        { x: k.x - Math.max(r + 11 / z, 19 / z), y: k.y },
        'dot',
        undefined,
        t('지점 크기'),
        t('좌우로 점 반지름 변경'),
        fmt(r) + ' px',
        (dx, _, shift) => write(['dotRadius'], Math.max(0.25, shift ? Math.round(r - dx) : round(r - dx))),
        { radius: r },
        { cursor: 'ew-resize', keepSelection: true, showFor: ['', key] },
      )
  }
  const flows = winds(m, g)
  const gaps =
    (indices: number[]): Drag =>
    (dx, dy) => {
      const ref = flows[indices[0]].mid.normal
      const d = dx * ref.x + dy * ref.y
      const changes = new Map<number, Profile['points'][number]>()
      for (const i of indices) {
        const f = flows[i],
          p = changes.get(f.i) ?? m.points[f.i]
        const arrows = (p.arrows ?? windSpans(m, g, f.i)).slice()
        arrows[f.j] = { ...arrows[f.j], gap: round(Math.max(0, f.gap + d)) }
        changes.set(f.i, { ...p, arrows })
      }
      return [...changes].map(([i, p]) => [[...base, 'points', i, 'arrows'], p.arrows])
    }
  for (const [index, f] of flows.entries()) {
    const key = windKey(index),
      title = t('바람 {0}', (index + 1))
    const u = m.wind!.direction === 'left' ? -1 : 1
    const shift =
      (type: 'gap' | 'slide' | 'start' | 'end', at: Point): Drag =>
      (x, y) => {
        const next = editWind(m, f, type, offset(at, x, y))
        return next.points.flatMap((p, i) =>
          p.arrows !== m.points[i].arrows ? write(['points', i, 'arrows'], p.arrows) : [],
        )
      }
    const gap = shift('gap', f.mid)
    grip(
      lines,
      f.mid,
      'wind',
      key,
      title,
      t('끌어서 지표와 간격 조절 · Alt 비탈을 따라 이동'),
      t('간격 {0}', fmt(f.gap)),
      gap,
      { d: polyline(...f.line.map((p) => delta(p, f.mid))), extent: extent(f.mid, f.line) },
      {
        handlesAlt: true,
        centerDrag: shift('slide', f.mid),
        jointDrag: { group: 'profile-wind', index, move: gaps },
      },
    )
    const angle = directionOf({ x: 0, y: 0 }, f.mid.normal)
    grip(
      controls,
      f.mid,
      'gap',
      undefined,
      t('{0} 간격', title),
      t('지표에 수직으로 간격 변경'),
      fmt(f.gap),
      gap,
      { angle, to: { x: -f.mid.normal.x * f.gap, y: -f.mid.normal.y * f.gap } },
      { keepSelection: true, showFor: [key] },
    )
    const last = f.line.length - 1
    for (const isTip of [true, false]) {
      const q = isTip ? f.tip : f.tail,
        other = isTip ? f.line[last - 1] : f.line[1]
      const direction = directionOf(other, q)
      const end = isTip === (u === 1)
      grip(
        controls,
        q,
        isTip ? 'end' : 'start',
        undefined,
        title + (isTip ? t(' 머리') : t(' 꼬리')),
        t('능선을 따라 화살표 길이 조절'),
        fmt(f.to - f.from) + ' px',
        shift(end ? 'end' : 'start', q),
        { angle: direction },
        { keepSelection: true, showFor: [key], cursor: 'crosshair' },
      )
    }
  }
  for (const note of profileLabels(m, g)) {
    const h = offsetGrip(
      note.label,
      note.anchor,
      fs,
      [...base, ...note.path],
      textKey(note.path),
      t('{0} 라벨', note.title),
      note.dx,
      note.dy,
    )
    texts.push({ ...h, showFor: undefined })
  }
  const top = { x: m.width + 14 / z, y: 0 }
  const resize = (dy: number) => clamp(m.height - dy, 1, 1e6)
  grip(
    controls,
    top,
    'height',
    undefined,
    t('단면 세로 배율'),
    t('지면을 고정하고 세로 배율 변경'),
    fmt(m.height) + ' px',
    (_, dy, shift) => {
      const h = resize(shift ? Math.round(dy) : dy)
      return [...write(['height'], round(h)), ...write(['y'], round(m.y + m.height - h))]
    },
    { to: { x: -14 / z, y: 0 } },
    { cursor: 'ns-resize', keepSelection: true, showFor: [''] },
  )
  grip(
    controls,
    offset(top, 0, 25 / z),
    'font',
    undefined,
    t('기본 글자 크기'),
    t('위아래로 글자 크기 조절'),
    fmt(fs) + ' px',
    (_, dy, shift) => write(['fontSize'], Math.max(2, shift ? Math.round(fs - dy * 0.35) : round(fs - dy * 0.35))),
    {},
    { cursor: 'ns-resize', keepSelection: true, showFor: [''] },
  )
  const sw = m.strokeWidth ?? 1.15
  grip(
    controls,
    offset(top, 0, 50 / z),
    'weight',
    undefined,
    t('능선 굵기'),
    t('좌우로 선 굵기 조절'),
    fmt(sw) + ' px',
    (x, _, shift) => write(['strokeWidth'], Math.max(0, shift ? Math.round(sw + x / 14) : round(sw + x / 14))),
    {},
    { cursor: 'ew-resize', keepSelection: true, showFor: [''] },
  )
  return [...lines, ...texts, ...controls, ...sites]
}
