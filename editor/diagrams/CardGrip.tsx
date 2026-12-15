import type { CardGripShape } from './card-handles'

export function ConnectionGrip({ angle = 0, studio = false }: { angle?: number; studio?: boolean }) {
  return (
    <g transform={`rotate(${angle})`}>
      <circle className={studio ? undefined : 'handle-target'} r={9.5} fill="transparent" pointerEvents="all" />
      <g pointerEvents="none">
        <path
          d="M-5 -7Q-9 0 -5 7 M3 0H9"
          stroke={studio ? '#0d99ff' : 'currentColor'}
          strokeWidth={1.5}
          fill="none"
        />
        <circle
          className={studio ? undefined : 'control-surface'}
          r={3.85}
          fill="white"
          stroke="#0d99ff"
          strokeWidth={1.5}
        />
      </g>
    </g>
  )
}
export function HeadingGrip({ height, studio = false }: { height: number; studio?: boolean }) {
  return (
    <>
      <rect
        width="30"
        height="17"
        x="-15"
        y="-8.5"
        pointerEvents="all"
        className={studio ? undefined : 'handle-target'}
        style={{ stroke: 'none', fill: 'transparent' }}
      />
      <g pointerEvents="none">
        <path d={'M-13 0h26v-' + height + 'h-26Z'} fill="#ff319730" stroke="none" />
        <path d={'M-13 -' + height + 'h26'} stroke="#fc3994" strokeWidth="1" strokeDasharray="3 2" />
        <rect
          x="-8"
          y="-2.5"
          width="16"
          height="5"
          rx="2.5"
          style={{ fill: '#ff3389', stroke: 'white', strokeWidth: 1 }}
        />
      </g>
    </>
  )
}
export function CardGrip({ shape: s, z }: { shape: CardGripShape; z: number }) {
  const r = Math.max(5, z * s.radius + 2)
  if (s.part === 'heading') return <HeadingGrip height={s.radius * z} />
  if (s.part === 'dock') return <ConnectionGrip angle={s.angle} />
  if (s.part === 'bend')
    return (
      <g transform={'rotate(' + s.angle + ')'}>
        <circle className="handle-target" r={11} />
        <circle className="control-surface" r={7.5} />
        <path d="M-5 3Q0-6 5 3" fill="none" className="part-line" />
        <circle cx={0} cy={-1.6} r={1.7} fill="currentColor" />
      </g>
    )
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
