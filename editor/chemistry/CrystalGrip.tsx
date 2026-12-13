import { NodeGrip, TrackGrip } from '../canvas/GripPrimitives'
import type { CrystalShape } from '../canvas/gizmo-shapes'

export function CrystalGrip({ shape: s, z }: { shape: CrystalShape; z: number }) {
  switch (s.kind) {
    case 'cellVector':
      return (
        <>
          <path
            className="part-detail part-line"
            d={s.wire}
            vectorEffect="non-scaling-stroke"
            transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}
          />
          <g transform={'rotate(' + s.angle + ')'}>
            <line x1={-s.length * z} x2={17} className="part-guide" />
            <g transform="translate(19)">
              <circle className="handle-target" r={12} />
              <path className="control-surface" d="M-5,-5.3L6.3,0L-5,5.3L-3.2,0Z" />
              <g transform={'rotate(' + -s.angle + ')'}>
                <text className="part-detail axis-key" y={-10} textAnchor="middle">
                  {s.axis}
                </text>
              </g>
            </g>
          </g>
        </>
      )
    case 'cellSite': {
      const circles = s.molecule === 'pair' ? [-1, 1] : s.molecule ? [-1, 0, 1] : [0]
      return (
        <g>
          <circle className="handle-target" r={Math.max(7, s.r * z)} />
          {circles.map((sign) => (
            <circle
              key={sign}
              cx={s.dx * sign * z}
              cy={s.dy * sign * z}
              r={s.r * z + 2}
              className="part-outline"
            />
          ))}
          <path d="M-5,0H5M0,-5V5" className="part-detail part-line" />
        </g>
      )
    }
    case 'cellRadius':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <path className="part-guide" d={'M' + -s.r * z + ',0H11'} />
          <g transform="translate(10)">
            <circle r={9} className="handle-target" />
            <NodeGrip r={4.4} />
            <circle className="glyph" r={1.5} />
            <path className="part-line part-detail" d="M8,-3L11,0L8,3" />
          </g>
        </g>
      )
    case 'cellMolecule':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line x1={-2 * s.length * z} x2={19} className="part-guide" />
          <g transform="translate(19)">
            <circle className="handle-target" r={11} />
            <NodeGrip r={4} />
            <path className="part-line" d="M-1,-9A9,9 0 0,1 9,1L6,-1M9,1L11,-2" />
          </g>
        </g>
      )
    case 'cellMeasure':
      return (
        <g transform={'rotate(' + s.angle + ')'}>
          <line x1={(-s.length * z) / 2} x2={(s.length * z) / 2} className="part-hit" />
          <line x1={(-s.length * z) / 2} x2={(s.length * z) / 2} className="part-line" />
          <path d={'M0,0V' + -s.value * z} className="part-guide part-detail" />
          <TrackGrip angle={90} />
        </g>
      )
    case 'cutPlane':
      return (
        <g>
          <g transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}>
            <path vectorEffect="non-scaling-stroke" className="part-hit" d={s.path} />
            <path vectorEffect="non-scaling-stroke" className="part-outline" d={s.path} />
          </g>
          <circle r={8} className="handle-target" />
          <path className="part-line part-detail" d="M-6,0H6M0,-6V6" />
        </g>
      )
    case 'cutVertex':
      return (
        <>
          <circle r={10} className="handle-target" />
          <NodeGrip r={4.5} />
          <path className="part-guide part-detail" d="M-14,0H14M0,-14V14" />
        </>
      )
  }
}
