import { NodeGrip, TrackGrip } from '../../canvas/GripPrimitives'
import type { FringeShape } from '../../canvas/gizmo-shapes'

export function FringeGrip({ shape: s, z }: { shape: FringeShape; z: number }) {
  switch (s.kind) {
    case 'fringeStrip':
      return (
        <rect
          x={(-s.width * z) / 2}
          y={(-s.height * z) / 2}
          width={s.width * z}
          height={s.height * z}
          className="part-outline"
        />
      )
    case 'fringeAnchor':
      return (
        <g transform={s.vertical ? 'rotate(90)' : undefined}>
          <line y2={s.span * z} className="part-guide" />
          <g transform="translate(0 -14)">
            <circle r={11} className="handle-target" />
            <path d="M0,6L-5,0A5,5 0 1 1 5,0Z" className="control-surface" />
            <path d="M-10,-4L-13,-1L-10,2M10,-4L13,-1L10,2" className="part-line part-detail" />
          </g>
        </g>
      )
    case 'fringePitch': {
      const w = s.period * z * s.sign
      return (
        <g transform={s.vertical ? 'rotate(90)' : undefined}>
          <line x1={-w} y1={-15} y2={-15} className="part-line" />
          <path className="part-guide" d="M0,-12V3" />
          <TrackGrip y={-15} />
          <path
            className="part-line part-detail"
            d={'M' + -w + ',-24q' + [w * 0.25, -11, w * 0.5, 0] + 't' + [w * 0.5, 0]}
          />
        </g>
      )
    }
    case 'sample': {
      const r = Math.max(6, s.radius * z + 3)
      return (
        <g transform={s.vertical ? 'rotate(90)' : undefined}>
          <circle r={r + 4} className="handle-target" />
          <circle r={r} className="part-outline" />
          <path
            className="part-detail part-line"
            d={'M' + (-r - 9) + ',0h6M' + (r + 3) + ',0h6M0,' + (-r - 9) + 'v6M0,' + (r + 3) + 'v6'}
          />
        </g>
      )
    }
    case 'slitSpacing':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <circle r={10} className="handle-target" />
          {s.edge ? (
            <>
              <path d="M-5,-3V0H5V-3" className="part-line" />
              <NodeGrip r={3.6} />
            </>
          ) : (
            <>
              <path
                d="M-5,3L0,-3L5,3"
                transform={s.sign > 0 ? 'rotate(180)' : undefined}
                className="control-surface"
              />
              <path
                d={'M-5,' + (-s.gap * z) / 2 + 'h10M-5,' + (s.gap * z) / 2 + 'h10'}
                className="part-line part-detail"
              />
            </>
          )}
        </g>
      )
  }
}
