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
      label: name + ' 집합',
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
        label: name + ' 이름 위치',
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
      ['오른쪽', 1, 0, 0],
      ['아래', 0, 1, 90],
      ['왼쪽', -1, 0, 180],
      ['위', 0, -1, -90],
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
        label: name + ' ' + side + ' 반지름',
        cursor: u ? 'ew-resize' : 'ns-resize',
        visual: { kind: 'vennRadius', angle, value, clear },
        drag: (dx, dy, shift) => change(dx * u + dy * v, shift),
        nudge: (dx, dy) => change(dx * u + dy * v),
      })
    }
  }
  for (const [i, r] of m.regions.entries()) {
    const anchor = regionAnchor(m.sets, r)
    if (!anchor) continue
    const focus = 'region:' + i,
      p = [...base, 'regions', i],
      name = r.members.join(' ∩ ')
    const s = m.sets.find((q) => q.name === r.members[0])!
    const bounds =
      'M' +
      [s.x - s.rx - anchor.x, s.y - s.ry - anchor.y] +
      'h' +
      2 * s.rx +
      'v' +
      2 * s.ry +
      'h' +
      -2 * s.rx +
      'Z'
    const clips = m.sets.map((t) => {
      const arc = 'a' + [t.rx, t.ry, 0, 1, 0] + ','
      const d = 'M' + [t.x - anchor.x - t.rx, t.y - anchor.y] + arc + [2 * t.rx, 0] + arc + [-2 * t.rx, 0] + 'Z'
      return r.members.includes(t.name) ? d : bounds + d
    })
    const drag: Drag = (dx, dy) => [
      [[...p, 'dx'], round((r.dx ?? 0) + dx)],
      [[...p, 'dy'], round((r.dy ?? 0) + dy)],
    ]
    areas.push({
      ...anchor,
      focus,
      label: name + ' 영역',
      cursor: 'move',
      visual: { kind: 'vennArea', x: anchor.x, y: anchor.y, clips, bounds },
      drag,
    })
    if (r.label)
      labels.push({
        ...offsetGrip({ text: r.label }, anchor, fs, p, focus, name + ' 대표 기호'),
        showFor: undefined,
        drag,
      })
    r.notes?.forEach((n, j) => {
      const key = 'note:' + i + ':' + j
      labels.push({
        ...offsetGrip(n, anchor, fs, [...p, 'notes', j], key, name + ' 표기 ' + (j + 1)),
        showFor: undefined,
      })
    })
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
      label: '범례 위치',
      cursor: 'move',
      visual: { kind: 'annotation', width: l.width, height },
      drag: (dx, dy) => [
        [[...p, 'x'], round(l.x + dx)],
        [[...p, 'y'], round(l.y + dy)],
      ],
    })
    points.push({
      x: l.x + l.width,
      y: l.y + height / 2,
      focus: 'legend',
      showFor: ['legend'],
      label: '범례 너비',
      cursor: 'ew-resize',
      visual: { kind: 'tableEdge', column: true, span: height, value: l.width },
      drag: (dx) => [[[...p, 'width'], Math.max(1, round(l.width + dx))]],
    })
  }
  return [...areas, ...sets, ...labels, ...points]
}
