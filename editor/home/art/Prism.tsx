import { Gizmo, type ArtProps } from '../Gizmo'

// 2027-CSAT-math_geo-Q27-F01. Project the two hexagons from one set of
// angles. M stays halfway along EF while GIM turns with the solid.
export function Prism({ frame }: ArtProps) {
  const v = frame?.value ?? 0
  // Keep the same three faces visible throughout the gesture.
  function vertex(i: number, value: number) {
    const a = (226 - 60 * i + value * 21) * Math.PI / 180
    return [422.5 + 359 * Math.cos(a), 216 + 146 * Math.sin(a)]
  }
  const top = Array.from({ length: 6 }, (_, i) => vertex(i, v))
  const bottom = top.map(([x, y]) => [x, y + 405])
  const [a, b, c, d, e, f] = top
  const [g, h, i, j, k, l] = bottom
  const m = [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2]
  const corner = (point: number[]) => point.map((n, axis) => (n - l[axis]) * .1)
  const [gx, gy] = corner(g), [kx, ky] = corner(k)
  const offsets = [
    [-12, -17], [-35, 15], [-10 + 22 * v, -25], [-26 + 15 * v, -22], [35, 16], [-6, -18],
    [-32, -8], [-32, 26], [0, 54], [5, 51], [34, 19], [1, 54], [33, -13],
  ]
  return (
    <>
      <svg className="sample-art" viewBox="0 0 848 842" aria-hidden="true">
        <g fill="none" stroke="#181818" strokeLinejoin="round" strokeWidth="7">
          <path fill="#fff" d={`M${[a, f, e, k, j, i, h, b].join('L')}Z`} />
          <path fill="#cfcfcf" d={`M${m}L${g}L${i}Z`} />
          <path d={`M${b}L${c}L${d}L${e}M${c}L${i}M${d}L${j}`} />
          <path strokeWidth="4.8" strokeDasharray="16 11" d={`M${a}L${g}L${l}L${f}M${h}L${g}M${l}L${k}`} />
          <path strokeWidth="4" d={`M${l}m${gx} ${gy}v-38l${-gx} ${-gy}l${kx} ${ky}v38`} />
        </g>
        <g fill="#141414" fontFamily="Times New Roman, serif" fontSize="59" textAnchor="middle"
          paintOrder="stroke" stroke="#fff" strokeWidth="5">
          {[...top, ...bottom, m].map(([x, y], index) => (
            <text key={index} x={x + offsets[index][0]} y={y + offsets[index][1]}>{'ABCDEFGHIJKLM'[index]}</text>
          ))}
        </g>
      </svg>
      {frame && (
        <Gizmo frame={frame} width={848} height={842} x={c[0]} y={c[1]} kind="rotate" positionAt={v => vertex(2, v)[0]}>
          <ellipse cx="422.5" cy="216" rx="359" ry="146" className="rail" />
          <path d={`M${b}L${c}L${d}M${c}L${i}`} />
          {[b, d, i].map(([x, y], index) => <circle key={index} cx={x} cy={y} r="12" />)}
        </Gizmo>
      )}
    </>
  )
}
