import { t as tr } from '../../src/i18n/index'
import { slideComboAnchor } from '../../src/charts/combo-curve'
import { comboCurve, comboLayout, type ComboSample } from '../../src/charts/combo-geometry'
import { moveComboValue, resizeCombo } from '../../src/charts/combo-edit'
import { clamp, compact } from '../../src/charts/axis-break'
import type { ComboChartMark as Chart } from '../../src/charts/combo-types'
import type { Handle, Drag } from '../canvas/gizmo'
import { round, type Path } from '../model'
import { seriesLegendHandle } from './series-legend-handle'
import { offsetGrip } from '../properties/label-handles'

export function comboHandles(m: Chart, base: Path): Handle[] {
  const l = comboLayout(m)
  const { fs, bar, width, height, axes, traces, titles } = l
  const bodies: Handle[] = [],
    corners: Handle[] = [],
    nodes: Handle[] = [],
    labels: Handle[] = []
  const edit =
    (sample: ComboSample): Drag =>
    (_, dy, shift, free) => {
      const next = moveComboValue(m, l, sample, sample.y + dy, shift, free)
      return next.series.flatMap((s, j): ReturnType<Drag> => {
        const value = s.values[sample.i]
        return value === m.series[j].values[sample.i] ? [] : [[[...base, 'series', j, 'values', sample.i], value]]
      })
    }
  for (const { j, s, side, samples, style, anchor } of traces) {
    const seriesKey = 'series:' + j
    const axis = side === 'right' ? width : 0
    const first = samples.find((q) => q)
    if (s.kind === 'line' && first) {
      const d = comboCurve(samples, s.interpolation)
      bodies.push({
        ...first,
        focus: seriesKey,
        label: tr('{0} 연결선', s.name),
        cursor: 'pointer',
        visual: { kind: 'curveTrace', d, x: first.x, y: first.y, dense: true },
        drag: () => [],
      })
    }
    for (const q of samples)
      if (q) {
        const { i, x, y, value } = q
        const name = (m.categories[i].replaceAll('\n', '') || i + 1) + ' · ' + s.name
        const focus = 'value:' + j + ':' + i
        const drag = edit(q)
        const handle = { x, y, drag, focus, label: tr('{0} 값', name), cursor: 'ns-resize' }
        if (s.kind === 'bar') {
          const h = Math.abs(q.base - y)
          if (h)
            bodies.push({
              ...handle,
              y: (q.base + y) / 2,
              label: tr('{0} 막대', name),
              visual: { kind: 'columnBody', width: bar, height: h, horizontal: false, value },
            })
          corners.push({
            ...handle,
            visual: { kind: 'valueEdge', vertical: true, span: bar, value, baseline: q.base - y },
          })
          corners.push({
            x: x + bar / 2,
            y: (q.base + y) / 2,
            focus,
            showFor: [focus],
            label: tr('{0} 막대 너비', name),
            cursor: 'ew-resize',
            visual: { kind: 'columnWidth', horizontal: false, span: h, value: bar },
            drag: (dx, _, shift) => {
              if (shift) {
                const q = { ...m }
                delete q.barWidth
                return [[base, q]]
              }
              return [[[...base, 'barWidth'], Math.max(0.1, round(bar + 2 * dx))]]
            },
          })
        } else {
          nodes.push({
            ...handle,
            visual: { kind: 'comboNode', axis: axis - x, value, radius: style.radius, dense: samples.length > 18 },
          })
        }
      }
    if (s.label && anchor) {
      const path = [...base, 'series', j]
      const name = offsetGrip(s.label, anchor, fs, [...path, 'label'], seriesKey, tr('{0} 이름표', s.name), fs * 1.4, 0)
      const u = name.x - anchor.x,
        v = name.y - anchor.y
      labels.push(
        { ...name, showFor: undefined },
        {
          x: anchor.x,
          y: anchor.y,
          focus: seriesKey,
          showFor: [seriesKey],
          label: tr('{0} 이름표 연결점', s.name),
          cursor: 'ew-resize',
          visual: { kind: 'comboAnchor', dx: u, dy: v, at: anchor.at, title: m.categories[Math.round(anchor.at)] },
          drag: (dx, _dy, shift, free) => {
            const a = slideComboAnchor(samples, s, anchor.x + dx, !!shift)
            if (!a || a.at === anchor.at) return []
            const changes: ReturnType<Drag> = [[[...path, 'labelAt'], a.at]]
            if (!free)
              changes.push(
                [[...path, 'label', 'dx'], round(name.x - a.x)],
                [[...path, 'label', 'dy'], round(name.y - a.y)],
              )
            return changes
          },
        },
      )
    }
  }
  for (const side of ['left', 'right'] as const) {
    const a = m[side],
      scale = axes[side]
    if (!scale || !a || a.hidden) continue
    const left = side === 'left',
      x = left ? 0 : width
    const title = left ? tr('왼쪽') : tr('오른쪽')
    if (a.title)
      labels.push({
        ...offsetGrip(a.title, titles[side], fs, [...base, side, 'title'], side, tr('{0} 축 제목', title)),
        showFor: undefined,
      })
    for (const max of [false, true]) {
      const value = max ? scale.max : scale.min
      const input: Drag = (_, dy, shift, free) => {
        const raw = value - (dy * (scale.max - scale.min)) / height
        const step = shift ? scale.step : scale.step / 10
        let next = free ? raw : Math.round(raw / step) * step
        const values = traces
          .filter((t) => t.side === side)
          .flatMap((t) => t.samples.flatMap((p) => (p ? [p.end] : [])))
        if (m.zeroLine === 'center' && !m.cut) {
          const edge = compact(Math.max(step, ...values.map((v) => Math.abs(v)), max ? next : -next))
          return [
            [[...base, side, 'min'], -edge],
            [[...base, side, 'max'], edge],
          ]
        }
        if (m.stacked && traces.some((t) => t.side === side && t.s.kind === 'bar')) values.push(0)
        if (scale.cut) {
          const pad = Math.min(step, (max ? scale.max - scale.cut.high : scale.cut.low - scale.min) / 2)
          values.push(max ? scale.cut.high + pad : scale.cut.low - pad)
        }
        next = max ? Math.max(scale.min + step, ...values, next) : Math.min(scale.max - step, ...values, next)
        return [[[...base, side, max ? 'max' : 'min'], compact(next)]]
      }
      corners.push({
        x,
        y: max ? -height : 0,
        focus: side,
        cursor: 'ns-resize',
        label: tr('{0} 축 {1}', title, (max ? tr('최댓값') : tr('최솟값'))),
        visual: { kind: 'comboLimit', left, max, value, span: height },
        drag: input,
      })
    }
  }
  for (const key of ['title', 'categoryTitle'] as const)
    if (m[key])
      labels.push({
        ...offsetGrip(
          m[key],
          titles[key],
          fs,
          [...base, key],
          'chart',
          key === 'title' ? tr('그래프 제목') : tr('범주축 제목'),
        ),
        showFor: undefined,
      })
  if (m.cut && l.band) {
    const x = width / 2,
      { y, d } = l.band
    corners.push({
      x,
      y,
      focus: 'cut',
      label: tr('생략선 위치'),
      cursor: 'ns-resize',
      visual: { kind: 'columnBreak', horizontal: false, x, y, value: m.cut.at, d },
      drag: (_, dy, shift) => [
        [[...base, 'cut', 'at'], shift ? 0.5 : clamp(compact((-y - dy) / height), 0.01, 0.99)],
      ],
    })
  }
  if (l.zeroY !== undefined && l.spots.some((q) => q.name)) {
    const gap = m.categoryGap ?? fs * 0.35
    const lastLine = l.spots.reduce((n, q) => Math.max(n, l.show[q.i] ? q.lines.length - 1 : 0), 0)
    const y = l.spots[0].y + l.categorySize * 0.68 + lastLine * l.leading
    const zero = l.zeroY
    // Keep the drag target away from a centred legend's top grip, even
    // when the two rows are only a few pixels apart at the current zoom.
    const x = width * (l.keys && l.keys.x + l.keys.width / 2 < width * 0.5 ? 0.78 : 0.22)
    labels.push({
      x,
      y,
      label: tr('범주 이름 위치'),
      focus: 'categories',
      cursor: 'ns-resize',
      visual: { kind: 'comboCategories', width, x, bottom: -y, zero: zero - y },
      drag: (_, dy, shift, free) => {
        const pos = l.categoryBase + dy
        const baseY = free ? l.categoryBase : Math.abs(pos - zero) < Math.abs(pos) ? zero : 0
        const snap = !free && (shift || Math.abs(pos - baseY) <= Math.max(5, fs * 0.52))
        return [
          [[...base, 'categoryAxis', 'onZero'], baseY === zero],
          [[...base, 'categoryGap'], round(clamp(gap + (snap ? 0 : pos - baseY), -50, 200))],
        ]
      },
    })
  }
  for (const q of l.headers) {
    if (!q.text) continue
    labels.push({
      x: q.x,
      y: q.y - l.groupSize * 0.85,
      label: tr('{0} 묶음 제목 간격', q.text),
      focus: 'categories',
      cursor: 'ns-resize',
      visual: { kind: 'comboHeading', width: q.right - q.left },
      drag: (_dx, dy, shift) => [
        [
          [...base, 'categoryAxis', 'groups', 'gap'],
          shift ? round(fs * 0.45) : Math.max(0, round(l.groupGap - dy)),
        ],
      ],
    })
  }
  if (l.keys) labels.push(seriesLegendHandle(l.keys, base, tr('복합 그래프 범례')))
  corners.push({
    x: width,
    y: -height,
    focus: 'chart',
    label: tr('복합 그래프 크기'),
    cursor: 'nesw-resize',
    visual: { kind: 'frameCorner', w: width, h: height, left: false, top: true },
    drag: (dx, dy, shift) => {
      const scale = Math.max(
        24 / width,
        24 / height,
        1 + (width * dx - height * dy) / (width * width + height * height),
      )
      return [
        [
          base,
          resizeCombo(
            m,
            round(shift ? width * scale : Math.max(24, width + dx)),
            round(shift ? height * scale : Math.max(24, height - dy)),
          ),
        ],
      ]
    },
  })
  return [...bodies, ...corners, ...nodes, ...labels]
}
