import { t } from '../../../src/i18n/index'
import type { GridMapMark as Grid } from '../../../src/maps/grid/types'
import type { GridLayout } from '../../../src/maps/grid/layout'
import { contourKey, knotKey, labelKey, gridPart } from '../../../src/maps/grid/edit'
import { fieldLayout, labelsOf } from '../../../src/earth/isoline/layout'
import type { Path } from '../../model'
import type { Handle, Drag } from '../../canvas/gizmo'
import type { GridGripShape } from './handles'

const fix = (n: number) => +n.toFixed(6)
export function gridContourHandles(m: Grid, g: GridLayout, i: number, base: Path, z: number, focused?: string[]) {
  const { x, field, panel } = g.panels[i]
  if (!field) return []
  const lines: Handle[] = [],
    labels: Handle[] = [],
    points: Handle[] = []
  const selected = new Set(
    focused?.flatMap((key) => {
      const q = gridPart(m, key)
      return q && q.i === i && ['knot', 'line', 'label'].includes(q.kind) && 'j' in q ? [q.j] : []
    }),
  )
  for (const [j, l] of fieldLayout(field).lines.entries()) {
    const src = panel.contours![j],
      where = [...base, 'panels', i, 'contours', j]
    const key = contourKey(i, j),
      label = t('{0}번 지도 등고선 {1}', i + 1, (src.value || src.id)),
      mid = l.ruler.at(0.5)
    const visual: GridGripShape = {
      kind: 'gridGrip',
      part: 'line',
      tip: t('등고선 이동 · 선택하면 제어점 표시'),
      value: src.value ?? src.id,
      d: l.ruler.d,
      offset: mid,
    }
    const move: Drag = (dx, dy) => [
      [[...where, 'knots'], src.knots.map((k) => ({ ...k, x: fix(k.x + dx / g.w), y: fix(k.y + dy / g.h) }))],
    ]
    lines.push({ x: x + mid.x, y: mid.y, cursor: 'move', focus: key, label, visual, drag: move })
    for (const [k, v] of l.labels.entries()) {
      const a = l.ruler.at(v.at)
      labels.push({
        x: x + v.x,
        y: v.y,
        focus: labelKey(i, j, k),
        label: t('{0} 수치 {1}', label, (k + 1)),
        cursor: 'move',
        visual: {
          kind: 'gridGrip',
          part: 'label',
          tip: t('선을 따라 이동 · Alt 자유 배치 · 더블클릭 값 편집'),
          value: Math.round(v.at * 100) + '%',
          width: v.width,
          height: v.height,
          angle: v.angle,
        },
        handlesAlt: true,
        drag: (dx, dy, _, __, alt) => {
          if (alt)
            return [
              [[...where, 'dx'], fix((src.dx ?? 0) + dx)],
              [[...where, 'dy'], fix((src.dy ?? 0) + dy)],
            ]
          const at = fix(l.ruler.nearest({ x: a.x + dx, y: a.y + dy }).at)
          return [[[...where, 'labels'], labelsOf(src).map((b, n) => (n === k ? at : b))]]
        },
      })
    }
    if (!selected.has(j)) continue
    for (const [k, v] of l.q.knots.entries()) {
      const old = src.knots[k]
      points.push({
        x: x + v.x,
        y: v.y,
        label: t('{0} 제어점 {1}', label, (k + 1)),
        focus: knotKey(i, j, k),
        cursor: 'move',
        visual: {
          kind: 'gridGrip',
          part: 'knot',
          tip: t('곡선 모양 조절 · Shift 방향 고정'),
          value: old.x.toFixed(2) + ' · ' + old.y.toFixed(2),
        },
        drag: (dx, dy, shift, free) => {
          if (shift) {
            if (Math.abs(dx) >= Math.abs(dy)) dy = 0
            else dx = 0
          }
          const { c, r } = g.read({ x: v.x + dx, y: v.y + dy })
          const snap = (n: number, max: number, unit: number) =>
            !free && Math.min(Math.abs(n), Math.abs(n - max)) * z * unit < 4 ? (n < max / 2 ? 0 : max) : fix(n)
          return [[[...where, 'knots', k], { ...old, x: snap(c, m.columns, g.w), y: snap(r, m.rows, g.h) }]]
        },
      })
    }
  }
  return [...lines, ...labels, ...points]
}
