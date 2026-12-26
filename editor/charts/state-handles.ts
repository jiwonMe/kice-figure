import { t } from '../../src/i18n/index'
import type { StatePathMark } from '../../src/charts/state-types'
import { stateLayout } from '../../src/charts/state-geometry'
import { directedHandles } from '../drawing/directed-handles'
import { measurementHandles } from '../properties/measurement-handles'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'

export function stateHandles(m: StatePathMark, base: Path) {
  const { paths, points, guides, axes, fs, xUnit, yUnit } = stateLayout(m)
  const traces: Handle[] = [],
    arrows: Handle[] = [],
    tangents: Handle[] = [],
    labels: Handle[] = [],
    nodes: Handle[] = [],
    ticks: Handle[] = []
  const measure = measurementHandles(base, fs, guides, [])
  const move: Drag = (x, y) => [
    [[...base, 'x'], round(m.x + x)],
    [[...base, 'y'], round(m.y + y)],
  ]
  const origin: Handle = {
    x: 0,
    y: 0,
    focus: 'origin',
    cursor: 'move',
    label: t('그래프 원점'),
    drag: move,
    visual: { kind: 'axisOrigin' },
  }
  if (m.origin)
    labels.push(
      offsetGrip(m.origin, origin, fs, [...base, 'origin'], 'origin', t('원점 표기'), -fs * 0.47, fs * 0.51),
    )
  for (const { axis, horizontal, tip, gap } of axes) {
    const focus = horizontal ? 'xAxis' : 'yAxis',
      name = horizontal ? t('가로축') : t('세로축'),
      cursor = horizontal ? 'ew-resize' : 'ns-resize'
    const p = [...base, focus],
      r = (axis.breakSize ?? fs * 0.47) / 2
    ticks.push({
      ...tip,
      focus,
      label: t('{0} 길이', name),
      cursor,
      visual: { kind: 'axis', angle: horizontal ? 0 : -90, length: axis.length, value: axis.length },
      drag: (x, y) => [
        [
          [...p, 'length'],
          Math.max((axis.breakAt ?? 0) + r + fs * 0.65, round(axis.length + (horizontal ? x : -y))),
        ],
      ],
    })
    if (gap)
      ticks.push({
        ...gap,
        focus,
        cursor,
        label: t('{0} 생략 기호', name),
        visual: { kind: 'axisBreak', horizontal, at: axis.breakAt! },
        drag: (x, y) => [
          [
            [...p, 'breakAt'],
            Math.max(r, Math.min(axis.length - r, round(axis.breakAt! + (horizontal ? x : -y)))),
          ],
        ],
      })
    if (axis.title)
      labels.push(
        offsetGrip(
          axis.title,
          tip,
          fs * 0.88,
          [...p, 'title'],
          focus,
          t('{0} 제목', name),
          horizontal ? -fs * 0.73 : -fs * 1.12,
          horizontal ? fs * 0.72 : fs * 0.47,
        ),
      )
  }
  for (const [i, path] of paths.entries()) {
    const c = path.curve
    const grip = directedHandles(path, [...base, 'paths', i], 'paths:' + c.id, c.from + ' → ' + c.to, fs)
    traces.push(grip.trace)
    arrows.push(...grip.arrow)
    tangents.push(...grip.tangents)
    labels.push(...grip.labels)
  }
  for (const [i, { point, p, x, y, footX, footY }] of points.entries()) {
    const focus = 'points:' + point.id,
      path = [...base, 'points', i],
      name = t('상태 {0}', point.id)
    const change = (horizontal: boolean, amount: number): ReturnType<Drag> => {
      const owner = horizontal ? x : y
      if (amount === 0) return []
      return [
        [
          [...base, 'points', owner.i, horizontal ? 'x' : 'y'],
          Number((owner.value + amount / (horizontal ? xUnit : -yUnit)).toFixed(6)),
        ],
      ]
    }
    const linked = points
      .filter((s, j) => i !== j && (s.x.i === x.i || s.y.i === y.i))
      .map((s) => ({ x: s.p.x - p.x, y: s.p.y - p.y }))
    nodes.push({
      ...p,
      focus,
      label: name,
      cursor: 'move',
      visual: { kind: 'stateNode', x: x.value, y: y.value, linked, radius: point.dot ?? m.dot ?? fs * 0.163 },
      drag: (u, v) => [...change(true, u), ...change(false, v)],
    })
    if (point.label)
      labels.push(offsetGrip(point.label, p, fs, [...path, 'label'], focus, t('{0} 표기', name), 0, -fs * 0.74))
    for (const k of ['xGuide', 'yGuide'] as const) {
      const g = point[k]
      if (!g) continue
      const h = k === 'xGuide',
        foot = h ? footX : footY,
        which = h ? t(' 가로축') : t(' 세로축')
      ticks.push({
        ...foot,
        focus,
        label: t('{0}{1} 눈금', name, which),
        cursor: h ? 'ew-resize' : 'ns-resize',
        visual: { kind: 'axisFoot', horizontal: h, value: h ? x.value : y.value, span: h ? p.y : p.x },
        drag: (u, v) => change(h, h ? u : v),
      })
      if (g.label)
        labels.push(
          offsetGrip(
            g.label,
            foot,
            fs,
            [...path, k, 'label'],
            focus,
            t('{0}{1} 표기', name, which),
            h ? 0 : -fs * 0.7,
            h ? fs * 0.79 : 0,
          ),
        )
    }
  }
  return [
    ...measure.paths,
    ...traces,
    ...nodes,
    origin,
    ...ticks,
    ...labels,
    ...measure.ends,
    ...tangents,
    ...arrows,
  ]
}
