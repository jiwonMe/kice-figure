import { t } from '../../src/i18n/index'
import { signalHighlight } from '../../src/charts/signal-highlight'
import type { SignalHighlight } from '../../src/charts/signal-types'
import type { DiagramPoint } from '../../src/graphics/diagram-types'
import type { Handle } from '../canvas/gizmo'
import type { Path } from '../model'

const tidy = (v: number) => +v.toFixed(3)

/** The measurement itself stays available under the ring. Only its outline moves the annotation. */
export function highlightHandles(
  at: DiagramPoint,
  h: SignalHighlight,
  path: Path,
  focus: string,
  name: string,
  fs: number,
): Handle[] {
  const { center, d, project, local } = signalHighlight(at, h)
  const label = t('{0} 강조 타원', name)
  const angle = h.angle ?? 0
  const handles: Handle[] = [
    {
      ...center,
      focus,
      label,
      cursor: 'move',
      visual: { kind: 'curveTrace', d, ...center, motion: 'move' },
      drag: (dx, dy, shift) => {
        if (shift) {
          if (Math.abs(dx) >= Math.abs(dy)) dy = 0
          else dx = 0
        }
        return [[path, { ...h, dx: tidy((h.dx ?? 0) + dx), dy: tidy((h.dy ?? 0) + dy) }]]
      },
    },
  ]
  const showFor = [focus]
  for (const axis of ['rx', 'ry'] as const) {
    const wide = axis === 'rx'
    for (const sign of [-1, 1]) {
      const pos = project(wide ? h.rx * sign : 0, wide ? 0 : h.ry * sign)
      handles.push({
        ...pos,
        focus,
        showFor,
        cursor: wide ? 'ew-resize' : 'ns-resize',
        label: t('{0}{1} · Shift로 비율 고정', label, (wide ? t(' 너비') : t(' 높이'))),
        visual: { kind: 'deviceEdge', angle: angle + (wide ? 0 : 90), value: 2 * h[axis] },
        drag(dx, dy, shift) {
          const q = local({ x: pos.x + dx, y: pos.y + dy })
          const r = Math.max(fs * 0.16, sign * (wide ? q.x : q.y))
          const other = wide ? 'ry' : 'rx'
          return [
            [
              path,
              {
                ...h,
                [axis]: tidy(r),
                [other]: shift ? Math.max(0.01, tidy((h[other] * r) / h[axis])) : h[other],
              },
            ],
          ]
        },
      })
    }
  }
  const turn = project(0, -h.ry - fs * 1.12)
  handles.push({
    ...turn,
    focus,
    showFor,
    cursor: 'grab',
    label: t('{0} 회전', label),
    visual: { kind: 'rotate', angle: angle - 90, value: angle },
    drag(dx, dy, shift) {
      const a = (Math.atan2(turn.x + dx - center.x, center.y - turn.y - dy) * 180) / Math.PI
      return [[[...path, 'angle'], shift ? Math.round(a / 15) * 15 : tidy(a)]]
    },
  })
  return handles
}
