import { NodeGrip } from '../canvas/GripPrimitives'
import type { ChromosomeShape } from '../canvas/gizmo-shapes'

export function ChromosomeGrip({ shape: s, z }: { shape: ChromosomeShape; z: number }) {
  switch (s.kind) {
    case 'centromere': {
      const d = 'scale(' + z + ') translate(' + [-s.x, -s.y] + ')',
        r = Math.max(3, s.radius * z + 1.5)
      return (
        <>
          <path
            transform={d}
            d={s.d}
            className="part-hit"
            style={{ pointerEvents: 'all', strokeWidth: 7 }}
            vectorEffect="non-scaling-stroke"
          />
          <path transform={d} d={s.d} className="part-line traced-path" vectorEffect="non-scaling-stroke" />
          <circle r={Math.max(7, Math.min(12, s.radius * z + 4))} className="handle-target" />
          <g transform={'rotate(' + -s.angle + ')'} className="part-detail">
            {s.half > 0 && <line x1={-s.half * z} x2={s.half * z} className="part-guide" />}
            {(s.half ? [-s.half, s.half] : [0]).map((x) => (
              <circle key={x} cx={x * z} r={r} className="part-line" />
            ))}
            <path d="M-3,0H3M0,-3V3" className="part-line" />
          </g>
        </>
      )
    }
    case 'armTip':
      return (
        <>
          <path
            d={s.d}
            className="part-guide"
            transform={'scale(' + z + ') translate(' + [-s.x, -s.y] + ')'}
            vectorEffect="non-scaling-stroke"
          />
          <circle r={9} className="handle-target" />
          <NodeGrip r={3.7} />
          <g transform={'rotate(' + -s.angle + ')'} className="part-detail">
            <path
              d={'M0,' + -s.radius * z + 'a' + s.radius * z + ',' + s.radius * z + ' 0 0 1 0,' + 2 * s.radius * z}
              className="part-line"
            />
          </g>
        </>
      )
    case 'armBend': {
      const x = s.radius * z + 12
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <path d={'M0,0H' + x} className="part-guide" />
          <g transform={'translate(' + x + ')'}>
            <circle r={9.5} className="handle-target" />
            <circle r={5.5} className="control-surface" />
            <path d="M-1,-3Q3,0 -1,3" className="part-line" />
            <path className="part-line part-detail" d="M-9,-3L-12,0L-9,3M9,-3L12,0L9,3" />
          </g>
        </g>
      )
    }
    case 'geneBand': {
      const r = (s.span * z) / 2
      return (
        <g transform={'rotate(' + -s.angle + ')'}>
          <line y1={-r} y2={r} className="part-hit" style={{ strokeWidth: 10 }} />
          <line y1={-r} y2={r} className="part-line" />
          <circle className="handle-target" r={7} />
          <path className="control-surface" d="M-4.5,0L0,4.5L4.5,0L0,-4.5Z" />
          <path className="part-detail part-line" d="M-7,-3L-10,0L-7,3M7,-3L10,0L7,3" />
        </g>
      )
    }
    case 'cellCorner':
      return (
        <>
          <circle className="handle-target" r={11} />
          <NodeGrip r={5.6} />
          <path className="part-line" d="M-3,-2Q3,-3 2,3" />
        </>
      )
    case 'spindlePole': {
      const r = Math.max(9, s.size * z)
      return (
        <>
          <circle className="handle-target" r={r + 3} />
          <circle className="part-outline" r={r} strokeDasharray="5 3" />
          <path
            d={'M0,' + (-r - 4) + 'v8M0,' + (r - 4) + 'v8M' + (-r - 4) + ',0h8M' + (r - 4) + ',0h8'}
            className="part-line"
          />
        </>
      )
    }
  }
}
