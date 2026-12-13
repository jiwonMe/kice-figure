import type { GizmoShape } from '../canvas/gizmo-shapes'

type StrokeControl = Extract<GizmoShape, { kind: 'strokeControl' }>
/** Constant-size controls follow the stroke's own tangent and normal. */
export function StrokeGrip({ shape: s, z }: { shape: StrokeControl; z: number }) {
  const angle = s.angle,
    span = s.span * z,
    value = s.value * z
  const upright = Math.cos((angle * Math.PI) / 180) < 0 ? 180 : 0
  switch (s.mode) {
    case 'bend': {
      const lift = (s.lift ?? 0) * z
      return (
        <g transform={'rotate(' + angle + ')'}>
          <path d={`M${-span / 2},${-value}H${span / 2}M0,${-value}V0`} className="part-guide part-detail" />
          {lift !== 0 && <line y2={lift} className="part-guide" />}
          <g transform={'translate(0 ' + lift + ')'}>
            <circle r={10} className="handle-target" />
            <circle r={6} className="control-surface" />
            <path className="glyph-line" d={s.value > 0 ? 'M-3,-1Q0,4 3,-1' : 'M-3,1Q0,-4 3,1'} />
            <path d="M-2,-10L0,-12L2,-10M-2,10L0,12L2,10" className="part-line part-detail" />
          </g>
        </g>
      )
    }
    case 'radius':
      return (
        <g transform={'rotate(' + angle + ')'}>
          <path
            className="part-guide part-detail"
            d={`M${-span / 2},0H${span / 2}M0,0V${2 * value}M${-span / 2},${2 * value}H${span / 2}`}
          />
          <g transform="translate(0 -8)">
            <circle className="handle-target" r={10} />
            <rect className="control-surface" x={-9} y={-5} rx={5} width={18} height={10} />
            <path className="glyph-line" d="M-5,0H5M-2,-1.5L0,-3L2,-1.5M-2,1.5L0,3L2,1.5" />
          </g>
        </g>
      )
    case 'coils':
      return (
        <g transform={'rotate(' + angle + ')'}>
          <line y2={8} className="part-guide" />
          <g transform={'translate(0 14) rotate(' + upright + ')'}>
            <rect x={-18} y={-10} width={36} height={20} className="handle-target" />
            <rect x={-16} y={-7} width={32} height={14} rx={7} className="control-surface" />
            <path d="M-10,-2L-12,0L-10,2M10,-2L12,0L10,2" className="glyph-line" />
            <text y={3.6} fontSize={10} textAnchor="middle" className="glyph">
              {s.value}
            </text>
          </g>
        </g>
      )
    case 'lead':
      return (
        <g transform={'rotate(' + angle + ')'}>
          <path className="part-guide" d={`M0,0V${span + 8}`} />
          <g transform={'translate(0 ' + (span + 9) + ')'}>
            <circle className="handle-target" r={10} />
            <path className="control-surface" d="M-5,0L0,-5L5,0L0,5Z" />
            <path d="M-8,-2L-10,0L-8,2M8,-2L10,0L8,2" className="part-line part-detail" />
          </g>
        </g>
      )
    case 'head':
      return (
        <g transform={'rotate(' + angle + ')'}>
          <path className="part-guide" d={`M0,0V${-Math.max(12, value * 0.4 + 6)}`} />
          <g transform={'translate(0 ' + -Math.max(15, value * 0.4 + 9) + ')'}>
            <circle className="handle-target" r={9} />
            <path className="control-surface" d="M-4,-5L5,0L-4,5L-2,0Z" />
          </g>
        </g>
      )
  }
}
