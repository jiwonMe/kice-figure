import { t } from '../../src/i18n/index'
import type { TetrahedralNetMark } from '../../src/earth/tetra-types'
import { tetraLayout, tetraAxis } from '../../src/earth/tetra-geometry'
import { changeTetra, shiftVertices } from '../../src/earth/tetra-edit'
import { degrees, rad } from '../../src/earth/orbit-geometry'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'

export function tetraHandles(m: TetrahedralNetMark, base: Path) {
  const { units, vertices, oxygen, center, step, fs, caption, mid, h, l, end } = tetraLayout(m)
  const tiles: Handle[] = [],
    knobs: Handle[] = [],
    tools: Handle[] = []
  const axis = (x: number, y: number) => tetraAxis(m, x, y)
  const owner = new Map(units.map((q) => [q.key, q]))
  for (const { key, x, y, points, row, chain, path } of units) {
    const focus = 'unit:' + key,
      label = t('{0}줄 {1}단 사면체', chain + 1, (row + 1))
    tiles.push({
      x,
      y,
      focus,
      label,
      cursor: 'move',
      visual: {
        kind: 'tetraTile',
        path,
        x,
        y,
        radius: center,
        shared: points.filter((p) => p.units.length > 1).length,
      },
      drag: (a, b, lock) => [[[...base, 'shifts'], shiftVertices(m, points, a, b, lock)]],
    })
  }
  for (const v of vertices) {
    const focus = 'vertex:' + v.key
    const peers = v.units.map((k) => ({ x: owner.get(k)!.x - v.x, y: owner.get(k)!.y - v.y }))
    knobs.push({
      x: v.x,
      y: v.y,
      focus,
      label: (peers.length === 2 ? t('공유 산소 ') : t('산소 ')) + v.key,
      cursor: 'move',
      showFor: [focus, ...v.units.map((k) => 'unit:' + k)],
      visual: { kind: 'tetraOxygen', r: oxygen, peers, dx: v.shift.x, dy: v.shift.y },
      drag: (x, y, lock) => [[[...base, 'shifts'], shiftVertices(m, [v], x, y, lock)]],
    })
  }
  const rotation = m.rotation ?? 0,
    focus = 'diagram',
    showFor = ['', focus]
  function repeat(rows: boolean) {
    const key = rows ? 'rows' : 'chains',
      value = m[key],
      length = rows ? step : 3 * m.radius
    const point = rows ? axis(mid, end + step / 2 + oxygen) : axis(h + oxygen, end / 2)
    const resize = (d: number): ReturnType<Drag> => [
      [base, changeTetra(m, { [key]: Math.max(1, Math.min(rows ? 48 : 12, value + Math.round(d))) })],
    ]
    tools.push({
      ...point,
      label: rows ? t('사슬 길이') : t('사슬 줄 수'),
      focus,
      showFor,
      cursor: 'grab',
      visual: {
        kind: 'tetraRepeat',
        angle: rotation + (rows ? 90 : 0),
        rows,
        value,
        span: rows ? h - l : end + step,
      },
      drag: (x, y) => {
        const q = tetraAxis(m, x, y, true)
        return resize((rows ? q.y : q.x) / length)
      },
      nudge: (x, y) => resize(x - y),
    })
  }
  repeat(true)
  repeat(false)
  const radius = m.radius,
    factor = Math.max(1, Math.abs(l / radius)),
    pitch = axis(-radius * factor - oxygen - 8, 0)
  tools.push({
    ...pitch,
    label: t('사면체 크기'),
    focus,
    showFor,
    cursor: 'grab',
    visual: { kind: 'tetraPitch', angle: rotation, length: step, value: radius },
    drag: (x, y) => [[[...base, 'radius'], Math.max(0.1, round(radius - tetraAxis(m, x, y, true).x / factor))]],
    nudge: (x, y) => [[[...base, 'radius'], Math.max(0.1, round(radius + x - y))]],
  })
  const top = axis(0, -step / 2 - oxygen)
  const set = (angle: number): ReturnType<Drag> => [[[...base, 'rotation'], round(degrees(angle))]]
  tools.push({
    ...top,
    focus,
    showFor,
    label: t('사슬 회전'),
    cursor: 'grab',
    visual: { kind: 'rotate', angle: rotation - 90, value: rotation },
    drag: (x, y, shift) => {
      const a = Math.atan2(top.x + x, -top.y - y) / rad
      return set(shift ? Math.round(a / 15) * 15 : a)
    },
    nudge: (x, y) => set(rotation + x - y),
  })
  if (m.caption)
    tools.push({
      ...offsetGrip(m.caption, caption, fs, [...base, 'caption'], focus, t('구조 이름'), 0, fs * 0.86),
      showFor: undefined,
    })
  return [...tools, ...tiles, ...knobs]
}
