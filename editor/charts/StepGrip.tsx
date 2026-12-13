import type { StepShape } from '../canvas/gizmo-shapes'
import { TrackGrip, NodeGrip } from '../canvas/GripPrimitives'

export function StepGrip({ shape: s, z }: { shape: StepShape; z: number }) {
  if (s.kind === 'stepPlateau') {
    const w = s.width * z * 0.5,
      h = s.rise * z * 0.5,
      a = (Math.atan2(h, w) * 180) / Math.PI
    const d = 'M' + -w + ',' + -h + 'L' + w + ',' + h
    return (
      <>
        <path className="part-hit" d={d} />
        <path className="part-line" d={d} />
        <path
          className="part-guide part-detail"
          d={'M' + -w + ',' + -h + 'V' + s.axis * z + 'M' + w + ',' + h + 'V' + s.axis * z}
        />
        <g transform={'rotate(' + a + ')'}>
          <rect
            className="handle-target"
            x={-Math.min(12, Math.abs(w))}
            width={Math.min(24, Math.abs(w) * 2)}
            y={-9}
            height={18}
            rx={4}
          />
          <rect className="control-surface" x={-7} y={-2.75} rx={2.75} width={14} height={5.5} />
        </g>
        <path className="part-line part-detail" d="M-3,-8L0,-11L3,-8M-3,8L0,11L3,8" />
      </>
    )
  }
  if (s.kind === 'stepRamp')
    return (
      <g>
        <path className="part-guide" d={'M0,0H' + s.dx * z + 'V' + s.dy * z} />
        <line x2={s.dx * z} y2={s.dy * z} className="part-line" />
        <g transform="translate(0,-16)">
          <circle className="handle-target" r={10} />
          <NodeGrip />
          <line className="part-guide" y2={16} />
        </g>
      </g>
    )
  const low = s.low * z,
    high = s.high * z
  const outside = s.at === 'start' ? -5 : s.at === 'end' ? 5 : 0
  return (
    <>
      <path d={'M0,' + high + 'V' + low} className="part-line" pointerEvents="none" />
      <path d={'M0,0V' + s.axis * z} className="part-guide part-detail" />
      <path className="part-hit" d={'M0,' + high + 'V' + low} style={{ strokeWidth: 11 }} />
      <g transform={'translate(' + outside + ' 0)'}>
        {s.at === 'middle' ? (
          <>
            <circle className="handle-target" r={10} />
            <path d="M0,-5L5,0L0,5L-5,0Z" className="control-surface" />
            <path className="part-line part-detail" d="M-9,-3L-12,0L-9,3M9,-3L12,0L9,3" />
          </>
        ) : (
          <TrackGrip />
        )}
      </g>
    </>
  )
}
