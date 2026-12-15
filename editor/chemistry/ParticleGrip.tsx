import type { ParticleShape } from '../canvas/gizmo-shapes'
import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'

export function ParticleGrip({ shape: s, z }: { shape: ParticleShape; z: number }) {
  switch (s.kind) {
    case 'sampleFrame':
    case 'sampleBody': {
      const frame = s.kind === 'sampleFrame'
      return (
        <>
          <g transform={'scale(' + z + ') translate(' + [-s.x, -s.y] + ')'}>
            <path
              className="part-hit"
              d={s.d}
              vectorEffect="non-scaling-stroke"
              style={{ pointerEvents: frame ? 'stroke' : 'all', strokeWidth: frame ? 11 : 4 }}
            />
            <path
              className={frame ? 'part-line traced-path' : 'part-outline'}
              d={s.d}
              pointerEvents="none"
              vectorEffect="non-scaling-stroke"
            />
            {!frame && s.peers && (
              <path className="part-line part-detail" vectorEffect="non-scaling-stroke" d={s.peers} />
            )}
          </g>
          {!frame && <circle className="handle-target" r={Math.max(4, s.r * z * 0.92)} />}
        </>
      )
    }
    case 'sampleEdge':
      return s.skew ? (
        <g>
          <circle className="handle-target" r={10} />
          <path className="control-surface" d="M-7,4L-3,-4H7L3,4Z" />
        </g>
      ) : (
        <TrackGrip angle={s.angle} />
      )
    case 'sampleRadius':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <path className="part-guide" d={'M' + -s.r * z + ',0H12'} />
          <g transform="translate(12)">
            <circle className="handle-target" r={10} />
            <NodeGrip r={4.6} />
            {s.shared && <circle className="part-line" r={7.35} strokeDasharray="2 2" />}
          </g>
        </g>
      )
    case 'sampleRotate':
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <line className="part-guide" x2={-s.r * z} />
          <circle className="handle-target" r={12} />
          <circle className="control-surface" r={9} />
          <path className="part-line" fill="none" d="M4,-1A4.4,4.4 0 1 0 3,3M4,-5V-1H0" />
        </g>
      )
    case 'bondSize':
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <path className="part-guide" d={'M0,0H' + -s.r * z} />
          <circle className="handle-target" r={10} />
          <NodeGrip r={5} />
          <circle className="part-line" strokeDasharray="1.5 2" r={8} />
        </g>
      )
    case 'sampleSolo':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line className="part-guide" x2={24} />
          <g transform={'translate(24) rotate(' + -s.angle + ')'}>
            <circle className="handle-target" r={11} />
            <circle className="control-surface" r={8.75} />
            <path
              className="part-line"
              d="M-5,0H5M-3,-2L-5,0L-3,2M3,-2L5,0L3,2M0,-5V5M-2,-3L0,-5L2,-3M-2,3L0,5L2,3"
            />
          </g>
        </g>
      )
    case 'sampleOrbit':
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          {s.satellite && <circle className="part-guide" cx={-s.r * z} r={s.r * z} />}
          <line x1={-s.r * z} className="part-guide" />
          <circle className="handle-target" r={10} />
          {s.satellite ? <NodeGrip r={5} /> : <path className="control-surface" d="M-6,-4L5,0L-6,4L-3,0Z" />}
        </g>
      )
  }
}
