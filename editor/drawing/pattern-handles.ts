import { t } from '../../src/i18n/index'
import { minTileStep } from '../../src/drawing/pattern-tile'
import type { DiagramPoint } from '../../src/graphics/diagram-types'
import { hasColumns, inkAngle, inkPitch, type InkPattern } from '../../src/drawing/pattern-motifs'
import { dragAngle } from '../canvas/gizmo-alignment'
import type { Handle, Drag } from '../canvas/gizmo'
import type { Path } from '../model'

const clean = (x: number) => +x.toFixed(3)
export function patternHandles(
  m: InkPattern,
  base: Path,
  center: DiagramPoint,
  radius: number,
  focus: string,
  name: string,
): Handle[] {
  const angle = inkAngle(m),
    pitch = inkPitch(m),
    step = m.spacing,
    columns = hasColumns(m.kind)
  const theta = (angle * Math.PI) / 180,
    c = Math.cos(theta),
    s = Math.sin(theta)
  const u = columns ? (m.offset ?? 0) % pitch : 0,
    v = (m.phase ?? 0) % (columns && m.kind !== 'tile' ? 2 * step : step)
  const at = (dx: number, dy: number) => ({ x: center.x + dx * c + dy * s, y: center.y - dx * s + dy * c })
  const origin = at(u, v)
  const common = { focus, showFor: [focus] }
  const put = (prop: string, value: number): ReturnType<Drag> => [[[...base, prop], clean(value)]]
  const distance = Math.max(24, Math.min(65, radius * 0.58))
  const length = Math.max(distance, pitch * 1.5)
  const a = at(u + length, v)
  const rotate = (angle: number) => put('angle', angle)
  const drag: Drag = (x, y, shift) => {
    const patch = put('phase', (m.phase ?? 0) + x * s + y * c)
    if (columns && !shift) patch.push(...put('offset', (m.offset ?? 0) + x * c - y * s))
    return patch
  }
  const handles: Handle[] = [
    {
      ...common,
      ...a,
      label: t('{0} 무늬 회전', name),
      cursor: 'grab',
      drag: (x, y, shift) =>
        rotate(
          dragAngle(
            (Math.atan2(center.y - a.y - y, a.x + x - center.x) * 180) / Math.PI +
              (Math.atan2(v, length + u) * 180) / Math.PI,
            shift,
          ),
        ),
      nudge: (x, y) => rotate(angle + x - y),
      visual: { kind: 'inkGrip', mode: 'angle', angle, extent: length, value: angle },
    },
  ]
  function axis(horizontal: boolean) {
    const key = horizontal ? 'pitch' : 'spacing'
    const interval = horizontal ? pitch : step
    const count = Math.max(1, Math.min(10, Math.round(distance / interval)))
    const extent = interval * count
    const value = (n: number) =>
      put(
        key,
        Math.max(m.kind === 'tile' ? minTileStep(m, radius) : radius / (m.kind === 'hatch' ? 4090 : 177), 0.1, n),
      )
    const q = horizontal ? at(u - extent, v) : at(u, v + extent)
    handles.push({
      ...common,
      ...q,
      label: name + (horizontal ? t(' 무늬 가로 간격') : t(' 무늬 세로 간격')),
      cursor:
        Math.abs(c) > 0.8
          ? horizontal
            ? 'ew-resize'
            : 'ns-resize'
          : Math.abs(s) > 0.8
            ? horizontal
              ? 'ns-resize'
              : 'ew-resize'
            : 'grab',
      visual: { kind: 'inkGrip', mode: key, angle, extent, value: interval, count },
      drag: (x, y, shift, precise) => {
        const next = interval + (horizontal ? -(x * c - y * s) : x * s + y * c) / count
        return value(shift ? Math.round(next) : precise ? next : +next.toFixed(1))
      },
      nudge: (x, y) => value(interval + (x - y) * 0.5),
    })
  }
  if (columns) axis(true)
  axis(false)
  handles.push({
    ...common,
    ...origin,
    label: t('{0} 무늬 시작점', name),
    cursor: 'move',
    visual: { kind: 'inkGrip', mode: 'origin', angle, extent: 0, value: v },
    drag,
  })
  return handles
}
