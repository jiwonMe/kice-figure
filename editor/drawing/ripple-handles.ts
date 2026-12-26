import { t } from '../../src/i18n/index'
import type { rippleGeometry } from '../../src/drawing/ripple'
import { rad } from '../../src/earth/orbit-geometry'
import { round, type Path } from '../model'
import type { Handle } from '../canvas/gizmo'

export function rippleHandles(
  w: ReturnType<typeof rippleGeometry>,
  spec: { amplitude: number; cycles: number },
  p: Path,
  direction: number,
  focus: string,
  name: string,
): Handle[] {
  const { amplitude, cycles } = spec,
    angle = -direction,
    showFor = [focus]
  const project = (dx: number, dy: number, a: number) => dx * Math.cos(a * rad) - dy * Math.sin(a * rad)
  return [
    {
      ...w.crest,
      focus,
      showFor,
      cursor: 'grab',
      label: t('{0} 진폭', name),
      visual: { kind: 'rippleHeight', height: amplitude, angle },
      drag: (x, y) => [[[...p, 'amplitude'], Math.max(0.1, round(amplitude + project(x, y, direction + 90)))]],
    },
    {
      ...w.periodTip,
      focus,
      showFor,
      cursor: 'grab',
      label: t('{0} 물결 수', name),
      visual: { kind: 'ripplePitch', length: w.period, cycles, angle },
      drag: (x, y) => {
        const period = Math.max(w.length / 128, w.period + project(x, y, direction))
        return [[[...p, 'cycles'], Math.max(1, Math.min(128, Math.round(w.length / period)))]]
      },
    },
  ]
}
