import type { DrawingGuideMark } from '../src/guide-types'
import { guideCount } from '../src/guide-edit'
import { measurementHandles, moved } from './measurement-handles'
import { offsetGrip } from './label-handles'
import { round, type Path } from './model'
import type { Handle } from './gizmo'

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
        m.formula.leader ? '설명 글자' : '수식',
      ),
    )
    if (m.formula.leader) {
      const text = m.formula
      ends.push({
        x: 0,
        y: 0,
        focus: 'formula',
        label: '지시선 끝점',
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
  for (const [i, g] of (m.guides ?? []).entries()) {
    if (g.kind !== 'dimension') continue
    const focus = 'guides:' + i
    const path = [...base, 'guides', i]
    const vertical = g.axis === 'y'
    const baseline =
      g.baseline ?? (vertical ? Math.min(g.from.x, g.to.x) - fs * 2 : Math.max(g.from.y, g.to.y) + fs * 2)
    const at = vertical ? { x: baseline, y: g.to.y } : { x: g.to.x, y: baseline }
    ends.push({
      ...at,
      focus,
      label: '치수선 위치',
      cursor: vertical ? 'ew-resize' : 'ns-resize',
      visual: { kind: 'tableEdge', column: vertical, span: 0, value: baseline },
      drag: (dx, dy) => [[[...path, 'baseline'], round(baseline + (vertical ? dx : dy))]],
    })
  }
  for (const [i, a] of (m.angles ?? []).entries()) {
    const vertex = ends.find((h) => h.focus === 'angles:' + i && h.label.endsWith('꼭짓점'))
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
