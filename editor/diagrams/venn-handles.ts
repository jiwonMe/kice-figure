import { t } from '../../src/i18n/index'
import { areaPaths } from './venn-paths'
import type { SetDiagramMark } from '../../src/types'
import { regionAnchor, setTitlePosition } from '../../src/diagrams/set-diagram'
import { radialAngle, signedTurn } from '../../src/charts/radial-geometry'
import { labelBox } from '../../src/graphics/diagram-label'
import { round, type Path } from '../model'
import { offsetGrip } from '../properties/label-handles'
import type { Drag, Handle } from '../canvas/gizmo'

export function vennHandles(m: SetDiagramMark, base: Path): Handle[] {
  const fs = m.fontSize ?? 20,
    sets: Handle[] = [],
    areas: Handle[] = [],
    labels: Handle[] = [],
    points: Handle[] = []
  for (const [i, s] of m.sets.entries()) {
    const { x, y, rx, ry, name } = s,
      focus = 'set:' + i,
      p = [...base, 'sets', i],
      a = s.titleAngle ?? 0
    sets.push({
      x,
      y,
      focus,
      label: t('{0} 집합', name),
      cursor: 'move',
      visual: { kind: 'vennSet', rx, ry, x, y },
      drag: (dx, dy) => [
        [[...p, 'x'], round(x + dx)],
        [[...p, 'y'], round(y + dy)],
      ],
    })
    if (m.titles) {
      const at = setTitlePosition(s, m.titles.dy)
      const box = labelBox({ text: name }, at, m.titles.fontSize ?? fs)
      const set = (v: number): ReturnType<Drag> => [[[...p, 'titleAngle'], round(v)]]
      labels.push({
        ...at,
        focus,
        label: t('{0} 이름 위치', name),
        cursor: 'grab',
        visual: {
          kind: 'vennTitle',
          x: x - at.x,
          y: y + (m.titles.dy ?? 0) - at.y,
          rx,
          ry,
          value: a,
          w: box.width,
          h: box.height,
        },
        drag: (dx, dy, shift) => {
          const angle = radialAngle({ x: (at.x + dx - x) / rx, y: (at.y + dy - y - (m.titles?.dy ?? 0)) / ry })
          return set(signedTurn(0, shift ? Math.round(angle / 15) * 15 : angle))
        },
        nudge: (dx, dy) => set(a + dx - dy),
      })
    }
    for (const [side, u, v, angle] of [
      [t('오른쪽'), 1, 0, 0],
      [t('아래'), 0, 1, 90],
      [t('왼쪽'), -1, 0, 180],
      [t('위'), 0, -1, -90],
    ] as const) {
      const value = u ? rx : ry
      const title = m.titles && labelBox({ text: name }, setTitlePosition(s, m.titles.dy), m.titles.fontSize ?? fs)
      const clear =
        title &&
        Math.abs(title.x - x - u * rx) <= title.width / 2 + 10 &&
        Math.abs(title.y - y - v * ry) <= title.height / 2 + 10
          ? (u ? title.width : title.height) / 2
          : 0
      const change = (d: number, shift?: boolean): ReturnType<Drag> => {
        const n = Math.max(0.1, value + d)
        const updates: ReturnType<Drag> = [[[...p, u ? 'rx' : 'ry'], round(n)]]
        if (shift) updates.push([[...p, u ? 'ry' : 'rx'], Math.max(0.1, round(((u ? ry : rx) * n) / value))])
        return updates
      }
      points.push({
        x: x + u * rx,
        y: y + v * ry,
        focus,
        showFor: [focus],
        label: t('{0} {1} 반지름', name, side),
        cursor: u ? 'ew-resize' : 'ns-resize',
        visual: { kind: 'vennRadius', angle, value, clear },
        drag: (dx, dy, shift) => change(dx * u + dy * v, shift),
        nudge: (dx, dy) => change(dx * u + dy * v),
      })
    }
  }
  for (const [i, r] of m.regions.entries()) {
    const anchor = regionAnchor(m.sets, r, m.universe)
    if (!anchor) continue
    const focus = 'region:' + i,
      p = [...base, 'regions', i],
      name = r.members.join(' ∩ ') || t('바깥')
    const { bounds, clips } = areaPaths(m, r.members, anchor)
    const drag: Drag = (dx, dy) => [
      [[...p, 'dx'], round((r.dx ?? 0) + dx)],
      [[...p, 'dy'], round((r.dy ?? 0) + dy)],
    ]
    areas.push({
      ...anchor,
      focus,
      label: t('{0} 영역', name),
      cursor: 'move',
      visual: { kind: 'vennArea', x: anchor.x, y: anchor.y, clips, bounds },
      drag,
    })
    if (r.label)
      labels.push({
        ...offsetGrip({ text: r.label }, anchor, fs, p, focus, t('{0} 대표 기호', name)),
        showFor: undefined,
        drag,
      })
    r.notes?.forEach((n, j) => {
      const key = 'note:' + i + ':' + j
      labels.push({
        ...offsetGrip(n, anchor, fs, [...p, 'notes', j], key, t('{0} 표기 {1}', name, (j + 1))),
        showFor: undefined,
      })
    })
  }
  if (m.universe) {
    const b = m.universe
    const key = [...base, 'universe']
    const focus = 'universe'
    areas.unshift({
      x: b.x + b.width / 2,
      y: b.y + b.height / 2,
      focus,
      label: t('전체집합 테두리'),
      cursor: 'move',
      visual: { kind: 'vennFrame', width: b.width, height: b.height, corner: b.cornerRadius ?? 0 },
      drag: (dx, dy) => [
        [[...key, 'x'], round(b.x + dx)],
        [[...key, 'y'], round(b.y + dy)],
      ],
    })
    for (const right of [false, true])
      for (const bottom of [false, true]) {
        points.push({
          x: b.x + (right ? b.width : 0),
          y: b.y + (bottom ? b.height : 0),
          focus,
          showFor: [focus],
          label: t('전체집합 {0} {1} 크기', (right ? t('오른쪽') : t('왼쪽')), (bottom ? t('아래') : t('위'))),
          cursor: right === bottom ? 'nwse-resize' : 'nesw-resize',
          visual: { kind: 'frameCorner', left: !right, top: !bottom, w: b.width, h: b.height },
          drag: (dx, dy, shift) => {
            let w = Math.max(1, b.width + (right ? dx : -dx)),
              h = Math.max(1, b.height + (bottom ? dy : -dy))
            if (shift) {
              const factor = Math.max(
                1 / b.width,
                1 / b.height,
                Math.abs(dx) > Math.abs(dy) ? w / b.width : h / b.height,
              )
              w = b.width * factor
              h = b.height * factor
            }
            return [
              [
                key,
                {
                  ...b,
                  x: round(b.x + (right ? 0 : b.width - w)),
                  y: round(b.y + (bottom ? 0 : b.height - h)),
                  width: round(w),
                  height: round(h),
                },
              ],
            ]
          },
        })
      }
  }
  if (m.legend) {
    const l = m.legend,
      p = [...base, 'legend'],
      size = l.fontSize ?? fs
    const rows = m.regions.filter((q) => q.description !== undefined || (q.label && l.membershipLabels))
    const height =
      (l.firstBaseline ?? size * 1.8) +
      Math.max(0, rows.length - 1) * (l.rowHeight ?? size * 1.4) +
      (l.bottomPadding ?? size * 0.7)
    labels.push({
      x: l.x + l.width / 2,
      y: l.y + height / 2,
      focus: 'legend',
      label: t('범례 위치'),
      cursor: 'move',
      visual: { kind: 'annotation', width: l.width, height },
      drag: (dx, dy) => [
        [[...p, 'x'], round(l.x + dx)],
        [[...p, 'y'], round(l.y + dy)],
      ],
    })
    points.push({
      x: l.x + l.width,
      y: l.y,
      focus: 'legend',
      showFor: ['legend'],
      label: t('범례 너비'),
      cursor: 'ew-resize',
      visual: { kind: 'tableEdge', column: true, span: height, value: l.width },
      drag: (dx) => [[[...p, 'width'], Math.max(1, round(l.width + dx))]],
    })
  }
  return [...areas, ...sets, ...labels, ...points]
}
