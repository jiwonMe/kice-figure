import { t as tr } from '../../src/i18n/index'
import { cleanValue, numberLineLayout } from '../../src/charts/number-line-geometry'
import type { NumberLineMark } from '../../src/charts/number-line-types'
import type { Handle, Drag } from '../canvas/gizmo'
import { round, type Path } from '../model'
import { offsetGrip } from '../properties/label-handles'

export function numberLineHandles(m: NumberLineMark, base: Path) {
  const { points, spans, min, max, unit, vertical, p, end, at, project, origin, originDelta, titleDelta, fs } =
    numberLineLayout(m)
  const body: Handle[] = [],
    labels: Handle[] = [],
    handles: Handle[] = []
  const along = vertical ? 'ns-resize' : 'ew-resize',
    across = vertical ? 'ew-resize' : 'ns-resize'
  const value = (a: number, x: number, y: number, shift = false, free = false) => {
    const v = project(x, y).u / unit,
      step = (max - min) / (shift ? 10 : 100)
    return cleanValue(a + (free ? v : Math.round(v / step) * step))
  }
  const limit = (v: number) => Math.max(0.1, round(v))
  for (const { i, span, center, a, b, h, spanSize, kind, connectors, delta } of spans) {
    const focus = 'spans:' + i,
      path = [...base, 'spans', i],
      name = tr('구간 {0}', (i + 1))
    const { from, to, offset, zoom } = span
    const drag: Drag = (x, y, shift, free) => {
      const { u, v } = project(x, y)
      const up = shift && Math.abs(v) > Math.abs(u)
      const q = up ? 0 : value(0, x, y, false, free)
      return [
        [[...path, 'from'], cleanValue(from + q)],
        [[...path, 'to'], cleanValue(to + q)],
        [[...path, 'offset'], round(offset + (shift && !up ? 0 : v))],
      ]
    }
    body.push({
      ...center,
      focus,
      label: tr('{0} 이동', name),
      cursor: 'move',
      visual: {
        kind: 'rangeBand',
        vertical,
        width: vertical ? h : spanSize,
        height: vertical ? spanSize : h,
        offset,
      },
      drag,
    })
    for (const side of ['from', 'to'] as const) {
      const first = side === 'from'
      const edge = (source: { from: number; to: number }, path: Path, zoomed = false): Handle => {
        const position = source[side]
        return {
          ...(zoomed ? connectors![first ? 0 : 1].b : first ? a : b),
          focus,
          label: name + (zoomed ? tr(' 확대 원본') : '') + (first ? tr(' 시작') : tr(' 끝')),
          showFor: zoomed ? [focus] : undefined,
          cursor: along,
          visual: { kind: 'rangeEnd', vertical, first, zoomed, value: position, height: zoomed ? 0 : h },
          drag: (x, y, shift, free) => {
            const q = value(position, x, y, shift, free)
            if (first ? q >= source.to : q <= source.from) return []
            return [[[...path, side], q]]
          },
        }
      }
      handles.push(edge(span, path))
      if (zoom) handles.push(edge(zoom, [...path, 'zoom'], true))
    }
    if (zoom)
      handles.push({
        ...at((zoom.from + zoom.to) / 2, zoom.offset),
        focus,
        label: tr('{0} 확대 원본 위치', name),
        showFor: [focus],
        cursor: 'move',
        visual: { kind: 'rangeLink', vertical, width: (zoom.to - zoom.from) * unit },
        drag: (x, y, shift, free) => {
          const q = value(0, x, y, shift, free)
          return [
            [
              [...path, 'zoom'],
              {
                ...zoom,
                from: cleanValue(zoom.from + q),
                to: cleanValue(zoom.to + q),
                offset: round(zoom.offset + project(x, y).v),
              },
            ],
          ]
        },
      })
    if (kind === 'bars' || kind === 'box')
      handles.push({
        ...at((from + to) / 2, offset - h / 2),
        focus,
        label: tr('{0} 높이', name),
        cursor: across,
        showFor: [focus],
        visual: { kind: 'rangeSize', vertical, value: h, span: spanSize },
        drag: (x, y) => [[[...path, 'thickness'], limit(h - 2 * project(x, y).v)]],
      })
    if (span.label)
      labels.push(offsetGrip(span.label, center, fs, [...path, 'label'], focus, tr('{0} 표기', name), delta.x, delta.y))
  }
  for (const { point: t, i, center, size, kind, mark, label, delta } of points) {
    const path = [...base, 'points', i],
      focus = 'points:' + i,
      name = (mark ? tr('점 ') : tr('눈금 ')) + (i + 1)
    const drag: Drag = (x, y, shift, free) => [[[...path, 'at'], value(t.at, x, y, shift, free)]]
    const dir = t.side === 'before' ? -1 : t.side === 'after' ? 1 : 0
    body.push({
      ...center,
      focus,
      label: tr('{0} 위치', name),
      cursor: along,
      visual: { kind: 'rulerMark', vertical, shape: kind, value: t.at, size, dir },
      drag,
    })
    const sign = dir || 1,
      factor = mark || dir ? 1 : 0.5
    handles.push({
      ...at(t.at, sign * factor * size),
      focus,
      label: name + (mark ? tr(' 반지름') : tr(' 길이')),
      cursor: across,
      showFor: [focus],
      visual: { kind: 'markSize', vertical, value: size, sign },
      drag: (x, y) => [[[...path, 'size'], limit(size + (project(x, y).v * sign) / factor)]],
    })
    if (label)
      labels.push({
        ...offsetGrip(label, center, fs, [...path, 'label'], focus, tr('{0} 표기', name), delta.x, delta.y),
        showFor: undefined,
      })
  }
  const move: Drag = (x, y) => [
    [[...base, 'x'], round(m.x + x)],
    [[...base, 'y'], round(m.y + y)],
  ]
  const axis: Handle = {
    ...p(m.length / 2),
    focus: 'axis',
    label: tr('수직선 이동'),
    cursor: 'move',
    visual: { kind: 'rulerSpine', vertical, length: m.length },
    drag: move,
  }
  for (const first of [true, false])
    handles.push({
      ...(first ? p(0) : end),
      focus: 'axis',
      cursor: along,
      label: tr('수직선 {0}', (first ? tr('시작') : tr('끝'))),
      visual: { kind: 'rulerTip', vertical, value: m.length, first },
      drag: (x, y, shift) => {
        const q = project(x, y).u * (first ? -1 : 1)
        const length = Math.max(1, round(m.length + (shift ? 2 : 1) * q))
        const d = p((m.length - length) * (shift ? 0.5 : first ? 1 : 0))
        return [...move(d.x, d.y), [[...base, 'length'], length]]
      },
    })
  if (origin)
    labels.push({
      ...offsetGrip(origin, p(0), fs, [...base, 'origin'], 'origin', tr('시작값 표기'), originDelta.x, originDelta.y),
      showFor: undefined,
    })
  if (m.title)
    labels.push({
      ...offsetGrip(m.title, end, fs, [...base, 'title'], 'title', tr('수직선 제목'), titleDelta.x, titleDelta.y),
      showFor: undefined,
    })
  return [axis, ...body, ...labels, ...handles]
}
