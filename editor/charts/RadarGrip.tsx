import type { RadarShape } from './radar-handles'

export function RadarGrip({ shape: s, z }: { shape: RadarShape; z: number }) {
  if (s.part === 'rotate')
    return (
      <>
        <circle r={11} className="handle-target" />
        <ellipse cx={-s.x * z} cy={-s.y * z} rx={s.rx * z} ry={s.ry * z} className="part-guide part-detail" />
        <g transform={'rotate(' + s.a + ')'}>
          <circle r={7.2} className="control-surface" />
          <path
            fill="none"
            strokeWidth={1.35}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="glyph-line"
            d="M3 2A3.8 3.8 0 1 1 3 -2M3 -5V-1.5H-.5"
          />
        </g>
      </>
    )
  if (s.part === 'edge')
    return (
      <>
        <circle r={9} className="handle-target" />
        <path className="part-line" d={'M0 0L' + [s.u * z, s.v * z]} />
        <path className="control-surface" d="M0 -5L5 0L0 5L-5 0Z" />
      </>
    )
  const size = s.part === 'radius' ? 6.5 : s.dense ? 3 : 4.25
  return (
    <g transform={'rotate(' + s.a + ')'}>
      <circle r={s.dense ? 6.4 : 9} className="handle-target" />
      <g className="part-detail">
        <path className="part-guide" d={'M' + -s.back * z + ' 0H' + s.rest * z} />
        <path className="part-line" d="M-9 -3L-12 0L-9 3M9 -3L12 0L9 3" />
      </g>
      {s.part === 'radius' ? (
        <>
          <path className="part-line" d={'M0 0V' + -s.offset * z} />
          <rect
            x={-size * 0.57}
            y={-size}
            width={size * 1.14}
            height={size * 2}
            rx={size * 0.57}
            className="control-surface"
          />
          <path className="glyph-line" d="M0 -2.5V2.5" />
        </>
      ) : (
        <circle r={size} className="control-surface" />
      )}
    </g>
  )
}
