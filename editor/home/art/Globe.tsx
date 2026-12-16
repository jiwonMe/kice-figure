import earth from './earth.svg?inline'
import { Gizmo, type ArtProps } from '../Gizmo'

// Projected coordinates on the visible hemisphere of world-globe.figure.json.
// Interpolating in the plane through the two pins and the centre of the sphere
// keeps both the drag trajectory and the changing route on great circles.
function pin(x: number, y: number) {
  const dx = x - 250, dy = y - 250
  return [dx, dy, Math.sqrt(240 ** 2 - dx ** 2 - dy ** 2)]
}
const seoul = pin(259.9, 161.7)
const delhi = pin(96.4, 179.3)
const sydney = pin(341.1, 427.4)

function between(a: number[], b: number[], t: number) {
  const p = a.map((n, i) => n + (b[i] - n) * t)
  const scale = 240 / Math.hypot(...p)
  return p.map(n => n * scale)
}
function route(a: number[], b: number[]) {
  return 'M' + Array.from({ length: 25 }, (_, i) => {
    const [x, y] = between(a, b, i / 24)
    return [250 + x, 250 + y]
  }).join('L')
}

const rail = route(seoul, delhi)
export function Globe({ frame }: ArtProps) {
  const from = between(seoul, delhi, frame?.value ?? 0)
  const x = 250 + from[0], y = 250 + from[1]
  const line = route(from, sydney)
  return (
    <>
      <svg className="sample-art" viewBox="0 0 500 500" aria-hidden="true">
        <image href={earth} width="500" height="500" />
        <path fill="none" stroke="#111" strokeWidth="3.6" strokeDasharray="8 6" d={line} />
        <g fill="#111" stroke="white" strokeWidth="2">
          <circle cx={x} cy={y} r="7.6" />
          <circle cx="341.1" cy="427.4" r="7.6" />
        </g>
        <g fontFamily="Times New Roman, serif" fontSize="41" fill="#111" stroke="#fff" strokeWidth="7" paintOrder="stroke" textAnchor="middle">
          <text x={x - 28} y={y - 10}>A</text>
          <text x="377.1" y="432.4">B</text>
        </g>
      </svg>
      {frame && (
        <Gizmo frame={frame} width={500} height={500} x={x} y={y} kind="pin" positionAt={v => 250 + between(seoul, delhi, v)[0]}>
          <path className="rail" d={rail} />
          <path d={line} />
          <circle cx="341.1" cy="427.4" r="8" />
        </Gizmo>
      )}
    </>
  )
}
