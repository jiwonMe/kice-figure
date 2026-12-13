import type { RatioGrip } from '../canvas/gizmo-shapes'
import { TrackGrip } from '../canvas/GripPrimitives'
export function FractionGrip({ shape: s, z }: { shape: RatioGrip; z: number }) {
  const w = s.span * z
  if (s.mode === 'space') {
    const a = s.sign * 10
    return (
      <>
        <path className="part-guide part-detail" d={'M' + -w / 2 + ' 0H' + w / 2 + 'M0 0V' + -s.offset * z} />
        <g transform={'translate(0 ' + a + ')'}>
          <TrackGrip angle={90} />
          <path className="part-line part-detail" d={'M-3 ' + a + 'l3 ' + s.sign * 3 + ' 3 ' + -s.sign * 3} />
        </g>
      </>
    )
  }
  if (s.mode === 'ink')
    return (
      <g transform="translate(-11 0)">
        <rect className="handle-target" x={-11} y={-10} width={22} height={20} rx={4} />
        <rect className="control-surface" x={-8} y={-7} width={16} height={14} rx={4} />
        <path className="glyph-line" d="M-4,-3H4M-4,0H4M-4,3H4M-4,4H4" />
      </g>
    )
  return (
    <>
      <line x1={-w} className="part-line traced-path" />
      <TrackGrip />
      <path className="part-line part-detail" d="M8,-3L11,0L8,3" />
    </>
  )
}
