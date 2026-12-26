import { t as tr } from '../../src/i18n/index'
import type { SignalPlotMark } from '../../src/charts/signal-types'
import { crossingStops, dragCrossing } from '../../src/charts/signal-crossing'
import { maxBreakWaves } from '../../src/charts/signal-break'
import { readingLabel } from '../../src/charts/readings'
import { signalKeys } from '../../src/charts/signal-legend'
import { seriesLegendHandle } from './series-legend-handle'
import { signalLayout } from '../../src/charts/signal-geometry'
import { moveMonth, monthLimits } from '../../src/charts/rainfall'
import { highlightHandles } from './highlight-handles'
import { insetHandles } from './signal-inset-handles'
import { directionOf } from '../../src/graphics/diagram-vector'
import { offsetGrip } from '../properties/label-handles'
import { curveHandles } from '../drawing/curve-handles'
import { measurementHandles } from '../properties/measurement-handles'
import { stepControls } from './signal-steps'
import { precise, waveControls } from './signal-wave'
import type { Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'

export function signalHandles(m: SignalPlotMark, base: Path) {
  const layout = signalLayout(m)
  const { fs, axes, origin, traces, bands, invert, guides } = layout
  const bg: Handle[] = [],
    axesUI: Handle[] = [],
    ticks: Handle[] = [],
    paths: Handle[] = [],
    nodes: Handle[] = [],
    tips: Handle[] = [],
    labels: Handle[] = []
  const keys = signalKeys(m)
  if (keys) labels.push(seriesLegendHandle(keys, base, tr('그래프 범례')))
  const measure = measurementHandles(base, fs, guides, [])
  const move: Drag = (x, y) => [
    [[...base, 'x'], precise(m.x + x)],
    [[...base, 'y'], precise(m.y + y)],
  ]
  const root: Handle = {
    ...origin,
    focus: 'origin',
    label: tr('그래프 기준점'),
    cursor: 'move',
    visual: { kind: 'axisOrigin' },
    drag: move,
  }
  if (m.origin)
    labels.push(
      offsetGrip(m.origin, origin, fs, [...base, 'origin'], 'origin', tr('원점 표기'), -fs * 0.54, fs * 0.64),
    )
  for (const {
    axis,
    key: focus,
    path: axisPath,
    aux,
    horizontal: h,
    unit,
    tip,
    source,
    ticks: marks,
    at,
    sign,
  } of axes) {
    if (axis.hidden) continue
    const p = [...base, ...axisPath],
      name = 'id' in axis ? tr('{0} 보조축', axis.id) : h ? tr('가로축') : tr('세로축'),
      cursor = h ? 'ew-resize' : 'ns-resize'
    const min = axis.min ?? 0,
      max = axis.max,
      length = (max - min) * Math.abs(unit)
    const delta = (x: number, y: number) => (h ? x : y) / unit
    if (!m.frame && 'unit' in axis) {
      const other = h ? m.yAxis : m.xAxis
      const cross = h ? layout.y0 : layout.x0
      const units = h ? layout.uy : layout.ux
      const stops = crossingStops(other)
      const x = (tip.x + source.x) / 2,
        y = (tip.y + source.y) / 2
      // Keep the handle across from the printed tick labels.
      const side = marks.reduce((sum, { tick }) => {
        if (!tick.label) return sum
        const offset = h ? (tick.label.dy ?? fs * 0.71) : (tick.label.dx ?? -fs * 0.77)
        return sum + Math.sign(offset)
      }, 0)
      // Use the longer portion of the axis on either side of the intersection.
      const center = h ? x : -y,
        elbow = h ? origin.x : -origin.y
      const sign = elbow <= center ? 1 : -1
      axesUI.push({
        x,
        y,
        focus,
        showFor: [focus],
        label: tr('{0} 교차 위치', name),
        cursor: h ? 'ns-resize' : 'ew-resize',
        visual: {
          kind: 'axisCross',
          horizontal: h,
          side: side ? -Math.sign(side) : h ? -1 : 1,
          length,
          offset: sign * length * 0.27,
          value: cross,
          stops: stops.length <= 40 ? stops.map((v) => (v - cross) * units) : [],
        },
        drag: (dx, dy, shift, free) => [
          [[...p, 'crossAt'], dragCrossing(axis, other, (h ? dy : dx) / units, shift, free)],
        ],
      })
    }
    if (aux && 'id' in axis) {
      const offset = axis.offset ?? 0
      axesUI.push({
        x: (tip.x + source.x) / 2,
        y: (tip.y + source.y) / 2,
        focus,
        label: tr('{0} 간격', name),
        cursor: h ? 'ns-resize' : 'ew-resize',
        visual: { kind: 'plotSide', horizontal: h, sign, length, offset },
        drag: (x, y) => [[[...p, 'offset'], precise(offset + sign * (h ? y : -x))]],
      })
    } else
      for (const k of ['max', 'min'] as const) {
        const end = k === 'max',
          a = end ? source : tip,
          b = end ? tip : source
        axesUI.push({
          ...b,
          focus,
          label: name + (end ? tr(' 끝') : tr(' 시작')),
          cursor,
          showFor: end ? undefined : [focus],
          visual: { kind: 'axis', angle: -directionOf(a, b), length, value: end ? max : min },
          drag: (x, y) => [
            [
              [...p, k],
              precise(end ? Math.max(min + 1e-6, max + delta(x, y)) : Math.min(max - 1e-6, min + delta(x, y))),
            ],
          ],
        })
      }
    if (axis.title)
      labels.push(
        offsetGrip(
          axis.title,
          tip,
          fs,
          [...p, 'title'],
          focus,
          tr('{0} 제목', name),
          h ? -fs * 0.62 : -sign * fs * 0.87,
          h ? sign * fs * 0.82 : fs * 0.43,
        ),
      )
    const cut = layout.cuts.get(focus)
    if (axis.breakAt !== undefined && cut) {
      const { at: along, length, extent, size, waves, span } = cut
      const alongCursor = h ? 'ns-resize' : 'ew-resize'
      const visual = (mode: 'position' | 'height' | 'waves' | 'span', value: number) =>
        ({ kind: 'plotCut', horizontal: h, mode, value, length }) as const
      const showFor = [focus]
      const moveCut: Drag = (x, y) => [
        [[...p, 'breakAt'], Math.max(min, Math.min(max, precise(axis.breakAt! + delta(x, y))))],
      ]
      ticks.push(
        {
          ...along(0.5),
          focus,
          label: tr('{0} 전체 생략선 위치', name),
          cursor,
          visual: visual('position', axis.breakAt),
          drag: moveCut,
        },
        {
          ...along(1),
          focus,
          showFor,
          label: tr('{0} 생략선 길이', name),
          cursor: alongCursor,
          visual: visual('span', span),
          drag: (x, y) => [
            [[...p, 'breakSpan'], Math.min(100, Math.max(5, precise(span + (100 * (h ? -y : x)) / extent)))],
          ],
        },
        {
          ...along(0.24, -size * 0.5),
          focus,
          showFor,
          label: tr('{0} 생략선 높이', name),
          cursor,
          visual: visual('height', size),
          drag: (x, y) => [[[...p, 'breakSize'], Math.min(100, Math.max(2, precise(size - 2 * (h ? x : y))))]],
        },
        {
          ...along(0.76),
          focus,
          showFor,
          label: tr('{0} 물결 개수', name),
          cursor: alongCursor,
          visual: visual('waves', waves),
          drag: (x, y) => [
            [
              [...p, 'breakWaves'],
              Math.min(maxBreakWaves, Math.max(1, waves + Math.round((h ? -y : x) / (fs * 0.45)))),
            ],
          ],
        },
      )
    } else if (axis.breakAt !== undefined)
      ticks.push({
        ...at(axis.breakAt),
        focus,
        cursor,
        label: tr('{0} 생략 기호', name),
        visual: { kind: 'axisBreak', horizontal: h, at: axis.breakAt, slashes: axis.breakStyle === 'slashes' },
        drag: (x, y) => [[[...p, 'breakAt'], Math.max(min, Math.min(max, precise(axis.breakAt! + delta(x, y))))]],
      })
    const showFor = [focus, ...marks.map((_, i) => 'ticks:' + focus + ':' + i)]
    for (const [i, { tick, point }] of marks.entries()) {
      const path = [...p, 'ticks', i],
        key = 'ticks:' + focus + ':' + i
      const reading = layout.readings.get(tick)
      const title = name + (reading ? tr(' 교점 읽기 ') : tr(' 눈금 ')) + (i + 1)
      const stops = reading?.hits.map((q) => q.distance)
      ticks.push({
        ...point,
        focus: key,
        showFor: reading ? undefined : showFor,
        label: title,
        cursor,
        visual: { kind: 'axisFoot', horizontal: h, span: stops?.at(-1) ?? 0, value: tick.at, stops },
        drag: (x, y, shift) => {
          const v = tick.at + delta(x, y),
            next = precise(shift ? Math.round(v * 10) / 10 : v)
          return [[[...path, 'at'], reading ? Math.max(min, Math.min(max, next)) : next]]
        },
      })
      reading?.hits.forEach((hit, j) => {
        if (hit.marker)
          labels.push(
            offsetGrip(
              hit.marker,
              hit.point,
              fs,
              [...path, 'reading', 'markers', j],
              key,
              tr('{0} 교점 {1} 이름', title, (j + 1)),
              0,
              -fs * 0.77,
            ),
          )
        if (hit.label)
          labels.push(
            offsetGrip(
              hit.label,
              hit.other,
              fs,
              [...path, 'reading', 'labels', j],
              key,
              tr('{0} 교점 {1} 표기', title, (j + 1)),
              hit.dx,
              hit.dy,
            ),
          )
      })
      if (tick.label)
        labels.push(
          offsetGrip(
            readingLabel(tick)!,
            point,
            fs,
            [...path, 'label'],
            key,
            tr('{0} 표기', title),
            h ? 0 : -sign * fs * 0.77,
            h ? sign * fs * 0.71 : 0,
          ),
        )
    }
  }
  for (const [i, { band: v, center, width, height, a, b }] of bands.entries()) {
    const focus = 'bands:' + i,
      name = tr('강조 구간 {0}', (i + 1)),
      p = [...base, 'bands', i]
    const h = v.axis === 'x',
      cursor = h ? 'ew-resize' : 'ns-resize'
    const delta = (x: number, y: number) => invert({ x, y })[v.axis]
    bg.push({
      ...center,
      focus,
      label: name,
      cursor,
      visual: { kind: 'annotation', width, height },
      drag: (x, y) => [
        [[...p, 'start'], precise(v.start + delta(x, y))],
        [[...p, 'end'], precise(v.end + delta(x, y))],
      ],
    })
    for (const k of ['start', 'end'] as const) {
      const begin = k === 'start',
        point = begin ? a : b
      nodes.push({
        x: h ? point.x : center.x,
        y: h ? center.y : point.y,
        focus,
        showFor: [focus],
        label: name + (begin ? tr(' 시작') : tr(' 끝')),
        cursor,
        visual: { kind: 'deviceEdge', angle: h ? 0 : 90, value: v[k] },
        drag: (x, y) => {
          const t = precise(v[k] + delta(x, y))
          return [[[...p, k], begin ? Math.min(v.end - 1e-5, t) : Math.max(v.start + 1e-5, t)]]
        },
      })
    }
    if (v.label) labels.push(offsetGrip(v.label, center, fs, [...p, 'label'], focus, tr('{0} 표기', name)))
  }
  // Reveal the other curves' anchors while joining points on a compact plot.
  // Dense data plots still reveal only the active series.
  const anchors = traces.flatMap(({ series: s }) =>
    s.kind === 'curve' ? s.knots.map((_, j) => 'knots:' + s.id + ':' + j) : [],
  )
  for (const [i, t] of traces.entries()) {
    const { series: s, knots, d, label } = t
    const focus = 'series:' + s.id,
      p = [...base, 'series', i]
    const showFor = i === 0 ? ['', focus] : [focus]
    if (s.label) labels.push(offsetGrip(s.label, label, fs, [...p, 'label'], focus, tr('{0} 계열 표기', s.id), fs * 0.6))
    if (s.kind === 'steps') {
      const step = stepControls(m, s, layout, i, p, showFor)
      paths.push(...step.paths)
      nodes.push(...step.nodes)
      labels.push(...step.labels)
    } else if (s.kind === 'wave') {
      const { drift, marks } = waveControls(s, layout, i, p, showFor)
      const pt = t.position(0.5)
      paths.push({
        ...pt,
        focus,
        label: tr('{0} 파형', s.id),
        cursor: 'move',
        visual: { kind: 'curveTrace', motion: 'phase', d, ...pt },
        drag: drift,
      })
      nodes.push(...marks)
      const related = [...showFor, ...t.points.map((_, j) => 'probes:' + s.id + ':' + j)]
      for (const [j, { knot: k, point, footX, footY }] of t.points.entries()) {
        const path = [...p, 'probes', j],
          id = 'probes:' + s.id + ':' + j,
          name = tr('{0} 관측점 {1}', s.id, (j + 1))
        if (k.highlight) tips.push(...highlightHandles(point, k.highlight, [...path, 'highlight'], id, name, fs))
        const drag: Drag = (dx, _, shift) => {
          let x = k.x + dx / layout.ux
          if (shift) x = s.crest + (Math.round(((x - s.crest) * 4) / s.period) * s.period) / 4
          const at = Math.min(1, Math.max(0, (x - s.start) / (s.end - s.start)))
          return [[[...path, 'at'], precise(at)]]
        }
        const angle = (Math.atan2(layout.uy * t.wave!.slope(k.x), layout.ux) * 180) / Math.PI
        nodes.push({
          ...point,
          focus: id,
          showFor: related,
          cursor: 'ew-resize',
          label: name,
          drag,
          visual: { kind: 'signalProbe', x: k.x, y: k.y, angle, span: footX.y - point.y, radius: k.dot ?? 0 },
        })
        if (k.label)
          labels.push(offsetGrip(k.label, point, fs, [...path, 'label'], id, tr('{0} 표기', name), 0, -fs * 0.74))
        if (k.xGuide?.label)
          labels.push(
            offsetGrip(
              k.xGuide.label,
              footX,
              fs,
              [...path, 'xGuide', 'label'],
              id,
              tr('{0} 가로축 표기', name),
              0,
              fs * 0.76,
            ),
          )
        if (k.yGuide?.label)
          labels.push(
            offsetGrip(
              k.yGuide.label,
              footY,
              fs,
              [...path, 'yGuide', 'label'],
              id,
              tr('{0} 세로축 표기', name),
              -fs * 0.74,
            ),
          )
      }
    } else {
      const { invert, delta } = t.transform
      const path = [...p, 'knots'],
        prefix = 'knots:' + s.id
      const c = curveHandles(knots, path, prefix, s.id, {
        parent: focus,
        breakBefore: (j) => !!s.knots[j]?.breakBefore,
        write: (j, q) => {
          const a = s.knots[j],
            v = invert(q)
          const updated = { ...a, x: moveMonth(m, s, j, precise(v.x)), y: precise(v.y) }
          if (q.in) updated.in = delta(q.in)
          if (q.out) updated.out = delta(q.out)
          return [[[...path, j], updated]]
        },
        drag: (x, y, shift) => {
          const u = delta({ x, y })
          if (shift) u.x = 0
          if (monthLimits(m, s, 0)) u.x = Math.max(-s.knots[0].x, u.x)
          return [[path, s.knots.map((k) => ({ ...k, x: precise(k.x + u.x), y: precise(k.y + u.y) }))]]
        },
      })
      if (!s.markersOnly)
        paths.push({
          ...c.trace,
          visual: {
            kind: 'curveTrace',
            dense: knots.length > 12,
            motion: 'vertical',
            x: c.trace.x,
            y: c.trace.y,
            d,
          },
        })
      const visible = [...showFor, ...(anchors.length <= 32 ? anchors : c.knots.map((v) => v.focus!))]
      for (const [j, h] of c.knots.entries()) {
        const { knot: k, footX, footY, point } = t.points[j],
          id = h.focus!,
          a = [...path, j],
          name = s.id + ' ' + (j + 1)
        if (k.highlight) tips.push(...highlightHandles(point, k.highlight, [...a, 'highlight'], id, name, fs))
        nodes.push({
          ...h,
          showFor: s.markersOnly ? undefined : visible,
          visual: {
            kind: 'curveKnot',
            index: j,
            smooth: k.smooth,
            data: k,
            dense: knots.length > 12 || s.markersOnly,
          },
        })
        if (k.label)
          labels.push({
            ...offsetGrip(k.label, point, fs, [...a, 'label'], id, tr('{0}번 표기', name), 0, -fs * 0.74),
            showFor: undefined,
          })
        for (const key of ['xGuide', 'yGuide'] as const) {
          const g = k[key]
          if (!g) continue
          const horizontal = key === 'xGuide',
            foot = horizontal ? footX : footY,
            axis = horizontal ? 'x' : 'y'
          const title = tr('{0}번 {1}축 투영', name, axis)
          ticks.push({
            ...foot,
            focus: id,
            showFor: [id],
            label: title,
            cursor: horizontal ? 'ew-resize' : 'ns-resize',
            visual: {
              kind: 'axisFoot',
              value: k[axis],
              horizontal,
              span: horizontal ? point.y - foot.y : point.x - foot.x,
            },
            drag: (x, y) => {
              const value = precise(k[axis] + delta({ x, y })[axis])
              return [[[...a, axis], axis === 'x' ? moveMonth(m, s, j, value) : value]]
            },
          })
          if (g.label)
            labels.push(
              offsetGrip(
                g.label,
                foot,
                fs,
                [...a, key, 'label'],
                id,
                tr('{0} 표기', title),
                horizontal ? 0 : -fs * 0.74,
                horizontal ? fs * 0.76 : 0,
              ),
            )
        }
      }
      if (!s.markersOnly) tips.push(...c.tangents)
    }
  }
  const { regions, views } = insetHandles(m, layout, base)
  return [
    ...bg,
    ...measure.paths,
    ...paths,
    ...axesUI,
    ...regions,
    root,
    ...ticks,
    ...labels,
    ...measure.ends,
    ...nodes,
    ...tips,
    ...views,
  ]
}
