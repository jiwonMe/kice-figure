import { t } from '../../src/i18n/index'
import type { DrawingGuideMark } from '../../src/drawing/guide-types'
import { guideCount } from '../../src/drawing/guide-edit'
import { measurementHandles, moved } from '../properties/measurement-handles'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Handle } from '../canvas/gizmo'

export function guideHandles(m: DrawingGuideMark, base: Path): Handle[] {
  const fs = m.fontSize ?? 18
  const { paths, ends } = measurementHandles(
    base,
    fs,
    (m.guides ?? []).map((guide) => ({ guide, a: guide.from, b: guide.to })),
    (m.angles ?? []).map((item) => ({ item, p: item.vertex, a: item.from, b: item.to })),
  )
  if (m.formula) {
    paths.push(
      offsetGrip(
        m.formula,
        { x: 0, y: 0 },
        fs,
        [...base, 'formula'],
        'formula',
        m.formula.leader ? t('설명 글자') : t('수식'),
      ),
    )
    if (m.formula.leader) {
      const text = m.formula
      ends.push({
        x: 0,
        y: 0,
        focus: 'formula',
        label: t('지시선 끝점'),
        cursor: 'crosshair',
        visual: { kind: 'opticalPoint' },
        drag: (dx, dy) => [
          [[...base, 'x'], round(m.x + dx)],
          [[...base, 'y'], round(m.y + dy)],
          [[...base, 'formula', 'dx'], round((text.dx ?? 0) - dx)],
          [[...base, 'formula', 'dy'], round((text.dy ?? 0) - dy)],
        ],
      })
    }
  }
  for (const [i, a] of (m.angles ?? []).entries()) {
    const vertex = ends.find((h) => h.focus === 'angles:' + i && h.label.endsWith(t('꼭짓점')))
    if (vertex) {
      vertex.drag = (dx, dy) => [
        [
          [...base, 'angles', i],
          { ...a, vertex: moved(a.vertex, dx, dy), from: moved(a.from, dx, dy), to: moved(a.to, dx, dy) },
        ],
      ]
    }
  }
  const grips = [...paths, ...ends]
  if (guideCount(m) === 1) for (const h of grips) delete h.showFor
  return grips
}
