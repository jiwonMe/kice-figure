import type { SpinShape } from '../canvas/gizmo-shapes'
import { TrackGrip } from '../canvas/GripPrimitives'

export function SpinGrip({ shape: s, z }: { shape: SpinShape; z: number }) {
  switch (s.kind) {
    case 'spinBox':
      return (
        <rect className="part-outline" x={(-s.w * z) / 2} y={(-s.h * z) / 2} width={s.w * z} height={s.h * z} />
      )
    case 'spinArrow': {
      const tip = (s.h * z) / 2,
        w = Math.max(6, Math.min(19, s.pitch * z))
      return (
        <g transform={'scale(1 ' + (s.up ? 1 : -1) + ')'}>
          <rect className="handle-target" x={-w / 2} y={-tip - 2} width={w} height={tip * 2 + 4} />
          <path className="part-line traced-path" d={'M0,' + tip + 'V' + -tip + 'm-4,6l4,-6l4,6'} />
          <path className="part-line part-detail" d={'M-4,' + (tip - 5) + 'l4,6l4,-6'} />
        </g>
      )
    }
    case 'spinAdd':
      return (
        <g transform={'translate(' + (s.up ? -10 : 10) + ' 14)'}>
          <circle className="handle-target" r={10} />
          <circle className="control-surface" r={8} />
          <path className="part-line" transform={'scale(1 ' + (s.up ? 1 : -1) + ')'} d="M0,4V-4M-3,-1L0,-4L3,-1" />
        </g>
      )
    case 'spinGap': {
      const half = (s.gap * z) / 2
      return (
        <>
          <path className="part-guide part-detail" d={'M' + -half + ',0H' + half} />
          <rect
            className="handle-target"
            x={-Math.min(9, half)}
            y={(-s.h * z) / 2}
            width={Math.max(3, Math.min(18, 2 * half))}
            height={s.h * z}
          />
          <path className="part-line" d="M-2,-5V5M2,-5V5" />
        </>
      )
    }
    case 'spinEdge':
      return (
        <g transform={'rotate(' + (s.width ? 0 : 90) + ')'}>
          <line className="part-line" y1={(-s.span * z) / 2} y2={(s.span * z) / 2} />
          <TrackGrip />
        </g>
      )
  }
}
