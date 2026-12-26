import { t } from '../../src/i18n/index'
import type { DiagramAnnotation } from '../../src/graphics/diagram-types'
import type { FigureMark } from '../../src/types'
import { calloutGeometry } from '../../src/graphics/callout'
import { labelBox } from '../../src/graphics/diagram-label'
import { between, directionOf, offsetPoint } from '../../src/graphics/diagram-vector'
import { dragAngle } from '../canvas/gizmo-alignment'
import { round, type Path } from '../model'
import type { ScienceKind } from '../science-catalog'
import type { Handle, Drag } from '../canvas/gizmo'

export type ScienceMark = Extract<FigureMark, { type: ScienceKind }>
export const annotationName = (n: DiagramAnnotation) =>
  'kind' in n
    ? n.kind === 'line'
      ? t('선분')
      : n.kind === 'north'
        ? t('방위표')
        : t('화살표')
    : n.text.replace(/\n/g, ' ') || t('빈 글자')
// Family members have user-defined, unprefixed IDs.
export function annotationKey(m: ScienceMark, i: number) {
  let key = 'annotation:' + i
  if (m.type === 'pedigree') while (m.members.some((p) => p.id === key)) key = ':' + key
  return key
}
export function annotationIndex(m: ScienceMark, key?: string) {
  if (!key || !/^:*annotation:\d+$/.test(key)) return -1
  const i = Number(key.slice(key.lastIndexOf(':') + 1))
  return m.annotations?.[i] && key === annotationKey(m, i) ? i : -1
}
export function annotationHandles(m: ScienceMark, base: Path) {
  const items: Handle[] = [],
    ends: Handle[] = []
  for (const [i, n] of (m.annotations ?? []).entries()) {
    const path = [...base, 'annotations', i],
      focus = annotationKey(m, i),
      label = t('주석 {0} {1}', (i + 1), annotationName(n))
    if (!('kind' in n)) {
      const size = n.fontSize ?? 26,
        b = labelBox(n, n, size),
        w = b.width,
        h = b.height
      const angle = n.box ? 0 : (n.angle ?? 0)
      const { x, y } = offsetPoint(
        n,
        -angle,
        n.box ? 0 : n.align === 'left' ? w / 2 : n.align === 'right' ? -w / 2 : 0,
      )
      const layer = n.box ? ends : items
      layer.push({
        x,
        y,
        focus,
        label,
        cursor: 'move',
        visual: { kind: 'annotation', width: w, height: h, note: true, angle },
        drag: (dx, dy) => [
          [[...path, 'x'], round(n.x + dx)],
          [[...path, 'y'], round(n.y + dy)],
        ],
      })
      if (!n.box) {
        const grip = offsetPoint({ x, y }, 90 - angle, h / 2)
        const turn =
          (u: number, v: number): Drag =>
          (dx, dy, lock) => {
            const at = { x: grip.x + u, y: grip.y + v }
            const delta = directionOf(n, at) - directionOf(n, { x: at.x + dx, y: at.y + dy })
            return [[[...path, 'angle'], round(dragAngle(((angle + delta + 900) % 360) - 180, lock))]]
          }
        ends.push({
          ...grip,
          focus,
          showFor: [focus],
          cursor: 'grab',
          label: t('{0} 회전', label),
          visual: { kind: 'rotate', angle: angle - 90, value: angle },
          grab: turn,
          drag: turn(0, 0),
        })
      }
      if (n.box) {
        const box = n.box,
          tail = box.tail,
          bp = [...path, 'box']
        const c = calloutGeometry(n, box)
        // Keep the radius control inside the corner even when radius is zero.
        const inset = Math.min(Math.min(w, h) / 2, Math.max(c.corner, Math.min(w, h) * 0.12))
        const max = Math.min(w, h) / 2
        ends.push({
          x: x - w / 2 + inset,
          y: y - h / 2 + inset,
          focus,
          showFor: [focus],
          label: t('{0} 둥근 모서리', label),
          cursor: 'nwse-resize',
          visual: { kind: 'boxRound', radius: c.corner, max },
          drag: (dx, dy) => [[[...bp, 'corner'], Math.min(max, Math.max(0, round(c.corner + (dx + dy) / 2)))]],
        })
        if (tail) {
          const p = [...bp, 'tail']
          ends.push({
            ...c.base,
            focus,
            showFor: [focus],
            label: t('{0} 꼬리 시작점', label),
            cursor: c.vertical ? 'ns-resize' : 'ew-resize',
            visual: { kind: 'bubbleBase', vertical: c.vertical, span: c.width, at: c.at },
            drag: (dx, dy) => [
              [[...p, 'at'], Math.max(0, Math.min(1, round(c.at + (c.vertical ? dy : dx) / (2 * c.limit || 1))))],
            ],
          })
          ends.push({
            ...c.tip,
            focus,
            showFor: [focus],
            label: t('{0} 꼬리 끝점', label),
            cursor: 'crosshair',
            visual: {
              kind: 'bubbleTip',
              dx: c.base.x - c.tip.x,
              dy: c.base.y - c.tip.y,
              angle: -directionOf(c.base, c.tip) - 90,
              active: c.active,
            },
            drag: (dx, dy, lock) => {
              let q = { x: tail.x + dx, y: tail.y + dy }
              if (lock) {
                const zero = { x: 0, y: 0 }
                q = offsetPoint(zero, dragAngle(directionOf(zero, q), true), Math.hypot(q.x, q.y))
              }
              return [
                [[...p, 'x'], round(q.x)],
                [[...p, 'y'], round(q.y)],
              ]
            },
          })
        }
      }
      if (n.box)
        for (const vertical of [false, true]) {
          const field = vertical ? 'height' : 'width',
            v = n.box[field]
          const away = n.box.tail ? ((n.box.tail.at ?? 0.5) < 0.5 ? 0.29 : -0.29) : 0
          ends.push({
            x: x + (vertical ? w * away : w / 2),
            y: n.y + (vertical ? h / 2 : h * away),
            focus,
            showFor: [focus],
            cursor: vertical ? 'ns-resize' : 'ew-resize',
            label: label + (vertical ? t(' 상자 높이') : t(' 상자 너비')),
            visual: { kind: 'length', vertical, value: v },
            drag: (dx, dy) => [[[...path, 'box', field], Math.max(1, round(v + 2 * (vertical ? dy : dx)))]],
          })
        }
    } else {
      const a = { x: n.x, y: n.y },
        b = { x: n.x2, y: n.y2 },
        mid = between(a, b)
      const length = Math.hypot(a.x - b.x, a.y - b.y),
        angle = -directionOf(a, b)
      const move: Drag = (dx, dy) => [
        [path, { ...n, x: round(a.x + dx), y: round(a.y + dy), x2: round(b.x + dx), y2: round(b.y + dy) }],
      ]
      items.push({
        ...mid,
        focus,
        label,
        cursor: 'move',
        drag: move,
        visual: {
          kind: 'noteStroke',
          length,
          angle,
          north: n.kind === 'north',
          arrow: n.kind === 'arrow',
          double: n.kind === 'arrow' && !!n.double,
        },
      })
      for (const tip of [false, true]) {
        const p = tip ? b : a,
          q = tip ? a : b
        ends.push({
          ...p,
          focus,
          showFor: [focus],
          label: label + (tip ? t(' 끝점') : t(' 시작점')),
          cursor: 'crosshair',
          visual: {
            kind: 'noteEnd',
            arrow: n.kind === 'arrow' && (tip || !!n.double),
            angle: angle + (tip ? 0 : 180),
            length,
          },
          drag: (dx, dy, lock) => {
            let pt = { x: p.x + dx, y: p.y + dy }
            if (lock) pt = offsetPoint(q, dragAngle(directionOf(q, pt), true), Math.hypot(pt.x - q.x, pt.y - q.y))
            return [
              [[...path, tip ? 'x2' : 'x'], round(pt.x)],
              [[...path, tip ? 'y2' : 'y'], round(pt.y)],
            ]
          },
        })
      }
    }
  }
  return { items, ends }
}
