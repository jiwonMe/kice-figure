import { t as tr } from '../../src/i18n/index'
import type { OrbitalBoxesMark } from '../../src/chemistry/spin-types'
import { spinLayout } from '../../src/chemistry/spin-geometry'
import { flipSpin, transferSpin } from '../../src/chemistry/spin-edit'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'

export function spinHandles(m: OrbitalBoxesMark, base: Path) {
  const { w, h, fs, groups, high, width, hit } = spinLayout(m)
  const boxes: Handle[] = [],
    arrows: Handle[] = [],
    labels: Handle[] = [],
    extras: Handle[] = []
  const move: Drag = (dx, dy) => [
    [[...base, 'x'], round(m.x + dx)],
    [[...base, 'y'], round(m.y + dy)],
  ]
  for (const g of groups) {
    const { i, left, gap } = g,
      group = 'group:' + i,
      p = [...base, 'groups', i],
      name = tr('{0}묶음', i + 1)
    if (g.g.label)
      labels.push({
        ...offsetGrip(g.g.label, g.mid, fs, [...p, 'label'], group, tr('{0} 이름', name), 0, -h / 2 - fs * 0.74),
        showFor: undefined,
      })
    if (i) {
      const set = (d: number): ReturnType<Drag> => [[[...p, 'gapBefore'], Math.max(0, round(gap + d))]]
      extras.push({
        x: left - gap / 2,
        y: 0,
        label: tr('{0} 앞 간격', name),
        cursor: 'ew-resize',
        focus: group,
        visual: { kind: 'spinGap', gap, h },
        drag: (u) => set(u * 2),
        nudge: (u) => set(u),
      })
    }
    for (const b of g.boxes) {
      const { x, y, j, value, spins, pitch } = b,
        focus = 'box:' + i + ':' + j,
        title = tr('{0} {1}칸', name, (j + 1)),
        path = [...p, 'boxes', j]
      boxes.push({
        x,
        y,
        focus,
        label: title,
        cursor: 'move',
        visual: { kind: 'spinBox', value, w, h },
        drag: move,
      })
      const showFor = [focus, group]
      for (const t of spins) {
        const key = 'spin:' + i + ':' + j + ':' + t.k
        const up = t.s === '↑'
        const flip = () => [[path, flipSpin(m, i, j, t.k)]] as ReturnType<Drag>
        showFor.push(key)
        arrows.push({
          x: t.x,
          y: 0,
          focus: key,
          label: tr('{0} 스핀 {1}', title, (t.k + 1)),
          cursor: 'grab',
          click: flip,
          visual: { kind: 'spinArrow', up, pitch, h: high },
          drag: () => [],
          nudge: (_, dy) => (dy && dy > 0 === up ? flip() : []),
          linkDrop: (dx, dy) => {
            const pt = { x: t.x + dx, y: dy },
              to = hit(pt.x, pt.y)
            const valid = to && (to.i !== i || to.j !== j) && to.value.length < 8
            const index = valid ? to.spins.filter((v) => v.x < pt.x).length : 0
            const text = valid ? tr('{0}묶음 {1}칸으로 이동', to.i + 1, (to.j + 1)) : tr('다른 칸으로 이동')
            return {
              preview: {
                origin: t,
                d: 'M' + [t.x, 0] + 'L' + [pt.x, pt.y],
                to: pt,
                angle: (Math.atan2(dy, dx) * 180) / Math.PI,
                text,
                outline: valid ? 'M' + [to.x - w / 2, -h / 2] + 'h' + w + 'v' + h + 'h' + -w + 'Z' : undefined,
              },
              apply: valid
                ? { part: 'spin:' + to.i + ':' + to.j + ':' + index, mark: transferSpin(m, i, j, t.k, to, index) }
                : undefined,
            }
          },
        })
      }
      if (value.length < 8)
        for (const up of [true, false]) {
          const sign = up ? '↑' : '↓'
          extras.push({
            x,
            y: h / 2,
            label: tr('{0} {1} 추가', title, sign),
            cursor: 'pointer',
            focus,
            showFor,
            visual: { kind: 'spinAdd', up },
            click: [[path, value + sign]],
            drag: () => [],
          })
        }
    }
  }
  if (m.label)
    labels.push({
      ...offsetGrip(m.label, { x: 0, y: 0 }, fs, [...base, 'label'], 'label', tr('선택지 번호'), -fs * 1.34),
      showFor: undefined,
    })
  for (const horizontal of [true, false]) {
    const key = horizontal ? 'width' : 'height',
      value = m[key],
      span = horizontal ? h : width
    const set = (n: number): ReturnType<Drag> => [[[...base, key], Math.max(1, round(value + n))]]
    const count = groups.reduce((n, g) => n + g.boxes.length, 0)
    extras.push({
      x: horizontal ? width : width / 2,
      y: horizontal ? 0 : h / 2,
      focus: 'diagram',
      showFor: ['', 'diagram'],
      label: horizontal ? tr('오비탈 칸 너비') : tr('오비탈 칸 높이'),
      cursor: horizontal ? 'ew-resize' : 'ns-resize',
      visual: { kind: 'spinEdge', width: horizontal, span, value },
      drag: (dx, dy) => set(horizontal ? dx / count : dy * 2),
      nudge: (dx, dy) => set(horizontal ? dx : dy),
    })
  }
  return [...boxes, ...arrows, ...labels, ...extras]
}
