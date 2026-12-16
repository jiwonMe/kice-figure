import { useId } from 'react'
import { Gizmo, type ArtProps } from '../Gizmo'

// 2026-CSAT-chem2-Q01-F02. The meniscus narrows along the sloping
// sides of the flask as the level in the burette drops.
export function Titration({ frame }: ArtProps) {
  const metal = useId(), glass = useId()
  const v = frame?.value ?? 0
  const level = 20 + v * 37
  const heightAt = (value: number) => 183 - value * 29
  const surface = heightAt(v)
  const radius = 27 - v * 13.5
  return (
    <>
      <svg className="sample-art" viewBox="0 0 231 247" aria-hidden="true">
        <defs>
          <linearGradient id={metal}>
            <stop stopColor="#adadad" /><stop offset=".52" stopColor="white" /><stop offset="1" stopColor="#999" />
          </linearGradient>
          <linearGradient id={glass}>
            <stop stopColor="#d4d4d4" /><stop offset=".13" stopColor="#fff" /><stop offset=".75" stopColor="#fff" /><stop offset="1" stopColor="#d1d1d1" />
          </linearGradient>
        </defs>
        <g stroke="#161616" strokeWidth="1.65" strokeLinejoin="round">
          <path fill="#e6e6e6" d="M9 225 29 191H157L177 225V237H9Z" />
          <path fill="#bdbdbd" d="M9 225H177V237H9Z" />
          <path fill={`url(#${metal})`} d="M36 214V204H46V214Q41 218 36 214Z" />
          <ellipse cx="41" cy="204" rx="5" ry="2" fill="#aaa" />
          <path fill={`url(#${metal})`} d="M38 204V6H44V204Q41 206 38 204Z" />
          <path fill="#ccc" d="M30 45H111L105 53H30Z" />
          <circle cx="41" cy="49" r="5" fill="#fff" /><path d="m38 52 6-6" />
          <path fill={`url(#${glass})`} d="M100 6V68Q101 74 108 80V97L110 111H113L115 97V80Q122 74 123 68V6" />
          <path fill="#e6e6e6" stroke="none" d={`M102 ${level}V67Q103 74 111.5 80Q120 74 121 67V${level}Z`} />
          <path strokeWidth="1.25" d={`M101 ${level}H122M123 11H115M123 16H119M123 21H119M123 26H119M123 31H115M123 36H119M123 41H119M123 46H119M123 51H115M123 56H119M123 61H119M123 66H119`} />
          <path fill="white" d="M97 85H133V91H97ZM96 83H100V93H96ZM131 83Q134 88 138 83V93Q134 88 131 93Z" />
          <path fill={`url(#${glass})`} d="M99 130V148L72 204C68 216 154 216 150 204L124 148V130Z" />
          <path fill="#bcbcbc" strokeWidth="1.25" d={`M${111 - radius} ${surface}L75 204C74 212 148 212 147 204L${111 + radius} ${surface}Z`} />
          <ellipse fill="#dbdbdb" strokeWidth="1.3" cx="111" cy={surface} rx={radius} ry={radius * .22} />
          <ellipse fill="white" cx="111.5" cy="130" rx="13.5" ry="3.5" />
          <g strokeWidth="1.2" fill="#fafafa">
            {[0, 1, 2].map(n => {
              const t = (n + .46 + (frame?.flow ?? 0)) / 3 % 1
              const y = 112 + (.4 * t + .6 * t * t) * (surface - 115)
              return <path key={n} opacity={Math.min(1, t * 8, (1 - t) * 8)} d={`M111.5 ${y}c-7 11 7 11 0 0Z`} />
            })}
            <path d="M114 40 151 24M116 193 163 170M90 72 104 62" />
          </g>
        </g>
        <g fontFamily="Apple SD Gothic Neo, Malgun Gothic, sans-serif" fontSize="16.5" fontWeight="500" fill="#161616">
          <text x="56" y="80">뷰렛</text>
          <text x="155" y="27">수산화</text>
          <text x="155" y="48">나트륨</text>
          <text x="155" y="69">수용액</text>
          <text x="167" y="175">식초</text>
        </g>
      </svg>
      {frame && (
        <Gizmo frame={frame} width={231} height={247} x={63} y={surface} kind="level" positionAt={heightAt}>
          <path className="rail" d="M63 137V203" />
          <line x1="63" x2={111 - radius} y1={surface} y2={surface} />
          <ellipse cx="111" cy={surface} rx={radius} ry={radius * .22} />
          <path d={`M101 ${level}h21`} />
        </Gizmo>
      )}
    </>
  )
}
