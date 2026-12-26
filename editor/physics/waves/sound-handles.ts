import { t as tr } from '../../../src/i18n/index'
import type { MotionBody } from '../../../src/physics/mechanics/motion-types'
import type { MotionBox } from '../../../src/physics/mechanics/motion-geometry'
import { cycleMouth, soundLayout } from '../../../src/physics/waves/sound'
import { directionOf } from '../../../src/graphics/diagram-vector'
import { dragAngle } from '../../canvas/gizmo-alignment'
import { offsetGrip } from '../../properties/label-handles'
import { moved } from '../../properties/measurement-handles'
import { round, type Path } from '../../model'
import type { Handle, Drag } from '../../canvas/gizmo'

export function soundHandles(b: MotionBody, box: MotionBox, focus: string, path: Path, fs: number) {
  const grips: Handle[] = [],
    labels: Handle[] = []
  const { arcs, spread, gap, aperture, mouths, facing, depth, bulb, x, y, mount, base } = soundLayout(b, box)
  const s = b.sound,
    p = [...path, 'sound'],
    q = [...p, 'waves'],
    showFor = [focus]
  if (s?.frequency)
    labels.push(
      offsetGrip(
        s.frequency,
        box,
        fs,
        [...p, 'frequency'],
        focus,
        tr('{0} 진동수', b.id),
        0,
        -box.height / 2 - fs * 2.2,
      ),
    )
  const waves = s?.waves
  if (waves)
    for (const { d, index, sign, center, mid, end, radius } of arcs) {
      const side = sign > 0 ? tr('오른쪽') : tr('왼쪽'),
        primary = index === waves.count - 1
      const pitch = index ? waves.pitch : gap
      const adjust = (v: number) =>
        [
          [[...q, index ? 'pitch' : 'gap'], Math.max(index ? 0.2 : 0, round(pitch + v / (index || 1)))],
        ] satisfies ReturnType<Drag>
      grips.push({
        ...mid,
        focus,
        showFor,
        label: tr('{0} {1} 음파 {2}', b.id, side, (index + 1)),
        cursor: 'ew-resize',
        visual: { kind: 'soundArc', sign, pitch, gap: !index, d, ...mid, primary },
        drag: (u) => adjust(u * sign),
        nudge: (u, v) => adjust((u - v) * (index || 1)),
      })
      if (primary) {
        const set = (a: number) =>
          [[[...q, 'spread'], round(Math.min(90, Math.max(1, a)))]] satisfies ReturnType<Drag>
        grips.push({
          ...end,
          focus,
          showFor,
          label: tr('{0} {1} 음파 펼침각', b.id, side),
          cursor: 'grab',
          visual: { kind: 'soundSpread', angle: -directionOf(center, end), radius, spread },
          drag: (u, v, lock) => {
            const t = moved(end, u, v)
            return set(
              dragAngle(directionOf({ x: 0, y: 0 }, { x: sign * (t.x - center.x), y: t.y - center.y }), lock),
            )
          },
          nudge: (u, v) => set(spread + u - v),
        })
      }
    }
  if (!bulb)
    for (const { sign, x: cx } of mouths) {
      grips.push({
        x: cx,
        y,
        focus,
        showFor,
        label: tr('{0} 나팔 {1}', b.id, (sign > 0 ? tr('오른쪽') : tr('왼쪽'))),
        cursor: 'ew-resize',
        visual: { kind: 'soundMouth', sign, aperture, depth },
        click: () => [[[...p, 'facing'], cycleMouth(facing)]],
        drag: (u) => [[[...p, 'depth'], Math.max(1, round(depth + sign * u))]],
      })
    }
  const sign = mount === 'suspended' ? -1 : 1
  grips.push({
    x: bulb ? x : mouths[0].x,
    y: y + (sign * aperture) / 2,
    focus,
    showFor,
    label: b.id + ' ' + (bulb ? tr('지름') : tr('나팔 높이')),
    cursor: 'ns-resize',
    visual: { kind: 'length', vertical: true, value: aperture },
    drag: (_, v) => [[[...p, 'aperture'], Math.min(box.height - base, Math.max(1, round(aperture + sign * v)))]],
  })
  return { grips, labels }
}
