import type { RailShape } from '../../canvas/gizmo-shapes'
import { TrackGrip, NodeGrip } from '../../canvas/GripPrimitives'

export function RailGrip({ shape: s, z }: { shape: RailShape; z: number }) {
  const frame = 'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'
  return (
    <>
      <g transform={frame}>
        <path className="part-hit" vectorEffect="non-scaling-stroke" d={s.d} />
        <path className="part-line traced-path" vectorEffect="non-scaling-stroke" d={s.d} />
        {s.kind === 'railSlide' && (
          <path className="part-detail part-guide" vectorEffect="non-scaling-stroke" d={s.track} />
        )}
      </g>
      <g transform={'rotate(' + s.angle + ')'}>
        {s.kind === 'railGap' ? (
          <>
            <path d={'M0,0V' + s.gap * z + 'm-5,0h10'} className="part-detail part-guide" />
            <path d="M-3,-8L0,-11L3,-8M-3,8L0,11L3,8" className="part-detail part-line" />
            <TrackGrip angle={90} />
          </>
        ) : s.kind === 'railSlide' ? (
          <>
            <circle r={12} className="handle-target" />
            <rect className="control-surface" rx={3.5} x={-3.5} width={7} y={-7} height={14} />
            <path className="part-line" d="M-7,-3L-10,0L-7,3M7,-3L10,0L7,3" />
            {s.contacts.map((v, i) => (
              <g key={i} transform={'translate(0 ' + v * z + ')'} className="part-detail">
                <path d="M-13,0H13" className="part-line" />
                <NodeGrip r={3.4} />
              </g>
            ))}
          </>
        ) : (
          <>
            <rect className="handle-target" x={(-s.length * z) / 2} width={s.length * z} y={-9} height={18} />
            <g className="part-detail">
              <NodeGrip x={(-s.length * z) / 2} />
              <NodeGrip x={(s.length * z) / 2} />
            </g>
          </>
        )}
      </g>
    </>
  )
}
