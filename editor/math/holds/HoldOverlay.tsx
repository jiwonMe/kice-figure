import { LockKeyhole } from 'lucide-react'
import type { Drive } from '../../../src/math/motion/inputs'
import type { Vec, MathInspection } from '../../../src/math/types'
import type { Output } from '../math-runtime'

export type HoldPreview = { id: string; held: string[]; drive?: Drive; hover?: string }
const cyan = '#008af5',
  purple = '#8647ed'
function badge(p: Vec, ins: MathInspection, z: number) {
  const sides = [
    [-15, -15],
    [15, -15],
    [15, 15],
    [-15, 15],
    [0, -21],
    [21, 0],
    [0, 21],
    [-21, 0],
  ]
  const score = ([dx, dy]: number[]) => {
    const x = p.x + dx / z,
      y = p.y + dy / z,
      r = 10 / z
    let n = 0
    for (const q of Object.values(ins.labels))
      if (x + r > q.x && x - r < q.x + q.width && y + r > q.y && y - r < q.y + q.height) n += 5
    for (const q of Object.values(ins.points)) if (Math.hypot(q.x - x, q.y - y) * z < 17) n += 2
    return n
  }
  return sides.sort((a, b) => score(a) - score(b))[0]
}
/** Editor-only locks. Keep glyphs a constant screen size and preserve
 * the hit area of the actual point, even if the lock covers a neighbour. */
export function HoldOverlay({
  view,
  output,
  z,
  preview,
}: {
  view: HoldPreview
  output: Output
  z: number
  preview: boolean
}) {
  const { id, held, drive, hover } = view
  const { inspection: ins } = output
  const { points } = ins
  const target = points[id]
  const at = (p: Vec) => 'translate(' + p.x + ' ' + p.y + ') scale(' + 1 / z + ')'
  if (!target) return null
  return (
    <g pointerEvents="none" data-hold-target={id} data-preview={preview || undefined}>
      {held.map((k) => {
        const p = points[k]
        if (!p) return null
        const [x, y] = badge(p, ins, z)
        return (
          <g key={k} data-held-point={k} transform={at(p)}>
            <path d={'M0 0L' + x + ' ' + y} stroke={purple} strokeDasharray="2 2" />
            <circle r="8" fill="#9253ff15" stroke={purple} strokeWidth="1.4" />
            <rect x={x - 8.5} y={y - 8.5} width="17" height="17" rx="5" fill={purple} stroke="white" />
            <LockKeyhole size={10.8} x={x - 5.4} y={y - 5.4} strokeWidth={2.4} color="white" />
          </g>
        )
      })}
      {preview && (
        <>
          {hover && points[hover] && (
            <circle
              transform={at(points[hover])}
              r="12"
              stroke={held.includes(hover) ? purple : cyan}
              strokeWidth="2"
              fill="#0c8ce91a"
            />
          )}
          <g transform={at(target)} fill="none" stroke={cyan} strokeWidth="1.5">
            <circle r="9" stroke="white" strokeWidth="3" />
            <circle r="9" />
            {drive &&
              !drive.inactive &&
              [
                drive.axis ? (Math.atan2(drive.axis.y, drive.axis.x) * 180) / Math.PI : 0,
                ...(drive.axis ? [] : [90]),
              ].map((angle) => (
                <g transform={'rotate(' + angle + ')'} key={angle}>
                  <path
                    d="M11 0H19 M15.5 -3.5L19 0L15.5 3.5 M-11 0H-19 M-15.5 -3.5L-19 0L-15.5 3.5"
                    stroke="white"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M11 0H19 M15.5 -3.5L19 0L15.5 3.5 M-11 0H-19 M-15.5 -3.5L-19 0L-15.5 3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              ))}
          </g>
        </>
      )}
    </g>
  )
}
