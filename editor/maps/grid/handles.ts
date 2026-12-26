import { t } from '../../../src/i18n/index'
import type { GridMapMark as Grid, GridDot } from '../../../src/maps/grid/types'
import { gridLayout } from '../../../src/maps/grid/layout'
import { cellKey, panelKey, dotKey, targetKey, onGrid, resizeGrid, setRoad } from '../../../src/maps/grid/edit'
import type { Handle, Drag } from '../../canvas/gizmo'
import { round, type Path } from '../../model'
import { gridContourHandles } from './contour-handles'

type Part =
  | 'cell'
  | 'dot'
  | 'target'
  | 'road'
  | 'gap'
  | 'size'
  | 'repeat'
  | 'weight'
  | 'radius'
  | 'font'
  | 'title'
  | 'scale'
  | 'move'
  | 'line'
  | 'knot'
  | 'label'
  | 'key'
export type GridGripShape = {
  kind: 'gridGrip'
  part: Part
  tip: string
  value: string
  width?: number
  height?: number
  angle?: number
  radius?: number
  d?: string
  offset?: { x: number; y: number }
}
export type Face = Omit<GridGripShape, 'kind'>
const px = (v: number) => round(v) + ' px'
const step = (v: number, shift?: boolean) => (shift ? Math.round(v / 5) * 5 : round(v))
const above = (v: number, shift?: boolean) => Math.max(0.2, step(v, shift))
export function gridHandles(m: Grid, base: Path, z = 1, focused?: string[]): Handle[] {
  const g = gridLayout(m)
  const { w, h, X, width, height, fs, panels, scale, roadWidth } = g
  const primary: Handle[] = [],
    cells: Handle[] = [],
    details: Handle[] = [],
    marks: Handle[] = [],
    traces: Handle[] = []
  const put = (
    to: Handle[],
    x: number,
    y: number,
    label: string,
    cursor: string,
    face: Face,
    drag: Drag,
    opts: Partial<Handle> = {},
  ) => {
    to.push({ x, y, label, cursor, visual: { kind: 'gridGrip', ...face }, drag, ...opts })
  }
  const write = (path: Path, v: unknown): ReturnType<Drag> => [[[...base, ...path], v]]
  const whole = { showFor: ['', ...panels.map((_, i) => panelKey(i))] }
  const move: Drag = (dx, dy, shift) => [
    ...write(['x'], round(m.x + (shift && Math.abs(dx) < Math.abs(dy) ? 0 : dx))),
    ...write(['y'], round(m.y + (shift && Math.abs(dx) >= Math.abs(dy) ? 0 : dy))),
  ]
  const names = (i: number) => t('{0}번 지도', i + 1)
  // A stable order keeps repeat handles under the pointer while cell count changes.
  for (const vertical of [false, true]) {
    const n = vertical ? m.rows : m.columns,
      pitch = vertical ? h : w
    const axis = vertical ? t('세로') : t('가로'),
      angle = vertical ? 90 : 0
    const direction = vertical ? 'ns-resize' : 'ew-resize'
    const edit = (delta: number) =>
      write([], resizeGrid(m, vertical ? n + delta : m.rows, vertical ? m.columns : n + delta))
    put(
      primary,
      vertical ? X.size / 2 : width + 18 / z,
      vertical ? height + 18 / z : height * 0.33,
      vertical ? t('행 수 조절') : t('열 수 조절'),
      direction,
      {
        part: 'repeat',
        angle,
        tip: vertical
          ? t('끌어 행 추가·삭제 · 줄이면 바깥 자료도 함께 지워집니다')
          : t('끌어 열 추가·삭제 · 줄이면 바깥 자료도 함께 지워집니다'),
        value: vertical ? t('{0}행', n) : t('{0}열', n),
      },
      (dx, dy) => edit(Math.round((vertical ? dy : dx) / (pitch * (vertical ? 1 : panels.length)))),
      { ...whole, nudge: (dx, dy) => edit(Math.sign(vertical ? dy : dx)) },
    )
    put(
      primary,
      vertical ? X.size * 0.74 : width,
      vertical ? height : height * 0.68,
      t('{0} 칸 크기', axis),
      direction,
      { part: 'size', angle, tip: t('모든 지도의 칸 크기 · Shift 정사각형'), value: px(pitch) },
      (dx, dy, shift) => {
        const v = Math.max(2, round(pitch + (vertical ? dy : dx / panels.length) / n))
        const changes = write([vertical ? 'cellHeight' : 'cellWidth'], v)
        if (shift || (!vertical && m.cellHeight == null))
          changes.push(...write([vertical ? 'cellWidth' : 'cellHeight'], shift ? v : h))
        return changes
      },
      whole,
    )
  }
  put(
    primary,
    -15 / z,
    height / 2,
    t('격자 지도 이동'),
    'move',
    { part: 'move', tip: t('지도 전체 이동 · Shift 방향 고정'), value: px(m.x) + ' · ' + px(m.y) },
    move,
  )
  put(
    primary,
    width,
    Math.min(height * 0.16, 28 / z),
    t('격자 값 글자 크기'),
    'ns-resize',
    { part: 'font', tip: t('위로 끌어 글자 확대 · Shift 5씩'), value: px(fs) },
    (_, dy, shift) => write(['fontSize'], above(fs - dy, shift)),
    whole,
  )

  const mark = (i: number, q: GridDot, j: number, shared: boolean) => {
    const p = g.at(q),
      focus = shared ? targetKey(j) : dotKey(i, j),
      label = (shared ? t('공통 기준점 ') : t('{0} 분포점 ', names(i))) + (j + 1)
    const path = shared ? ['targets', j] : ['panels', i, 'dots', j],
      radius = shared ? g.target : g.dot
    const x = panels[i].x + p.x
    const drag: Drag = (dx, dy, shift, precise) => {
      if (shift) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0
        else dx = 0
      }
      const snap = shared && !precise ? Math.min(5 / z, g.unit * 0.18) : 0
      const next = onGrid(g, g.read({ x: p.x + dx, y: p.y + dy }), snap)
      // A horizontal drag must not quantize an off-centre ordinate.
      return write(path, { c: dx ? next.c : q.c, r: dy ? next.r : q.r })
    }
    put(
      marks,
      x,
      p.y,
      label,
      'move',
      {
        part: shared ? 'target' : 'dot',
        radius,
        tip: shared
          ? t('모든 지도의 기준점 이동 · Ctrl/⌘ 자유 이동 · Shift 방향 고정')
          : t('분포점 이동 · Shift 방향 고정'),
        value: t('열 {0} · 행 ', round(q.c)) + round(q.r),
      },
      drag,
      { focus, nudge: (dx, dy) => drag(dx, dy, false, true) },
    )
    put(
      details,
      x + radius + 12 / z,
      p.y,
      t('{0} 반지름', (shared ? t('기준점') : t('분포점'))),
      'ew-resize',
      { part: 'radius', radius, tip: t('같은 종류의 점 크기 조절'), value: px(radius) },
      (dx) => write([shared ? 'targetRadius' : 'dotRadius'], above(radius + dx)),
      { showFor: [focus], keepSelection: true },
    )
  }
  for (const [i, { x, panel, before, field, keyX, keyY }] of panels.entries()) {
    const scope = panelKey(i)
    if (i) {
      const gapKey = ['panels', i, 'gap']
      const target = (v: number, all: boolean) => {
        if (!all) return write(gapKey, v)
        return write([], { ...m, gap: v, panels: m.panels.map(({ gap: _, ...other }) => other) })
      }
      put(
        primary,
        x - before / 2,
        height / 2,
        t('{0}–{1}번 지도 간격', i, (i + 1)),
        'ew-resize',
        { part: 'gap', width: before, height, tip: t('간격 조절 · Shift 모든 간격 맞춤'), value: px(before) },
        (dx, _, shift) => target(Math.max(0, round(before + (2 * dx) / (shift ? 2 * i - 1 : 1))), !!shift),
        { showFor: ['', scope, panelKey(i - 1)] },
      )
    }
    if (panel.title || panel.unit)
      put(
        primary,
        x + X.size / 2,
        -g.titleGap,
        t('{0} 제목', names(i)),
        'ns-resize',
        {
          part: 'title',
          width: X.size,
          height: g.titleSize,
          tip: t('제목 간격 · 더블클릭으로 문구 편집'),
          value: px(g.titleGap),
        },
        (_, dy) => write(['titleGap'], Math.max(g.titleSize / 2, round(g.titleGap - dy))),
        { focus: scope },
      )
    if (panel.key?.length)
      put(
        primary,
        keyX - 8 / z,
        keyY,
        t('{0} 범례 위치', names(i)),
        'move',
        { part: 'key', tip: t('지도 아래 범례 이동'), value: px(keyX - x) + ' · ' + px(keyY - height) },
        (dx, dy) => [
          ...write(['panels', i, 'keyX'], round(keyX - x + dx)),
          ...write(['panels', i, 'keyGap'], round(keyY - height + dy)),
        ],
        { showFor: ['', scope], keepSelection: true },
      )
    if (m.road) {
      const across = m.road.axis === 'y',
        pitch = across ? h : w,
        start = m.road.at * pitch,
        angle = across ? 90 : 0
      const cx = x + (across ? X.size / 2 : start + roadWidth / 2),
        cy = across ? start + roadWidth / 2 : height / 2
      const direction = across ? 'ns-resize' : 'ew-resize'
      const shiftBy = (n: number) => write([], setRoad(m, m.road!.axis, m.road!.at + n))
      put(
        marks,
        cx,
        cy,
        t('공통 도로 위치'),
        direction,
        {
          part: 'road',
          width: roadWidth,
          height: across ? X.size : height,
          angle,
          tip: t('칸 경계로 끌어 모든 도로 이동 · 선택 후 굵기 조절'),
          value: t('{0}{1} 뒤', m.road.at, across ? t('행') : t('열')),
        },
        (dx, dy) => shiftBy(Math.round((across ? dy : dx) / pitch)),
        { focus: 'gRoad', nudge: (dx, dy) => shiftBy(Math.sign(across ? dy : dx)) },
      )
      const a = roadWidth / 2 + 10 / z
      put(
        details,
        cx + (across ? 0 : a),
        cy + (across ? a : 0),
        t('도로 너비'),
        direction,
        { part: 'weight', angle, tip: t('모든 지도에 같은 너비 적용'), value: px(roadWidth) },
        (dx, dy) => write(['road', 'width'], above(roadWidth + (across ? dy : dx) / (across ? 1 : i + 1))),
        { showFor: ['gRoad'], keepSelection: true },
      )
    }
    for (let r = 0; r < m.rows; r++)
      for (let c = 0; c < m.columns; c++) {
        const a = g.cell(c, r),
          focus = cellKey({ i, c, r }),
          label = t('{0} {1}행 {2}열', names(i), (r + 1), (c + 1))
        put(
          cells,
          x + a.x,
          a.y,
          label,
          'cell',
          {
            part: 'cell',
            width: w,
            height: h,
            tip: t('끌어 범위 선택 · 더블클릭 입력 · 우클릭 채우기 · Alt 전체 이동'),
            value: String(panel.values?.[r]?.[c] ?? ''),
          },
          () => [],
          { focus },
        )
      }
    if (panel.title)
      put(
        details,
        x + X.size + 10 / z,
        -g.titleGap,
        t('제목 글자 크기'),
        'ns-resize',
        { part: 'font', tip: t('위로 끌어 각 지도의 제목 확대'), value: px(g.titleSize) },
        (_, dy) => write(['titleSize'], above(g.titleSize - dy)),
        { showFor: [scope], keepSelection: true },
      )
    if (field) traces.push(...gridContourHandles(m, g, i, base, z, focused))
    panel.dots?.forEach((q, j) => mark(i, q, j, false))
    m.targets?.forEach((q, j) => mark(i, q, j, true))
  }
  if (m.legend?.length)
    put(
      details,
      width / 2,
      g.legendY,
      t('공통 범례 간격'),
      'ns-resize',
      { part: 'key', tip: t('위아래로 끌어 공통 범례 이동'), value: px(g.legendGap) },
      (_, dy) => write(['legendGap'], round(g.legendGap + dy)),
      { ...whole, keepSelection: true },
    )
  if (scale) {
    const { x, y, dir, size, offset } = scale
    put(
      marks,
      x,
      y,
      t('축척 위치'),
      'move',
      {
        part: 'scale',
        angle: dir === 1 ? 0 : 90,
        tip: t('아래나 바깥으로 끌어 축척 간격 · 더블클릭으로 거리 편집'),
        value: px(offset),
      },
      (dx, dy) => write(['scale', 'offset'], above(offset + (Math.abs(dx) > Math.abs(dy) ? dx * dir : dy))),
      { focus: 'gScale' },
    )
    put(
      details,
      x + (dir * 16) / z,
      y,
      t('축척 글자 크기'),
      'ns-resize',
      { part: 'font', tip: t('위로 끌어 축척 글자 확대'), value: px(size) },
      (_, dy) => write(['scale', 'fontSize'], above(size - dy)),
      { showFor: ['gScale'], keepSelection: true },
    )
  }
  return [...primary, ...cells, ...traces, ...marks, ...details]
}
