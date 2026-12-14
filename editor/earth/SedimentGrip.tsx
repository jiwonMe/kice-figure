import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'
import type { SedimentShape } from '../canvas/gizmo-shapes'

export function SedimentGrip({ shape: s, z }: { shape: SedimentShape; z: number }) {
  if (s.kind === 'bedEdge') {
    const half = (z * s.width) / 2
    const d = 'M' + -half + ',0H' + half + (s.depth ? 'l' + s.depth * z + ',' + -s.rise * z : '')
    return (
      <>
        <path className="part-line" d={d} />
        <path className="part-hit" d={d} strokeWidth={11} fill="none" />
        <TrackGrip angle={90} />
        <path className="part-line part-detail" d="M-3,-7L0,-10L3,-7M-3,7L0,10L3,7" />
      </>
    )
  }
  const transform = 'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'
  if (s.kind === 'blockFace')
    return <path d={s.d} transform={transform} vectorEffect="non-scaling-stroke" className="part-outline" />
  const reflected = s.part === 'slope' && s.value < 0 ? 'scale(-1 1)' : undefined
  return (
    <>
      {s.d && (
        <path
          d={s.d}
          transform={transform}
          vectorEffect="non-scaling-stroke"
          className="part-guide part-detail"
          fill="none"
        />
      )}
      <circle className="handle-target" r={11} />
      {s.part === 'width' ? (
        <TrackGrip />
      ) : s.part === 'projection' ? (
        <>
          <path className="control-surface" d="M-7,-3L0,-7L7,-3V3L0,7L-7,3Z" />
          <path className="part-line" d="M-7,-3L0,1L7,-3M0,1V7" />
        </>
      ) : s.part === 'grain' ? (
        <>
          <path className="control-surface" d="M-7,1Q-7,-6 -3,-6Q1,-8 5,-4Q9,2 4,5Q-6,8 -7,1Z" />
          <path className="part-line" d="M-4,1H4M-2,-1L-4,1L-2,3M2,-1L4,1L2,3" />
        </>
      ) : s.part === 'slope' ? (
        <g transform={reflected}>
          <path className="control-surface" d="M-6,-6Q-6,1 7,5L-6,5Z" />
          <path className="part-line part-detail" d="M-10,0H-15M-12,-3L-15,0L-12,3M10,0H15M12,-3L15,0L12,3" />
        </g>
      ) : s.part === 'curve' ? (
        <>
          <NodeGrip r={4.5} />
          <path className="part-line part-detail" d="M-9,-4Q-6,5 8,7" />
        </>
      ) : s.part === 'height' || s.part === 'crack' ? (
        <>
          <path
            className="control-surface"
            d={s.part === 'crack' ? 'M-5,-5H5L0,7Z' : 'M-7,-4Q0,14 7,-4L4,-5Q0,6 -4,-5Z'}
          />
          <path className="part-line part-detail" d="M-3,9L0,12L3,9" />
        </>
      ) : s.part === 'row' ? (
        <TrackGrip angle={90} />
      ) : s.part === 'pitch' ? (
        <>
          <rect x={-8} width={16} y={-4.5} height={9} rx={3} className="control-surface" />
          <path d="M-5,0H5M-3,-2L-5,0L-3,2M3,-2L5,0L3,2" className="part-line" />
        </>
      ) : (
        <>
          <NodeGrip r={s.part === 'start' ? 3.1 : 4.2} />
          <path className="part-line part-detail" d="M-6,0H-11M6,0H11" />
        </>
      )}
    </>
  )
}
