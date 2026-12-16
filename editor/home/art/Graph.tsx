import { useId } from 'react'
import { Gizmo, type ArtProps } from '../Gizmo'

// 2024-JUN-math_common-Q10-F01. The height control changes the leading
// coefficient of the cubic, preserving all three intercepts and the fills.
export function Graph({ frame }: ArtProps) {
  const hatch = useId()
  const v = frame?.value ?? 0
  const k = (value: number) => 7 / 27000 * (1 - .53 * value)
  const y = (x: number, value = v) => 157 - k(value) * (x - 40) * (x - 160) * (x - 220)
  const slope = (x: number) => -k(v) * (3 * x * x - 840 * x + 50400)
  function segment(a: number, b: number) {
    const d = (b - a) / 3
    return `M${a} ${y(a)}C${a + d} ${y(a) + d * slope(a)} ${b - d} ${y(b) - d * slope(b)} ${b} ${y(b)}`
  }
  const peak = 140 - 20 * Math.sqrt(7)
  return (
    <>
      <svg className="sample-art" viewBox="0 0 286 220" aria-hidden="true">
        <defs>
          <pattern id={hatch} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
            <path d="M0 0V4" stroke="#222" strokeWidth=".9" />
          </pattern>
        </defs>
        <path fill="#dcdcdc" d={segment(40, 220) + 'Z'} />
        <path fill={`url(#${hatch})`} d={segment(160, 220) + 'Z'} />
        <g fill="none" stroke="#191919">
          <path strokeWidth="1.6" d="M4 157H252M40 207V13" />
          <path fill="#191919" stroke="none" d="m258 157-11-3.6 2 3.6-2 3.6zM40 6l-3.6 11 3.6-2 3.6 2z" />
          <path strokeWidth="2.6" d={segment(31 - 6 * v, 246.7 + 16 * v)} />
        </g>
        <g fill="#141414" fontFamily="Times New Roman, serif" fontSize="18">
          <g fontStyle="italic" fontSize="21">
            <text x="23" y="18">y</text>
            <text x="247" y="178">x</text>
            <text x="163" y="42">y = f (x)</text>
            <text x="82" y={113 + v * 23}>A</text>
            <text x="186" y={214 - v * 12}>B</text>
          </g>
          <text x="18" y="176">O</text>
          <text x="149" y="176">P</text>
          <text x="221" y="176">Q</text>
        </g>
      </svg>
      {frame && (
        <Gizmo frame={frame} width={286} height={220} x={peak} y={y(peak)} kind="curve" positionAt={v => y(peak, v)}>
          <path className="rail" d={`M${peak} 16V157`} />
          <path d={`M${peak - 39} ${y(peak)}h78`} />
          <circle cx={peak - 39} cy={y(peak)} r="3.3" />
          <circle cx={peak + 39} cy={y(peak)} r="3.3" />
        </Gizmo>
      )}
    </>
  )
}
