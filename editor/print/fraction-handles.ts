import { t } from '../../src/i18n/index'
import type { FractionMark } from '../../src/types'
import { fractionSpacing } from '../../src/print/fraction'
import type { Handle, Box } from '../canvas/gizmo'
import { round, type Path } from '../model'

export function fractionHandles(m: FractionMark, p: Path, line: Box) {
  const { padding, gap, denominatorGap, fontSize, denominatorSize, strokeWidth } = fractionSpacing(m)
  const x = line.x + line.w / 2,
    y = line.y + line.h / 2
  const value = (v: number) => round(Math.max(0, v))
  const list: Handle[] = []
  for (const up of [true, false]) {
    const sign = up ? -1 : 1
    const size = up ? fontSize : denominatorSize
    const distance = up ? gap : denominatorGap
    const offset = sign * (distance + size * 0.5)
    list.push({
      x,
      y: y + offset,
      label: t('{0} 간격', (up ? t('분자') : t('분모'))),
      cursor: 'ns-resize',
      visual: { kind: 'ratioGrip', mode: 'space', span: line.w, sign, value: distance, offset },
      drag: (_, dy, match) => {
        const next = value(distance + sign * dy)
        return [
          [[...p, 'gap'], up || match ? next : gap],
          [[...p, 'denominatorGap'], !up || match ? next : denominatorGap],
        ]
      },
    })
  }
  list.push({
    x: line.x + line.w,
    y,
    label: t('분수선 길이'),
    cursor: 'ew-resize',
    visual: { kind: 'ratioGrip', mode: 'padding', span: line.w, sign: 1, value: padding, offset: 0 },
    drag: (dx, _, reset) => [
      [[...p, 'padding'], reset ? 1 : value(padding + dx / (m.align === 'center' ? 1 : 2))],
    ],
  })
  list.push({
    x: line.x,
    y,
    label: t('분수선 굵기'),
    cursor: 'ns-resize',
    visual: { kind: 'ratioGrip', mode: 'ink', span: line.w, sign: -1, value: strokeWidth, offset: 0 },
    drag: (_, dy, shift) => [
      [[...p, 'strokeWidth'], value(shift ? Math.round(strokeWidth + dy / 4) : strokeWidth + dy / 4)],
    ],
  })
  return list
}
