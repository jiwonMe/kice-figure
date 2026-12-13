import type { ColumnShape } from '../canvas/gizmo-shapes'
import { TrackGrip } from '../canvas/GripPrimitives'
export function ColumnGrip({ shape: s, z }: { shape: ColumnShape; z: number }) {
  if (s.kind === 'columnLegend' || s.kind === 'columnBody') {
    const w = s.width * z,
      h = s.height * z
    return (
      <>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} className="part-outline" />
        <g
          transform={
            s.kind === 'columnLegend'
              ? 'translate(0 ' + (-h / 2 - 9) + ')'
              : s.horizontal
                ? 'rotate(90)'
                : undefined
          }
        >
          {s.kind === 'columnLegend' ? (
            <>
              <rect className="handle-target" x={-21} width={42} y={-10} height={20} />
              <rect className="control-surface" x={-14} width={28} y={-4} height={8} rx={4} />
              {[-4, 0, 4].map((x) => (
                <circle key={x} r={1} className="glyph" cx={x} />
              ))}
            </>
          ) : (
            <path className="part-line part-detail" d="M0,-8V8M-3,-5L0,-8L3,-5M-3,5L0,8L3,5" />
          )}
        </g>
      </>
    )
  }
  if (s.kind === 'columnBreak')
    return (
      <>
        <g transform={'scale(' + z + ') translate(' + -s.x + ' ' + -s.y + ')'}>
          <path className="part-hit" vectorEffect="non-scaling-stroke" d={s.d} />
          <path className="part-line traced-path" vectorEffect="non-scaling-stroke" d={s.d} />
        </g>
        <g transform={s.horizontal ? 'rotate(90)' : undefined}>
          <rect className="handle-target" x={-15} y={-11} width={30} height={22} />
          <rect className="control-surface" x={-12} y={-6} width={24} height={12} rx={6} />
          <path className="glyph-line" d="M-7,-1Q-3,-5 0,-1T7,-1M-7,2Q-3,-2 0,2T7,2" />
          <path className="part-line part-detail" d="M-3,-10L0,-13L3,-10M-3,10L0,13L3,10" />
        </g>
      </>
    )
  const r = (s.span * z) / 2
  return (
    <g transform={s.horizontal ? 'rotate(90)' : undefined}>
      {s.kind === 'columnGroup' ? (
        <>
          <path d={'M' + -r + ',0v4H' + r + 'v-4M0,4v5'} className="part-guide part-detail" />
          <g transform="translate(0 11)">
            <rect className="handle-target" x={-13} y={-9} width={26} height={18} />
            <rect className="control-surface" x={-10} y={-5} width={20} height={10} rx={5} />
            <path className="glyph-line" d="M-6,0H6M-3,-2.5L-6,0L-3,2.5M3,-2.5L6,0L3,2.5" />
          </g>
        </>
      ) : (
        <>
          <line className="part-line" y1={-r} y2={r} />
          <TrackGrip />
          <path className="part-line part-detail" d="M-10,-3L-13,0L-10,3M10,-3L13,0L10,3" />
        </>
      )}
    </g>
  )
}
