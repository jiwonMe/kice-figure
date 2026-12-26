import { t as tr } from '../../src/i18n/index'
import type { RadarChartMark as Chart } from '../../src/charts/radar-types'
import { radarLayout, radarDirection } from '../../src/charts/radar-geometry'
import { growRadar, turnRadar, radarValue, radarLeader } from '../../src/charts/radar-edit'
import { printLabelWidth } from '../../src/print/typography'
import type { Handle } from '../canvas/gizmo'
import { round, type Path } from '../model'
import { offsetGrip } from '../properties/label-handles'
import { seriesLegendHandle } from './series-legend-handle'

export type RadarShape = { kind: 'radarGrip'; tip: string; value: number } & (
  | { part: 'point' | 'radius'; a: number; back: number; rest: number; dense: boolean; offset: number }
  | { part: 'rotate'; a: number; x: number; y: number; rx: number; ry: number }
  | { part: 'edge'; u: number; v: number }
)
function cursor(a: number) {
  return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][(Math.round(a / 45) + 4) % 4]
}
const degrees = (u: { x: number; y: number }) => (Math.atan2(u.y, u.x) * 180) / Math.PI

export function radarHandles(m: Chart, base: Path): Handle[] {
  const l = radarLayout(m)
  const { fs, tickSize, spokes, traces, axisLine, ticks } = l
  const bodies: Handle[] = [],
    nodes: Handle[] = [],
    labels: Handle[] = [],
    grips: Handle[] = []
  for (const { s, j, samples, d, anchor } of traces) {
    const focus = 'series:' + j
    const first = samples.find((q) => q)
    if (d && first)
      bodies.push({
        ...first,
        focus,
        label: tr('{0} 연결선', s.name),
        cursor: 'pointer',
        drag: () => [],
        visual: { kind: 'curveTrace', d, x: first.x, y: first.y, dense: true },
      })
    for (const q of samples)
      if (q) {
        const { i, x, y, value } = q
        const spoke = spokes[i],
          a = degrees(spoke.unit)
        const name = spoke.name.text.replaceAll('\n', ' ') || i + 1
        nodes.push({
          x,
          y,
          focus: 'value:' + j + ':' + i,
          cursor: cursor(a),
          label: tr('{0} · {1} 값', name, s.name),
          visual: {
            kind: 'radarGrip',
            part: 'point',
            tip: tr('축 방향으로 끌기 · Shift 눈금 맞춤 · Ctrl/⌘ 정밀 조절'),
            a,
            back: q.distance * spoke.len,
            rest: (m.radius - q.distance) * spoke.len,
            offset: 0,
            value,
            dense: m.series.length * spokes.length > 28,
          },
          drag: (dx, dy, shift, free) => [
            [[...base, 'series', j, 'values', i], radarValue(l, i, { x: x + dx, y: y + dy }, shift, free)],
          ],
        })
      }
    if (anchor && s.label) {
      const label = offsetGrip(
        s.label,
        anchor,
        fs,
        [...base, 'series', j, 'label'],
        focus,
        tr('{0} 지시선 라벨', s.name),
        fs * 2,
        -fs * 1.6,
      )
      labels.push({ ...label, showFor: undefined })
      if (s.label.leader && d)
        grips.push({
          ...anchor,
          focus,
          showFor: [focus],
          label: tr('{0} 지시선 끝', s.name),
          cursor: 'crosshair',
          visual: {
            kind: 'radarGrip',
            part: 'edge',
            tip: tr('선을 따라 이동 · Shift 변의 중점'),
            u: label.x - anchor.x,
            v: label.y - anchor.y,
            value: (s.at ?? 0.5) * 100,
          },
          drag: (dx, dy, shift) => [
            [[...base, 'series', j], radarLeader(l, j, { x: anchor.x + dx, y: anchor.y + dy }, shift)],
          ],
        })
    }
  }
  for (const { name, tip, i, dx, dy } of spokes) {
    labels.push({
      ...offsetGrip(name, tip, fs, [...base, 'spokes', i], 'spoke:' + i, tr('축 이름 {0}', (i + 1)), dx, dy),
      showFor: undefined,
    })
  }
  if (!m.axis.hidden) {
    if (m.axis.title)
      labels.push({
        ...offsetGrip(m.axis.title, axisLine.end, fs, [...base, 'axis', 'title'], 'axis', tr('단위'), fs * 1.9, 0),
        showFor: undefined,
      })
    for (const t of ticks)
      if (t.label) {
        const key = String(t.value),
          d = m.tickOffsets?.[key] ?? { x: 0, y: 0 }
        labels.push({
          ...t.labelAt,
          label: tr('눈금 {0}', t.label),
          focus: 'axis',
          showFor: ['axis'],
          cursor: 'move',
          visual: { kind: 'annotation', width: printLabelWidth(t.label, tickSize), height: tickSize },
          drag: (dx, dy) => [
            [[...base, 'tickOffsets'], { ...m.tickOffsets, [key]: { x: round(d.x + dx), y: round(d.y + dy) } }],
          ],
        })
      }
  }
  if (l.keys) {
    const k = seriesLegendHandle(l.keys, base, tr('방사형 그래프 범례'))
    labels.push(
      m.autoLegend ? { ...k, drag: (dx, dy) => [...k.drag(dx, dy), [[...base, 'autoLegend'], false]] } : k,
    )
  }
  const q = spokes[0],
    a = degrees(q.unit)
  const offset = -fs * 1.15
  grips.push({
    ...q.at(m.radius, offset),
    cursor: cursor(a),
    label: tr('그래프 반지름'),
    focus: 'chart',
    visual: {
      kind: 'radarGrip',
      part: 'radius',
      tip: tr('축 방향으로 크기 조절 · Shift 10단위'),
      value: m.radius,
      a,
      offset,
      back: m.radius * q.len,
      rest: 0,
      dense: false,
    },
    drag: (x, y, shift) => [[[...base, 'radius'], growRadar(m, { x, y }, shift)]],
  })
  // Put the rotation control between the first two captions, on the same ellipse as the grid.
  const v = radarDirection(m, 0.5)
  const ry = m.radius + (fs * 1.3) / v.len,
    rx = ry * (m.aspect ?? 1)
  const p = v.at(ry)
  grips.push({
    ...p,
    label: tr('그래프 회전'),
    focus: 'chart',
    cursor: 'grab',
    visual: {
      kind: 'radarGrip',
      part: 'rotate',
      tip: tr('중심을 기준으로 회전 · Shift 15°'),
      a: degrees(v.unit) + 90,
      ...p,
      rx,
      ry,
      value: m.rotation ?? 0,
    },
    drag: (dx, dy, shift) => [[[...base, 'rotation'], turnRadar(m, { x: p.x + dx, y: p.y + dy }, shift, 0.5)]],
  })
  return [...bodies, ...labels, ...nodes, ...grips]
}
