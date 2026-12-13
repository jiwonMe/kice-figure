import type { TypeGrip } from '../canvas/gizmo-shapes'
export function VerticalGrip({ shape: s, z }: { shape: TypeGrip; z: number }) {
  const d = s.stem > 0 ? 1 : -1
  return (
    <g>
      <path d={'M' + -s.stem * z + ',0H' + 12 * d} className="part-guide" />
      {s.span != null && <path className="part-guide part-detail" d={'M0,0V' + -s.span * z + 'h' + -s.stem * z} />}
      <g transform={'translate(' + d * 14 + ' 0)'}>
        <rect className="handle-target" x={-12} y={-12} width={24} height={24} />
        <rect className="control-surface" x={-9} y={-8} width={18} height={16} rx={4} />
        {s.mode === 'size' ? (
          <path className="glyph-line" d="M-4,-3V-5H4V-3M0,-5V5M-2,5H2" />
        ) : s.mode === 'unit' ? (
          <path className="glyph-line" d="M-3,-4Q-7,0 -3,4M3,-4Q7,0 3,4M0,-3V3M-2,1L0,3L2,1" />
        ) : (
          <path
            className="glyph-line"
            d={
              s.mode === 'word'
                ? 'M-5,-5H5M-5,5H5M-2,-1L0,-3L2,-1M-2,1L0,3L2,1'
                : 'M-5,-5H0M-5,0H0M-5,5H0M4,-4V4M2,-2L4,-4L6,-2M2,2L4,4L6,2'
            }
          />
        )}
      </g>
    </g>
  )
}
