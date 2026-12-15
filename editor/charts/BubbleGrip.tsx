import type { BubbleShape } from './bubble-handles'

export function BubbleGrip({ shape: s, z }: { shape: BubbleShape; z: number }) {
  const r = s.radius * z
  if (s.kind === 'bubbleCenter')
    return (
      <>
        <circle className="handle-target" r={Math.max(8, r - 1)} />
        <path className="part-guide part-detail" d={'M' + s.left * z + ',0H0V' + s.bottom * z} />
        <circle className="part-line" r={Math.max(1, r)} fill="none" />
        <circle className="control-surface" r={4.25} />
        <path className="glyph-line" d="M-2.4 0H2.4M0 -2.4V2.4" />
      </>
    )
  if (s.fixed) {
    const offset = Math.max(0, 22 - r)
    return (
      <>
        <path className="part-guide" d={`M0 0H${offset}`} pointerEvents="none" />
        <g transform={`translate(${offset} 0)`}>
          <circle className="handle-target" r={9} />
          <path className="control-surface" d="M0 -5L5 0L0 5L-5 0Z" />
          <path className="part-line part-detail" d="M-8 -3L-11 0L-8 3M8 -3L11 0L8 3" />
          <path className="glyph-line" d="M-2.5 0H2.5" />
        </g>
      </>
    )
  }
  return (
    <>
      <circle className="handle-target" r={9} />
      <g className="part-detail">
        <path className="part-guide" d={'M' + -2 * r + ' 0H0'} />
        <circle className="part-line" cx={-r} r={r} />
        <path className="part-line" d="M-9 -3L-12 0L-9 3M9 -3L12 0L9 3" />
      </g>
      {s.scale ? (
        <path className="control-surface" d="M0 -6L6 0L0 6L-6 0Z" />
      ) : (
        <rect className="control-surface" x={-3.3} y={-5.6} width={6.6} height={11.2} rx={3.3} />
      )}
      <path className="glyph-line" d={s.scale ? 'M-2.5 0H2.5M0 -2.5V2.5' : 'M0 -2.4V2.4'} />
    </>
  )
}
