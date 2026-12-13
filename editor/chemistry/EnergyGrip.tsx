import { orbitArc, orbitPoint } from '../../src/earth/orbit-geometry'
import type { EnergyShape } from '../canvas/gizmo-shapes'

import { TrackGrip, NodeGrip } from '../canvas/GripPrimitives'
function LadderTab({ x = 0 }: { x?: number }) {
  return <TrackGrip x={x} angle={90} className="energy-tab" />
}
export function EnergyGrip({ shape, z }: { shape: EnergyShape; z: number }) {
  switch (shape.kind) {
    case 'level': {
      const r = (shape.length * z) / 2,
        x = r + shape.extra * z + 15
      return (
        <>
          <line className="part-hit" x1={-r} x2={r} />
          <line className={shape.hidden ? 'part-guide' : 'part-line orbit-stroke'} x1={-r} x2={r} />
          <line className="part-guide part-detail" x1={r} x2={x} />
          <LadderTab x={x} />
        </>
      )
    }
    case 'radialLevel': {
      const o = { id: '', rx: shape.radius * z },
        a = orbitPoint(o, shape.start),
        anchor = orbitPoint(o, shape.angle)
      const d =
        'M' +
        a.x +
        ',' +
        a.y +
        orbitArc(o, shape.start, shape.sweep / 2) +
        orbitArc(o, shape.angle, shape.sweep / 2)
      return (
        <>
          <g transform={'translate(' + -anchor.x + ' ' + -anchor.y + ')'}>
            <path d={d} className="part-hit orbit-hit" />
            <path d={d} className="part-line orbit-stroke" />
            <path className="part-guide part-detail" d={'M0,0L' + anchor.x + ',' + anchor.y} />
          </g>
          <g className="part-detail" transform={'rotate(' + (90 - shape.angle) + ')'}>
            <LadderTab />
          </g>
        </>
      )
    }
    case 'band':
      return (
        <>
          <rect
            x={(-shape.width * z) / 2}
            y={(-shape.height * z) / 2}
            width={shape.width * z}
            height={shape.height * z}
            className="part-outline"
            rx={2}
          />
          <g className="part-detail" transform="rotate(90)">
            <LadderTab />
          </g>
        </>
      )
    case 'bandEdge':
      return (
        <g transform={'rotate(' + shape.angle + ')'}>
          <path className="part-line" d={'M0,' + (-shape.length * z) / 2 + 'v' + shape.length * z} />
          <g transform="rotate(90)">
            <LadderTab />
          </g>
        </g>
      )
    case 'transition': {
      const r = (shape.length * z) / 2
      return (
        <g transform={'rotate(' + shape.angle + ')'}>
          <line x1={-r} x2={r} className="part-hit" />
          <path
            className="part-line"
            d={
              'M' +
              -r +
              ',0H' +
              r +
              'l-7,3.5m7,-3.5l-7,-3.5' +
              (shape.double ? 'M' + -r + ',0l7,3.5m-7,-3.5l7,-3.5' : '')
            }
          />
          <g className="part-detail" transform="translate(0 -12)">
            <path d={shape.radial ? 'M-4,-6Q2,-1 -4,6' : 'M0,-5V5'} className="part-line" />
            <path d="M-4,-1L0,-5L4,-1" className="part-line" />
          </g>
        </g>
      )
    }
    case 'transitionEnd':
      return (
        <g transform={'rotate(' + shape.angle + ')'}>
          <circle className="handle-target" r={10} />
          {shape.tip ? <path d="M2,0L-10,-6L-7,0L-10,6Z" className="orbit-head" /> : <NodeGrip />}
          <path className="part-detail part-guide" d="M0,-24V24" />
        </g>
      )
    case 'photon':
      return (
        <g transform={'rotate(' + shape.angle + ')'}>
          <circle className="handle-target" r={12} />
          <NodeGrip r={5.5} />
          <path d={shape.incoming ? 'M2,-3L-2,0L2,3' : 'M-2,-3L2,0L-2,3'} className="part-line" />
          <circle cx={-shape.length * z} r={shape.length * z} className="part-detail part-guide" />
        </g>
      )
    case 'energyBreak':
      return (
        <>
          <line className="part-hit" x1={(-shape.length * z) / 2} x2={(shape.length * z) / 2} />
          <path d="M-9,0Q-4,-6 0,0T9,0M-9,5Q-4,-1 0,5T9,5" className="part-line" />
        </>
      )
  }
}
