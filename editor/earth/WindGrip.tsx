import type { WindShape } from '../canvas/gizmo-shapes'
import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'

export function WindGrip({ shape: s, z }: { shape: WindShape; z: number }) {
  switch (s.kind) {
    case 'windArrow': {
      const end = s.length * (1 - s.anchor) * z,
        start = end - s.length * z,
        h = Math.max(5, Math.min(11, s.head * z))
      const rad = Math.max(9, Math.abs(end), Math.abs(start))
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <line x1={start} x2={end} className="part-hit" style={{ strokeWidth: 12 }} />
          <circle className="handle-target" cx={s.anchor > 0.5 ? start : end} r={8.5} />
          <g className="part-detail">
            <circle r={rad} className="part-guide" />
            <path d={'M' + start + ',0H' + end} className="part-line" />
            {!s.barb && (
              <path
                d={'M' + (end - h) + ',' + -h * 0.45 + 'L' + end + ',0l' + -h + ',' + h * 0.45}
                className="part-line"
              />
            )}
            {s.barb ? (
              <circle r={s.radius * z} className="part-line" />
            ) : (
              <path d="M0,-3V3M-3,0H3" className="part-line" />
            )}
            <NodeGrip x={s.anchor > 0.5 ? start : end} r={3.6} />
          </g>
        </g>
      )
    }
    case 'windSite':
      return (
        <>
          <path d={'M0,0L' + -s.dx * z + ',' + -s.dy * z} className="part-guide" />
          <circle className="handle-target" r={8} />
          <circle r={Math.max(4, s.radius * z + 2)} className="part-line" />
          <path d="M0,-3V3M-3,0H3" className="part-line" />
        </>
      )
    case 'windPitch': {
      const length = s.length * z,
        span = s.span * z,
        sign = s.vertical ? -1 : 1
      return (
        <g transform={'rotate(' + (s.vertical ? 90 : 0) + ')'}>
          <g transform={'translate(0 ' + -sign * 21 + ')'}>
            <path
              className="part-guide"
              d={'M' + -length + ',' + sign * 21 + 'v' + -sign * 21 + 'H0V' + sign * 21}
            />
            <g className="part-detail" style={{ color: 'var(--alignment)' }}>
              {Array.from({ length: s.count }, (_, i) => (
                <path className="part-guide" key={i} d={'M' + -i * s.value * z + ',0v' + sign * (span + 21)} />
              ))}
            </g>
            <TrackGrip />
          </g>
        </g>
      )
    }
    case 'windSpeed':
      return (
        <g transform={'rotate(' + -s.angle + ') translate(0,-17)'}>
          <path d="M0,17V0" className="part-guide" />
          <circle r={10} className="handle-target" />
          <circle r={6.5} className="control-surface" />
          <path className="part-line" d="M3,-3H-3V3M0,-3V2M3,-3V0" />
          <path className="part-line part-detail" d="M-9,-2L-11,0L-9,2M9,-2L11,0L9,2" />
        </g>
      )
    case 'windScale':
      return s.tip ? (
        <>
          <circle className="handle-target" r={9} />
          <path d="M-6,-5L3,0L-6,5L-4,0Z" className="orbit-head" />
        </>
      ) : (
        <>
          <path d={'M0,0H' + s.length * z} className="part-hit" />
          <path d={'M0,0H' + s.length * z + 'M0,-4V4'} className="part-line" />
        </>
      )
  }
}
