import { t } from '../../src/i18n/index'
import type { BubbleChartMark as Chart } from '../../src/charts/bubble-types'
import { printLabelWidth } from '../../src/print/typography'
import { bubbleLayout, tickPosition } from '../../src/charts/bubble-geometry'
import { bubbleXY, bubbleSize, resizeBubble } from '../../src/charts/bubble-edit'
import { compact } from '../../src/charts/column-geometry'
import { round, type Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'
import { offsetGrip } from '../properties/label-handles'
export type BubbleShape =
  | {
      kind: 'bubbleCenter'
      fixed?: boolean
      radius: number
      left: number
      bottom: number
      value: number
      x: number
      y: number
    }
  | { kind: 'bubbleRadius'; fixed?: boolean; radius: number; value: number; scale: boolean }
export function bubbleHandles(m: Chart, base: Path): Handle[] {
  const { axes, breaks, fs, legend, w, h, points, title, origin } = bubbleLayout(m)
  const handles: Handle[] = [],
    radii: Handle[] = [],
    labels: Handle[] = []
  const add = (h: Handle) => labels.push({ ...h, showFor: undefined })
  for (const q of [...points].sort((a, b) => b.r - a.r)) {
    const { item, i, x, y, r } = q
    const focus = 'points:' + i
    const name = q.label?.text || (m.dotRadius ? t('점 ') : t('원 ')) + (i + 1)
    const path = [...base, 'points', i]
    const move: Drag = (dx, dy, shift, free) => {
      const pt = bubbleXY(m, x + dx, y + dy, shift, free)
      return [
        [[...path, 'x'], dx ? pt.x : item.x],
        [[...path, 'y'], dy ? pt.y : item.y],
      ]
    }
    handles.push({
      x,
      y,
      focus,
      cursor: 'move',
      label: name + (m.dotRadius ? t(' 점 위치') : t(' 원 중심')),
      visual: {
        kind: 'bubbleCenter',
        fixed: !!m.dotRadius,
        radius: r,
        left: -x,
        bottom: -y,
        x: item.x,
        y: item.y,
        value: item.value,
      },
      drag: move,
      nudge: (dx, dy) => move(dx, dy, false, true),
    })
    if (m.dotRadius)
      radii.push({
        x: x + r,
        y,
        focus,
        cursor: 'ew-resize',
        label: t('{0} · 모든 점 반지름', name),
        visual: { kind: 'bubbleRadius', fixed: true, radius: r, value: r, scale: true },
        showFor: [focus],
        drag: (dx, _, shift, free) => [
          [
            [...base, 'dotRadius'],
            Math.min(120, Math.max(0.2, free ? compact(r + dx) : shift ? Math.round(r + dx) : round(r + dx))),
          ],
        ],
      })
    else
      radii.push({
        x: x + r,
        y,
        focus,
        cursor: 'ew-resize',
        label: t('{0} 크기 값', name),
        visual: { kind: 'bubbleRadius', radius: r, value: item.value, scale: false },
        showFor: r < 6 ? [focus] : undefined,
        drag: (dx, _, shift, free) => [[[...path, 'value'], bubbleSize(m, r + dx, shift, free)]],
      })
    if (q.label) add(offsetGrip(q.label, q, fs, [...path, 'label'], focus, t('{0} 기호', name), 0, q.dy))
  }
  for (const { horizontal, x, y, d, cut } of breaks) {
    const id = horizontal ? 'xAxis' : 'yAxis'
    handles.push({
      x,
      y,
      focus: id,
      label: t('{0}축 생략선 위치', (horizontal ? t('가로') : t('세로'))),
      cursor: horizontal ? 'ew-resize' : 'ns-resize',
      visual: { kind: 'columnBreak', x, y, horizontal, d, value: cut.at },
      drag: (dx, dy, shift) => [
        [
          [...base, id, 'cut', 'at'],
          shift ? 0.5 : Math.min(0.99, Math.max(0.01, compact(cut.at + (horizontal ? dx / w : -dy / h)))),
        ],
      ],
    })
  }
  for (const { id, axis, title, unit, horizontal, scale } of axes) {
    const name = horizontal ? t('가로') : t('세로')
    if (axis.hidden) continue
    const size = m.tickSize ?? fs
    for (const tick of scale.ticks) {
      if (!tick.label) continue
      const { x, y, shift } = tickPosition(axis, horizontal, tick, size)
      const width = printLabelWidth(tick.label, size)
      labels.push({
        x: x - (horizontal ? 0 : width / 2),
        y,
        focus: id,
        showFor: [id],
        cursor: 'move',
        label: t('{0}축 눈금 {1} 위치', name, tick.value),
        visual: {
          kind: 'annotation',
          width: width + 3,
          height: size * 1.13,
          anchor: { x: -shift.x, y: -shift.y },
        },
        drag: (dx, dy) => [
          [[...base, id, 'labelShifts', String(tick.value)], { x: round(shift.x + dx), y: round(shift.y + dy) }],
        ],
      })
    }
    if (axis.title) add(offsetGrip(axis.title, title, fs, [...base, id, 'title'], id, t('{0}축 제목', name)))
    if (axis.unit) add(offsetGrip(axis.unit, unit, fs, [...base, id, 'unit'], id, t('{0}축 단위', name)))
  }
  if (m.origin) add(offsetGrip(m.origin, origin, m.tickSize ?? fs, [...base, 'origin'], 'origin', t('원점 기호')))
  if (m.title) add(offsetGrip(m.title, title, fs, [...base, 'title'], 'title', t('그래프 제목')))
  if (legend) {
    const { key: k, width, height, items } = legend
    const q = items[0]
    handles.push({
      x: k.x + width / 2,
      y: k.y + height / 2,
      focus: 'legend',
      label: t('크기 범례 이동'),
      cursor: 'move',
      visual: { kind: 'columnLegend', width, height },
      drag: (dx, dy) => [
        [[...base, 'legend', 'x'], round(k.x + dx)],
        [[...base, 'legend', 'y'], round(k.y + dy)],
      ],
    })
    if (k.title)
      add(offsetGrip(k.title, legend.title, legend.fs, [...base, 'legend', 'title'], 'legend', t('크기 범례 제목')))
    radii.push({
      x: q.x + q.r,
      y: q.y,
      focus: 'scale',
      label: t('모든 원의 배율'),
      cursor: 'ew-resize',
      visual: { kind: 'bubbleRadius', radius: q.r, value: m.referenceRadius, scale: true },
      drag: (dx, _, shift, free) => {
        const r = (m.referenceRadius * (q.r + dx)) / q.r
        const next = free ? compact(r) : shift ? Math.round(r) : round(r)
        return [[[...base, 'referenceRadius'], Math.max(0.1, Math.min(next, Math.min(w, h)))]]
      },
    })
  }
  handles.push({
    x: w,
    y: -h,
    focus: 'chart',
    label: m.dotRadius ? t('산점도 크기') : t('거품 그래프 크기'),
    cursor: 'nesw-resize',
    visual: { kind: 'frameCorner', w, h, left: false, top: true },
    drag: (dx, dy, shift) => {
      const s = Math.max(24 / w, 24 / h, 1 + (dx * w - dy * h) / (w * w + h * h))
      return [
        [
          base,
          resizeBubble(
            m,
            round(shift ? w * s : Math.max(24, w + dx)),
            round(shift ? h * s : Math.max(24, h - dy)),
          ),
        ],
      ]
    },
  })
  return [...handles, ...labels, ...radii]
}
