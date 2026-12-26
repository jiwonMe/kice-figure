import { t as tr } from '../../src/i18n/index'
import type { ColumnChartMark as Chart } from '../../src/charts/column-types'
import { labelBox } from '../../src/graphics/diagram-label'
import { columnLayout, clamp, compact, stackedColumns } from '../../src/charts/column-geometry'
import { shareEdges } from '../../src/charts/column-share'
import { keyTarget, orderColumnKey } from '../../src/charts/column-key'
import { moveShareEdges, columnInput, resizeColumnPlot } from '../../src/charts/column-edit'
import type { Drag, Handle } from '../canvas/gizmo'
import { round, type Path } from '../model'
import { offsetGrip } from '../properties/label-handles'
import { calloutEnds } from './column-callouts'

export function columnHandles(m: Chart, base: Path): Handle[] {
  const l = columnLayout(m)
  const { p, project, fs, horizontal, extent, range, barWidth, legend } = l
  const bodies: Handle[] = [],
    controls: Handle[] = [],
    labels: Handle[] = []
  const along = horizontal ? 'ns-resize' : 'ew-resize',
    across = horizontal ? 'ew-resize' : 'ns-resize'
  for (const { group, i, anchor, u, dx, dy, bars } of l.groups) {
    const path = [...base, 'groups', i],
      g = 'group:' + i
    const name = group.label?.text || tr('범주 {0}', (i + 1))
    const fraction = group.at ?? (i + 0.5) / l.groups.length
    const showFor = [g]
    const percent = m.mode === 'percent'
    const edges = percent ? shareEdges(group.values) : undefined
    const move =
      (indices: number[]): Drag =>
      (x, y, shift, free) => [
        [
          [...path, 'values'],
          moveShareEdges(
            m,
            i,
            indices.flatMap((j) => edges?.get(j)?.indices ?? []),
            project(x, y).v,
            shift,
            free,
            l,
          ),
        ],
      ]
    for (const b of bars) {
      const { j, cell, center, high, low, label, series } = b
      const c = [...path, 'values', j],
        focus = 'cell:' + i + ':' + j
      const text = name + (m.series.length === 1 ? '' : ' · ' + (series.label?.text || series.id))
      const edge = edges?.get(j)
      const share = percent ? compact(b.end - b.start) : undefined
      const jointDrag = percent ? { group: g, index: j, move } : undefined
      const drag: Drag = percent
        ? move([j])
        : (x, y, shift, free) => {
            const value = columnInput(m, i, j, high + project(x, y).v, shift, free, l, true)
            return [[[...c, 'value'], value]]
          }
      showFor.push(focus)
      if (high !== low)
        bodies.push({
          ...center,
          focus,
          label: tr('{0} 막대', text),
          cursor: across,
          visual: { kind: 'columnBody', width: b.w, height: b.h, horizontal, value: cell.value, share },
          jointDrag,
          drag,
        })
      if (
        percent
          ? edge?.left === j
          : !stackedColumns(m) || high !== low || (j === 0 && bars.every((b) => b.high === b.low))
      )
        controls.push({
          ...b.at,
          jointDrag,
          focus,
          label: text + (percent ? tr(' 비율 경계') : tr(' 값')),
          cursor: across,
          visual: {
            kind: 'valueEdge',
            vertical: !horizontal,
            span: barWidth,
            share,
            other: edge ? compact(bars[edge.right].end - bars[edge.right].start) : undefined,
            value: cell.value,
            baseline: (horizontal ? -1 : 1) * (high - low),
          },
          drag,
        })
      const k = stackedColumns(m) ? 0 : m.series.length - 1
      // Choose the outside edge of a group. Width changes keep every group's centre fixed.
      const sign = j < k / 2 ? -1 : 1
      const factor = Math.abs(j - k / 2) + 0.5
      controls.push({
        ...p(b.along + (sign * barWidth) / 2, (high + low) / 2),
        focus,
        label: tr('{0} 막대 너비', text),
        cursor: along,
        showFor: [focus],
        visual: { kind: 'columnWidth', horizontal, span: Math.abs(high - low), value: barWidth },
        drag: (x, y, shift) => {
          if (shift) {
            const q = { ...m }
            delete q.barWidth
            return [[base, q]]
          }
          return [[[...base, 'barWidth'], Math.max(0.1, round(barWidth + (sign * project(x, y).u) / factor))]]
        },
      })
      if (cell.label) {
        labels.push(
          offsetGrip(
            cell.label,
            label.anchor,
            label.size,
            [...c, 'label'],
            focus,
            tr('{0} 값 표기', text),
            label.offset.x,
            label.offset.y,
          ),
        )
        labels.push(...calloutEnds(cell.label, label, [...c, 'label'], focus, text))
      }
    }
    const box = group.label && labelBox(group.label, anchor, fs, dx, dy)
    const bottom = box ? (horizontal ? box.width / 2 - box.dx : box.height / 2 + box.dy) : 0
    controls.push({
      ...p(u, -Math.max(fs * 0.4, bottom)),
      focus: g,
      label: tr('{0} 범주 위치', name),
      cursor: along,
      visual: { kind: 'columnGroup', horizontal, span: l.groupWidth, value: fraction },
      showFor: l.groups.length < 20 ? undefined : showFor,
      drag: (x, y, shift) => [
        [
          [...path, 'at'],
          shift
            ? (i + 0.5) / l.groups.length
            : compact(clamp(fraction + ((horizontal ? -1 : 1) * project(x, y).u) / extent, 0, 1)),
        ],
      ],
    })
    if (group.label)
      labels.push({
        ...offsetGrip(group.label, anchor, fs, [...path, 'label'], g, tr('{0} 범주 이름', name), dx, dy),
        showFor: undefined,
      })
  }
  for (const [i, { b, length }] of l.separators.entries()) {
    controls.push({
      ...b,
      focus: 'axes',
      label: tr('범주 구분선 {0}', (i + 1)),
      cursor: across,
      visual: { kind: 'categoryNotch', horizontal, length },
      showFor: ['axes'],
      drag: (x, y, shift) => [
        [[...base, 'categoryTickLength'], clamp(shift ? fs * 0.35 : round(length + project(x, y).v), 0, range)],
      ],
    })
  }
  if (m.cut) {
    const at = p(m.cut.span === 'bars' ? 0 : extent / 2, l.split)
    controls.push({
      ...at,
      focus: 'cut',
      label: tr('생략선 위치'),
      cursor: across,
      visual: { kind: 'columnBreak', ...at, horizontal, value: m.cut.at, d: l.breaks.map((b) => b.d).join('') },
      drag: (x, y, shift) => [
        [[...base, 'cut', 'at'], clamp(shift ? 0.5 : compact((l.split + project(x, y).v) / range), 0.01, 0.99)],
      ],
    })
  }
  for (const key of ['title', 'valueTitle', 'groupTitle'] as const) {
    const { at, offset } = l[key]
    if (m[key])
      labels.push({
        ...offsetGrip(
          m[key],
          at,
          fs,
          [...base, key],
          key,
          key === 'title' ? tr('그래프 제목') : key === 'valueTitle' ? tr('수치축 제목') : tr('범주축 제목'),
          offset.x,
          offset.y,
        ),
        showFor: undefined,
      })
  }
  if (m.ticks)
    for (const { t, i, anchor, dx, dy } of l.ticks) {
      if (t.label)
        labels.push({
          ...offsetGrip(
            t.label,
            anchor,
            fs,
            [...base, 'ticks', i, 'label'],
            'tick:' + i,
            tr('눈금 {0} 표기', (i + 1)),
            dx,
            dy,
          ),
          showFor: ['axes', 'tick:' + i],
        })
    }
  controls.push({
    x: m.width,
    y: -m.height,
    focus: 'chart',
    label: tr('막대그래프 크기'),
    cursor: 'nesw-resize',
    visual: { kind: 'frameCorner', w: m.width, h: m.height, left: false, top: true },
    drag: (x, y, shift) => {
      const scale = Math.max(
        16 / m.width,
        16 / m.height,
        1 + (x * m.width - y * m.height) / (m.width ** 2 + m.height ** 2),
      )
      return [
        [
          base,
          resizeColumnPlot(
            m,
            round(shift ? m.width * scale : m.width + x),
            round(shift ? m.height * scale : m.height - y),
          ),
        ],
      ]
    },
  })
  if (legend) {
    const { width, height, x, y, w, h } = legend
    const drag: Drag = (a, b) => [
      [[...base, 'legend', 'x'], round(x + a)],
      [[...base, 'legend', 'y'], round(y + b)],
    ]
    labels.push({
      x: x + width / 2,
      y: y + height / 2,
      focus: 'legend',
      label: tr('막대 범례'),
      cursor: 'move',
      visual: { kind: 'columnLegend', width, height },
      drag,
    })
    for (const [position, { s, j, y, x, anchor }] of legend.entries.entries()) {
      labels.push({
        x: x + w / 2,
        y,
        focus: 'series:' + j,
        label: tr('{0} 계열', (s.label?.text || s.id)),
        cursor: 'move',
        visual: { kind: 'keySwatch', width: w, height: h, position: position + 1 },
        drag: (dx, dy, shift, free, alt) => {
          if (alt || m.series.length === 1) return drag(dx, dy, shift, free, alt)
          const target = keyTarget(legend, x + w / 2 + dx, y + dy)
          const order = orderColumnKey(legend, position, target)
          return order ? [[[...base, 'legend'], { ...m.legend, reverse: false, order }]] : []
        },
        handlesAlt: true,
      })
      if (s.label)
        labels.push({
          ...offsetGrip(
            s.label,
            anchor,
            fs,
            [...base, 'series', j, 'label'],
            'series:' + j,
            tr('{0} 범례 이름', (s.label.text || s.id)),
          ),
          showFor: undefined,
        })
    }
    // Keep the edge grip above the last caption when the key is tight.
    labels.push({
      x: x + width,
      y: y + height / 2,
      focus: 'legend',
      label: tr('범례 너비'),
      cursor: 'ew-resize',
      showFor: ['legend'],
      visual: { kind: 'keyWidth', height, width },
      drag: (dx, _, shift) => {
        const { width: stored, ...style } = m.legend!
        return [
          [[...base, 'legend'], shift ? style : { ...style, width: Math.max(legend.minimum, round(width + dx)) }],
        ]
      },
    })
  }
  return [...bodies, ...controls, ...labels]
}
