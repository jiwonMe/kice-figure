import type { BitmapGripShape } from './bitmap-handles'
export function BitmapGrip({ shape: s, z }: { shape: BitmapGripShape; z: number }) {
  if (s.part === 'route')
    return (
      <g transform={`scale(${z}) translate(${-s.x!},${-s.y!})`}>
        <path
          d={s.d}
          className="part-outline"
          fill="none"
          pointerEvents="none"
          vectorEffect="non-scaling-stroke"
        />
        <path d={s.d} stroke="transparent" strokeWidth={9 / z} fill="none" pointerEvents="stroke" />
      </g>
    )
  if (s.part === 'caption') {
    const w = s.w! * z + 8,
      h = s.h! * z + 5
    return (
      <g>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="2" className="part-outline" />
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="2" fill="transparent" pointerEvents="all" />
      </g>
    )
  }
  return (
    <g>
      <circle r="10" className="handle-target" />
      {s.part === 'resize' ? (
        <>
          <path d="M-11 0H0V-11" stroke="white" strokeWidth={6} fill="none" />
          <path
            d="M-11 0H0V-11"
            stroke="#0d99ff"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </>
      ) : s.part === 'bend' ? (
        <path d="M0-5L5 0L0 5L-5 0Z" className="control-surface" />
      ) : s.part === 'distance' ? (
        <>
          <rect x="-9" y="-3" width={18} height={6} rx={3} className="control-surface" />
          <path d="M-3 -6L0 -9L3 -6M-3 6L0 9L3 6" className="part-line part-detail" />
        </>
      ) : (
        <>
          <circle r={s.part === 'target' ? 6 : 4} className="control-surface" />
          {s.part === 'target' && <path d="M-9 0H-3M3 0H9M0-9V-3M0 3V9" stroke="#0d99ff" strokeWidth="1.4" />}
        </>
      )}
    </g>
  )
}
