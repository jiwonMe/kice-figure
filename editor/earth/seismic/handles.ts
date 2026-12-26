import { t as tr } from '../../../src/i18n/index'
import type { Handle } from '../../canvas/gizmo'
import type { Path } from '../../model'
import type { Plate } from '../../../src/earth/seismic/parts'
import { mapHandles } from './map-handles'
import { sectionHandles } from './section-handles'
export type { SeismicGripShape } from './gizmo-tools'
import { num, scaled, factory } from './gizmo-tools'

export function seismicHandles(m: Plate, base: Path, z = 1): Handle[] {
  const t = factory(m, base)
  if (m.type === 'seismicMap') mapHandles(m, z, t)
  else sectionHandles(m, z, t)
  const fs = m.fontSize ?? 21,
    sw = m.strokeWidth ?? (m.type === 'seismicMap' ? 1.3 : 1.15)
  const edge = m.type === 'seismicSection' ? m.height : 0
  t.grip(
    t.handles,
    { x: m.width + 16 / z, y: edge + 19 / z },
    'font',
    undefined,
    tr('기본 글자 크기'),
    tr('위아래로 기본 글자 크기 변경'),
    num(fs) + ' px',
    (_, dy, shift) => t.write(['fontSize'], Math.max(2, scaled(fs - dy * 0.45, shift))),
    {},
    { cursor: 'ns-resize', keepSelection: true, showFor: [''] },
  )
  t.grip(
    t.handles,
    { x: m.width + 16 / z, y: edge + 44 / z },
    'weight',
    undefined,
    tr('기본 선 굵기'),
    tr('좌우로 기본 선 굵기 변경'),
    num(sw) + ' px',
    (dx, _, shift) => t.write(['strokeWidth'], Math.max(0.1, scaled(sw + dx / 14, shift))),
    {},
    { cursor: 'ew-resize', keepSelection: true, showFor: [''] },
  )
  return [...t.surfaces, ...t.handles, ...t.above]
}
