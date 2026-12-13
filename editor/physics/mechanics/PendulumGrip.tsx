import type { PendulumShape } from '../../canvas/gizmo-shapes'
import { NodeGrip, TrackGrip } from '../../canvas/GripPrimitives'

export function PendulumGrip({ shape: s, z }: { shape: PendulumShape; z: number }) {
  if (s.kind === 'pivot')
    return (
      <>
        <circle r={13} className="handle-target" />
        <path d="M-9,0H9M0,-9V9" className="part-line" />
        <NodeGrip r={5} />
        <circle r={1.5} className="glyph" />
      </>
    )
  if (s.kind === 'tether') {
    const r = s.length * z * 0.5
    return (
      <g transform={'rotate(' + s.angle + ')'}>
        <line x1={-r} x2={r} className="part-hit" style={{ strokeWidth: 12 }} />
        <line x1={-r} x2={r} className="part-line traced-path" />
        <TrackGrip />
        <path className="part-detail part-line" d="M-8,-3L-11,0L-8,3M8,-3L11,0L8,3" />
      </g>
    )
  }
  const r = Math.max(7, s.radius * z + 3),
    l = s.length * z
  return (
    <g transform={'rotate(' + -s.angle + ')'}>
      <circle r={Math.max(13, r + 3)} className="handle-target" />
      <circle r={r} className="part-outline" strokeDasharray={s.ghost ? '4 2' : undefined} />
      <g className="part-detail">
        <path d={'M0,0V' + -l} className="part-guide" />
        <circle cy={-l} r={l} className="part-guide" />
        <path d={'M' + (-r - 5) + ',-4l-4,4 4,4M' + (r + 5) + ',-4l4,4 -4,4'} className="part-line" />
        <NodeGrip r={2.75} />
      </g>
    </g>
  )
}
