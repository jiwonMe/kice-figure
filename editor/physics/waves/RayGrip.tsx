import { NodeGrip, TrackGrip } from '../../canvas/GripPrimitives'
import type { RayShape } from '../../canvas/gizmo-shapes'

export function RayGrip({ shape: s, z }: { shape: RayShape; z: number }) {
  switch (s.kind) {
    case 'opticalPath':
    case 'angleArc': {
      const area = s.kind === 'opticalPath' && s.style === 'medium'
      const dashed = s.kind === 'opticalPath' && (s.style === 'normal' || s.style === 'guide')
      const transform = 'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'
      return (
        <>
          <g transform={transform}>
            {!area && <path vectorEffect="non-scaling-stroke" className="part-hit" d={s.d} />}
            <path
              vectorEffect="non-scaling-stroke"
              className={area ? 'part-outline' : 'part-line traced-path'}
              strokeDasharray={dashed ? '3 3' : undefined}
              d={s.d}
            />
          </g>
          {s.kind === 'angleArc' && (
            <g transform={'rotate(' + s.angle + ')'}>
              <circle r={9} className="handle-target" />
              <path d="M-1,-5Q1,0 -1,5" strokeWidth={2.5} stroke="currentColor" fill="none" />
              <g className="part-detail">
                <NodeGrip r={3.5} />
              </g>
            </g>
          )}
        </>
      )
    }
    case 'opticalPoint': {
      const r = Math.min(10, Math.max(s.surface ? 4.7 : 3.85, (s.dot ?? 0) * z + 1.8))
      return (
        <g transform={'rotate(' + (s.angle ?? 0) + ')'}>
          <circle r={Math.max(r + 4, 10)} className="handle-target" />
          {s.surface ? (
            <>
              <path
                d={'M0,' + (-r - 1) + 'L' + (r + 1) + ',0 0,' + (r + 1) + ' ' + (-r - 1) + ',0Z'}
                className="control-surface"
              />
              <g className="part-detail">
                <path d="M-18,0H-9M9,0H18M-14,-3L-18,0L-14,3M14,-3L18,0L14,3" className="part-line" />
                <line y1={-18} y2={18} className="part-guide" />
              </g>
            </>
          ) : (
            <NodeGrip r={r} />
          )}
        </g>
      )
    }
    case 'rayHead':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <circle r={10} className="handle-target" />
          <path d="M-7,-4.6L6,0L-7,4.6L-4,0Z" className="orbit-head" />
          <path className="part-detail part-line" d="M-14,-3L-17,0L-14,3M11,-3L14,0L11,3" />
        </g>
      )
    case 'normalEnd':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line x1={-s.length * z} className="part-guide" />
          <TrackGrip />
        </g>
      )
    case 'emitter':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <rect
            x={0}
            y={(-s.width * z) / 2 - 2}
            width={s.length * z}
            height={s.width * z + 4}
            className="part-outline"
          />
          <TrackGrip />
        </g>
      )
  }
}
