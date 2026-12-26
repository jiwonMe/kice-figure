import { t } from '../../src/i18n/index'
import { dragAngle } from '../canvas/gizmo-alignment'
import type { ElectronShellMark } from '../../src/chemistry/chemistry-types'
import { ringPoint, ringSlots, shellLayout } from '../../src/chemistry/chemistry-geometry'
import { setRing, turnRing, toggleSlot } from '../../src/chemistry/shell-edit'
import { degrees, rad } from '../../src/earth/orbit-geometry'
import { round, type Path } from '../model'
import type { Drag, Handle } from '../canvas/gizmo'

export function shellHandles(m: ElectronShellMark, base: Path): Handle[] {
  const rings: Handle[] = [],
    cores: Handle[] = [],
    dots: Handle[] = [],
    pairs: Handle[] = []
  const { positions, shared } = shellLayout(m)
  const { radius: r, pitch = r, electronRadius: er = r * 0.15, nucleusRadius: nr = r * 0.32 } = m
  for (const [i, { x, shells, gap }] of positions.entries()) {
    const core = 'nucleus:' + i
    const move: Drag = (u, v) => [
      [[...base, 'x'], round(m.x + u)],
      [[...base, 'y'], round(m.y + v)],
    ]
    const size: Drag = (u) => [[[...base, 'nucleusRadius'], Math.max(1, round(nr + u))]]
    cores.push({
      x,
      y: 0,
      focus: core,
      label: t('원자핵 {0}', (i + 1)),
      visual: { kind: 'nucleus', radius: nr },
      cursor: 'move',
      drag: move,
    })
    cores.push({
      x: x + nr,
      y: 0,
      focus: core,
      showFor: [core],
      cursor: 'ew-resize',
      label: t('원자핵 반지름 {0}', (i + 1)),
      visual: { kind: 'radius', radius: nr, angle: 0 },
      drag: size,
    })
    if (i > 0) {
      const last = positions[i - 1]
      cores.push({
        x: (x + last.x) / 2,
        y: Math.max(positions[i].outer, last.outer) + r * 0.89,
        label: t('원자 사이 {0}', i),
        focus: core,
        cursor: 'ew-resize',
        visual: { kind: 'gap', width: x - last.x },
        drag: (u) => [
          [[...base, 'atoms', i, 'gapBefore'], round(Math.max(-last.outer - positions[i].outer + 1, gap + u))],
        ],
      })
    }
    for (const [j, shell] of shells.entries()) {
      const a = r + pitch * j,
        focus = 'ring:' + i + ':' + j
      const { slots, phase, occupied } = ringSlots(shell)
      const adjust = (delta: number) =>
        [
          [[...base, j ? 'pitch' : 'radius'], Math.max(0.2, round(j ? pitch + delta / j : r + delta))],
        ] satisfies ReturnType<Drag>
      const grab =
        (x: number, y: number): Drag =>
        (u, v) =>
          adjust(Math.hypot(x + u, y + v) - Math.hypot(x, y))
      const selected = [focus]
      if (slots < 80) for (let k = 0; k < slots; k++) selected.push('slot:' + i + ':' + j + ':' + k)
      // Put the pull tab between consecutive slots, including vacant ones.
      // The tab rotates with the electron arrangement.
      const sector = 360 / Math.max(1, slots)
      const angle = phase - 90 + (Math.floor((45 - phase) / sector) + 0.5) * sector
      rings.push({
        x,
        y: 0,
        focus,
        label: t('원자 {0} · {1}번째 껍질', (i + 1), (j + 1)),
        cursor: 'grab',
        visual: { kind: 'shell', radius: a, electrons: occupied.length, angle },
        grab,
        drag: (u, v) => adjust(u - v),
      })
      for (let slot = 0; slot < slots; slot++) {
        const present = occupied.includes(slot)
        if (!present && slots > 80) continue
        const at = ringPoint(a, slots, slot, phase)
        const angle = phase + (slot * 360) / slots
        const rotate = (v: number) =>
          [[base, setRing(m, i, j, turnRing(shell, round(degrees(v))))]] satisfies ReturnType<Drag>
        const drag: Drag = (u, v, shift) =>
          rotate(dragAngle(phase + Math.atan2(at.x + u, -at.y - v) / rad - angle, shift))
        const showFor = present ? undefined : selected
        dots.push({
          x: x + at.x,
          y: at.y,
          focus: 'slot:' + i + ':' + j + ':' + slot,
          showFor,
          label: t('원자 {0} · {1}껍질 {2}{3}', (i + 1), (j + 1), (present ? t('전자 ') : t('빈자리 ')), (slot + 1)),
          cursor: 'grab',
          visual: { kind: 'electron', radius: er, angle, present },
          drag,
          nudge: (u, v) => rotate(phase + u - v),
          click: () => [[base, setRing(m, i, j, toggleSlot(shell, slot))]],
        })
      }
    }
  }
  for (const { x, i, height, pair, step } of shared) {
    const p = [...base, 'atoms', i, 'sharedBefore']
    const resize: Drag = (_, v) => [[[...p, 'separation'], Math.max(2, round(height + 2 * v))]]
    pairs.push({
      x,
      y: 0,
      label: t('공유 전자쌍 {0}', i),
      focus: 'pair:' + i,
      cursor: 'ns-resize',
      visual: { kind: 'sharedPair', height, gap: step, count: pair.order, radius: er },
      click: [[[...p, 'order'], (pair.order % 3) + 1]],
      drag: resize,
      grab: (_, y) => (u, v) => resize(u, y < 0 ? -v : v),
    })
  }
  return [...rings, ...cores, ...dots, ...pairs]
}
