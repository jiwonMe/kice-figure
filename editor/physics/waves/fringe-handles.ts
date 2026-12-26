import { t } from '../../../src/i18n/index'
import type { FringePatternMark, FringeStrip } from '../../../src/physics/waves/fringe-types'
import { fringeLayout, sampleLayout } from '../../../src/physics/waves/fringe-geometry'
import { round, type Path } from '../../model'
import { offsetGrip } from '../../properties/label-handles'
import type { Drag, Handle } from '../../canvas/gizmo'

export function stripHandles(
  m: FringeStrip,
  p: Path,
  focus: string,
  vertical: boolean,
  move: Drag,
  fs: number,
  x = 0,
  y = 0,
  nested = false,
) {
  const { width, height, period, phase = 0 } = m
  const { span, center, length, point, dimension } = fringeLayout(m, vertical, x, y)
  const handles: Handle[] = []
  const showFor = nested ? [focus] : undefined
  const axis = vertical ? 'ns-resize' : 'ew-resize'
  const along = (u: number, v: number) => (vertical ? v : u)
  const track = span * (vertical ? 0.5 : -0.5)
  handles.push({
    ...center,
    cursor: 'move',
    focus,
    showFor,
    label: t('무늬 이동'),
    visual: { kind: 'fringeStrip', width, height, vertical },
    drag: move,
  })
  const sign = phase + period > length / 2 && phase - period >= -length / 2 ? -1 : 1
  handles.push({
    ...point(0, track),
    cursor: axis,
    focus,
    showFor,
    label: t('밝은 띠 기준점'),
    visual: { kind: 'fringeAnchor', span: vertical ? -span : span, vertical, value: phase },
    drag: (u, v) => [[[...p, 'phase'], round(phase + along(u, v))]],
  })
  const set = (d: number) =>
    [[[...p, 'period'], Math.max(1, length / 256, round(period + d))]] satisfies ReturnType<Drag>
  handles.push({
    ...point(sign, track),
    cursor: axis,
    focus,
    showFor,
    label: t('무늬 간격'),
    visual: { kind: 'fringePitch', period, vertical, sign },
    drag: (u, v) => set(sign * along(u, v)),
    nudge: (u, v) => set(u - v),
  })
  for (const vert of [false, true]) {
    const key = vert ? 'height' : 'width',
      v = m[key]
    handles.push({
      x: vert ? center.x : x + width,
      y: vert ? y + height : center.y,
      focus,
      showFor: [focus],
      label: vert ? t('무늬 높이') : t('무늬 너비'),
      cursor: vert ? 'ns-resize' : 'ew-resize',
      visual: { kind: 'length', vertical: vert, value: v },
      drag: (du, dv) => [[[...p, key], Math.max(1, round(v + (vert ? dv * (nested ? 2 : 1) : du)))]],
    })
  }
  if (m.measure && dimension) {
    const mark = m.measure,
      ref = nested ? focus : 'measure'
    const distance = period * (mark.cycles ?? 1)
    handles.push({
      ...dimension.mid,
      cursor: vertical ? 'ew-resize' : 'ns-resize',
      label: t('간격 치수선'),
      focus: ref,
      showFor,
      visual: { kind: 'transfer', angle: vertical ? 90 : 0, length: distance },
      drag: (u, v) => [[[...p, 'measure', 'baseline'], round(mark.baseline + (vertical ? u : v))]],
    })
    if (mark.label)
      handles.push(offsetGrip(mark.label, dimension.mid, fs, [...p, 'measure', 'label'], ref, t('간격 표기')))
  }
  return handles
}
export function fringeHandles(m: FringePatternMark, base: Path) {
  const fs = m.fontSize ?? 26,
    vertical = !!m.vertical
  const move: Drag = (u, v) => [
    [[...base, 'x'], round(m.x + u)],
    [[...base, 'y'], round(m.y + v)],
  ]
  const items = stripHandles(m, base, 'strip', vertical, move, fs)
  const { samples, center } = sampleLayout(m)
  for (const [i, { sample: s, p }] of samples.entries()) {
    const path = [...base, 'samples', i],
      focus = 'samples:' + s.id
    items.push({
      ...p,
      cursor: 'move',
      label: t('관측점 {0}', s.id),
      focus,
      visual: { kind: 'sample', radius: s.dot ?? fs * 0.16, order: s.at, vertical },
      drag: (u, v, lock) => {
        const at = s.at + (vertical ? v : u) / m.period
        return [
          [[...path, 'at'], lock ? Math.round(at * 2) / 2 : round(at)],
          [[...path, 'offset'], round((s.offset ?? 0) + (lock ? 0 : vertical ? u : v))],
        ]
      },
    })
    if (s.label)
      items.push(offsetGrip(s.label, p, fs, [...path, 'label'], focus, t('{0} 관측점 표기', s.id), 0, -fs * 0.78))
  }
  if (m.title)
    items.unshift({
      ...offsetGrip(m.title, center, fs, [...base, 'title'], 'title', t('무늬 이름'), 0, -m.height / 2 - fs * 0.7),
      showFor: undefined,
    })
  return items
}
