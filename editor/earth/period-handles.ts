import { t as tr } from '../../src/i18n/index'
import type { PeriodChartMark } from '../../src/earth/period-types'
import { periodLayout } from '../../src/earth/period-geometry'
import { moveBoundary } from '../../src/earth/period-edit'
import { round, type Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'
import { offsetGrip } from '../properties/label-handles'

export function periodHandles(m: PeriodChartMark, base: Path) {
  const { rows, ticks, key, title, titleOffset, fs, point, vertical, extent, heading, length, min, max, scale } =
    periodLayout(m)
  const cells: Handle[] = [],
    edges: Handle[] = [],
    labels: Handle[] = [],
    sizes: Handle[] = []
  const cursor = vertical ? 'ns-resize' : 'ew-resize',
    cross = vertical ? 'ew-resize' : 'ns-resize'
  const along = (dx: number, dy: number) => (vertical ? dy : dx),
    across = (dx: number, dy: number) => (vertical ? dx : dy)
  const move: Drag = (dx, dy) => [
    [[...base, 'x'], round(m.x + dx)],
    [[...base, 'y'], round(m.y + dy)],
  ]
  const body = (
    q: { center: { x: number; y: number }; width: number; height: number },
    focus: string,
    label: string,
    from: number,
    to: number,
    drag = move,
  ) => {
    cells.push({
      ...q.center,
      focus,
      label,
      cursor: 'move',
      drag,
      visual: { kind: 'periodCell', width: q.width, height: q.height, from, to },
    })
  }
  const groups = ['', 'diagram']
  for (const r of rows) {
    const { row, i, periods, near, far, center } = r
    const root = [...base, 'rows', i],
      rowId = 'row:' + i,
      name = tr('{0}행', i + 1),
      scope = [rowId, ...periods.map((p) => 'period:' + i + ':' + p.j)]
    if (r.title) {
      body(r.title, rowId, tr('{0} 이름', name), near, far)
      if (row.title)
        labels.push(offsetGrip(row.title, r.title.center, fs, [...root, 'title'], rowId, tr('{0} 표기 이동', name)))
    }
    for (const { j, rect, p, label, from, to, b, final, anchor } of periods) {
      const focus = scope[j + 1],
        path = [...root, 'periods', j]
      const cell = name + ' · ' + (p.label?.text.replaceAll('\n', ' ') || tr('구간 {0}', (j + 1)))
      body(rect, focus, cell, from, to)
      if (label) labels.push(offsetGrip(label, anchor, fs, [...path, 'label'], focus, tr('{0} 표기 이동', cell)))
      if (final) continue
      const shared = rows.some((v) => v.i !== i && v.periods.some((s) => s.to === to))
      const drag = (delta: number, free: boolean, snap: number): ReturnType<Drag> => [
        [[...base, 'rows'], moveBoundary(m, i, j, to + delta / scale, free, snap).rows],
      ]
      edges.push({
        ...point(b, center),
        focus,
        label: tr('{0} 경계 {1}', name, (j + 1)),
        cursor,
        visual: {
          kind: 'periodBreak',
          vertical,
          shared,
          value: to,
          rowSize: row.thickness,
          from: -center,
          to: extent - center,
        },
        showFor: [...groups, ...scope],
        drag: (dx, dy, shift) => drag(along(dx, dy), !!shift, 5),
        nudge: (dx, dy) => drag(along(dx, dy), false, 0),
      })
    }
    sizes.push({
      ...point(length * 0.5, far),
      cursor: cross,
      focus: rowId,
      label: tr('{0} 두께', name),
      showFor: scope,
      visual: { kind: 'periodSize', vertical: !vertical, length, value: row.thickness },
      drag: (dx, dy) => [[[...root, 'thickness'], Math.max(0.1, round(row.thickness + across(dx, dy)))]],
    })
  }
  sizes.push({
    ...point(length, extent / 2),
    cursor,
    focus: 'diagram',
    label: tr('시간축 길이'),
    showFor: groups,
    visual: { kind: 'periodSize', vertical, length: extent, value: length },
    drag: (dx, dy) => [[[...base, 'length'], Math.max(1, round(length + along(dx, dy)))]],
  })
  if (heading)
    sizes.push({
      ...point(-heading, extent / 2),
      cursor,
      focus: 'diagram',
      label: tr('제목 칸 크기'),
      showFor: groups,
      visual: { kind: 'periodSize', vertical, length: extent, value: heading, invert: true },
      drag: (dx, dy) => [[[...base, 'heading'], Math.max(1, round(heading - along(dx, dy)))]],
    })
  if (m.title)
    labels.push({
      ...offsetGrip(m.title, title, fs, [...base, 'title'], 'title', tr('축 이름'), titleOffset.x, titleOffset.y),
      showFor: undefined,
    })
  for (const { t, i, h, tip, offset } of ticks) {
    const focus = 'tick:' + i,
      label = tr('시점 {0}', (i + 1)),
      path = [...base, 'ticks', i]
    if (t.label)
      labels.push({
        ...offsetGrip(t.label, tip, fs, [...path, 'label'], focus, tr('{0} 표기', label), offset.x, offset.y),
        showFor: undefined,
      })
    edges.push({
      ...tip,
      focus,
      label,
      cursor,
      visual: { kind: 'timeTick', vertical, length: h, depth: extent, value: t.at },
      drag: (dx, dy) => [[[...path, 'at'], Math.min(max, Math.max(min, t.at + along(dx, dy) / scale))]],
    })
  }
  if (key) {
    body(key.rect, 'key', tr('범례 견본'), 0, key.width, (x, y) => [
      [[...base, 'key', 'x'], round(key.x + x)],
      [[...base, 'key', 'y'], round(key.y + y)],
    ])
    if (key.label)
      labels.push({
        ...offsetGrip(
          key.label,
          key,
          fs,
          [...base, 'key', 'label'],
          'key',
          tr('범례 표기'),
          key.width / 2 + fs * 1.14,
        ),
        showFor: undefined,
      })
  }
  return [...cells, ...labels, ...edges, ...sizes]
}
