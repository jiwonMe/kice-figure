import { t as tr } from '../../src/i18n/index'
import type { PeriodicTrace } from '../../src/charts/signal-types'
import { waveLimits } from '../../src/charts/signal-edit'
import type { signalLayout } from '../../src/charts/signal-geometry'
import type { Handle, Drag } from '../canvas/gizmo'
import type { Path } from '../model'

export const precise = (n: number) => +n.toPrecision(10)
type Layout = ReturnType<typeof signalLayout>
export function waveControls(s: PeriodicTrace, f: Layout, i: number, p: Path, showFor: string[]) {
  const { project, ux, uy, fs, traces } = f
  const { start, end, offset = 0, period: L, crest, amplitude } = s
  const y = traces[i].wave!.value
  const focus = 'series:' + s.id,
    props = { focus, showFor }
  const span = end - start,
    signX = Math.sign(ux),
    { maxSpan, minPeriod } = waveLimits(s)
  const drift: Drag = (dx, dy, shift) => {
    const q = dx / ux
    return [
      [[...p, 'crest'], precise(crest + (shift ? (Math.round((q * 4) / L) * L) / 4 : q))],
      [[...p, 'offset'], precise(offset + (shift ? 0 : dy / uy))],
    ]
  }
  const marks: Handle[] = []
  // Choose a visible extremum. A partial wave can have no peak on the page.
  let x = (start + end) / 2,
    score = -1,
    sign = 1
  const first = Math.ceil((2 * (start - crest)) / L) / 2
  for (let j = 0; j <= Math.ceil((2 * span) / L); j++) {
    const t = first + j / 2,
      q = crest + t * L
    if (q > end) break
    if ((s.waveform === 'pulse' || s.waveform === 'rectified') && t % 1 !== 0) continue
    const weight = Math.min(q - start, end - q) * (t % 1 === 0 ? 1.7 : 1)
    if (weight > score) {
      x = q
      sign = t % 1 === 0 ? 1 : -1
      score = weight
    }
  }
  // Keep the grip separate from the endpoint controls on short windows.
  if (score <= 1e-8) {
    x = (start + end) / 2
    sign = 1
  }
  const factor = sign * traces[i].wave!.envelope(x)
  const height = amplitude * factor * uy
  marks.push({
    ...project(x, offset + amplitude * factor),
    ...props,
    label: tr('{0} 진폭', s.id),
    cursor: 'ns-resize',
    visual: { kind: 'waveHeight', height: Math.abs(height), sign: Math.sign(factor * uy), amplitude },
    drag: (_, v) => [[[...p, 'amplitude'], Math.max(0, precise(amplitude + v / (factor * uy)))]],
  })
  let fraction = 1
  while (L * fraction > span * 0.95 && fraction > 1 / 1024) fraction *= 0.5
  const width = L * fraction
  const bracket = project(start + span * 0.5 + width * 0.5, offset)
  bracket.y = Math.max(...traces[i].knots.map((k) => k.y)) + fs * 0.71
  marks.push({
    ...bracket,
    ...props,
    label: tr('{0} 주기', s.id),
    cursor: 'ew-resize',
    visual: { kind: 'wavePeriod', length: width * Math.abs(ux), sign: signX, period: L, fraction },
    drag: (dx) => [[[...p, 'period'], Math.max(minPeriod, precise(L + (2 * dx) / (ux * fraction)))]],
  })
  for (const key of ['start', 'end'] as const) {
    const a = key === 'start',
      t = s[key],
      name = a ? tr(' 시작') : tr(' 끝')
    marks.push({
      ...project(t, y(t)),
      ...props,
      cursor: 'ew-resize',
      label: s.id + name,
      visual: { kind: 'deviceEdge', angle: (a ? 180 : 0) + (signX < 0 ? 180 : 0), value: t },
      drag: (dx) => {
        const n = precise(t + dx / ux),
          eps = Math.min(0.001, span / 5)
        return [
          [
            [...p, key],
            a
              ? Math.min(end - eps, Math.max(end - maxSpan, n))
              : Math.max(start + eps, Math.min(start + maxSpan, n)),
          ],
        ]
      },
    })
  }
  return { drift, marks }
}
