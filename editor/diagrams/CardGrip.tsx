import type { CardGripShape } from './card-handles'

export function CardGrip({ shape: s, z }: { shape: CardGripShape; z: number }) {
  const r = Math.max(5, z * s.radius + 2)
  if (s.part === 'corner')
    return (
      <>
        <circle r={10} className="handle-target" />
        <path d="M-7 -6H-1Q6 -6 6 1V7" className="part-line part-detail" />
        <circle r={3.25} className="control-surface" />
      </>
    )
  return (
    <>
      <circle r={Math.max(r + 3, 11)} className="handle-target" />
      <circle r={r} className="part-line" />
      {s.part === 'pointer' ? (
        <path className="part-line" d={`M-${r + 5} 0h5M${r} 0h5M0 -${r + 5}v5M0 ${r}v5`} />
      ) : (
        <g pointerEvents="none" transform={`translate(${-r - 6},0)`} className="part-detail">
          <rect className="control-surface" x="-5" y="-8" width="10" height="16" rx="3" />
          {[-4, 0, 4].flatMap((y) =>
            [-1.75, 1.75].map((x) => <circle key={x + ',' + y} r="1" fill="currentColor" cx={x} cy={y} />),
          )}
        </g>
      )}
    </>
  )
}
