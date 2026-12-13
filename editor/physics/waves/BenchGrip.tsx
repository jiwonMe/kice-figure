import type { BenchShape } from '../../canvas/gizmo-shapes'
import { NodeGrip } from '../../canvas/GripPrimitives'

export function BenchGrip({ shape: s, z }: { shape: BenchShape; z: number }) {
  switch (s.kind) {
    case 'benchPart': {
      const w = Math.max(14, s.width * z),
        h = Math.max(14, s.height * z)
      const y = (s.rail ?? -s.offset) * z
      return (
        <>
          {s.d ? (
            <path
              d={s.d}
              transform={'scale(' + z + ')'}
              vectorEffect="non-scaling-stroke"
              className="part-outline"
            />
          ) : (
            <circle r={Math.max(w / 2, 5)} className="part-outline" />
          )}
          <rect className="handle-target" x={-w / 2} y={-h / 2} width={w} height={h} rx={w / 2} />
          <g transform={'translate(0 ' + y + ')'}>
            <circle r={9} className="handle-target" />
            <NodeGrip r={4} />
            <path className="part-line part-detail" d="M-7,0H-24L-20,-3M-24,0L-20,3M7,0H24L20,3M24,0L20,-3" />
          </g>
          <line y2={y} className="part-detail part-guide" />
        </>
      )
    }
    case 'heightTip':
      return (
        <g transform={s.height < 0 ? 'rotate(180)' : undefined}>
          <circle r={11} className="handle-target" />
          <path className="orbit-head" d="M-5,5L0,-2L5,5H2V8H-2V5Z" />
          <path className="part-line part-detail" d="M-3,-8L0,-11L3,-8M-3,12L0,15L3,12" />
        </g>
      )
    case 'focalPoint':
      return (
        <>
          <circle r={11} className="handle-target" />
          <path className="control-surface" d="M0,-5.4L5.4,0L0,5.4L-5.4,0Z" />
          <g className="part-detail">
            <path className="part-guide" d={'M0,-8V-18h' + (s.right ? -1 : 1) * s.distance * z + 'v10'} />
            <path className="part-line" d="M-9,-3L-12,0L-9,3M9,-3L12,0L9,3" />
          </g>
        </>
      )
  }
}
