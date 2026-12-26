import { t } from '../../../src/i18n/index'
import type { Branches } from '../../../src/math/branches/edit'
import { coordinates } from '../../../src/math/coordinates'
import type { Output } from '../math-runtime'

type Props = {
  output: Output
  choices: Branches
  z: number
  offset: { left: number; top: number }
  active: number
  hover?: number
  aim: (index?: number) => void
  select: (i: number) => void
}

/** Geometry stays in the initial coordinate system while the author tries
 * another root. Hit targets use screen pixels regardless of print scale. */
export function BranchMarkers({ output, choices, z, offset, active, hover, aim, select }: Props) {
  const { inspection, scene } = output
  const transform = coordinates(inspection.frame!, scene)
  const dots = choices.options.map((b) => transform.canvas(b))
  const placed: { x: number; y: number }[] = []
  return (
    <>
      {choices.options.map((b, i) => {
        const p = dots[i],
          x = p.x * z,
          y = p.y * z
        if (p.x < 0 || p.y < 0 || p.x > scene.width || p.y > scene.height) return null
        if (dots.slice(0, i).some((q) => Math.hypot(p.x - q.x, p.y - q.y) * z < 15)) return null
        const badge = [
          [15, -15],
          [-15, -15],
          [15, 15],
          [-15, 15],
          [0, -23],
          [0, 23],
          [23, 0],
          [-23, 0],
        ]
          .map(([dx, dy], k) => {
            const px = x + dx,
              py = y + dy
            const busy = Object.values(inspection.labels).some(
              (l) =>
                px > l.x * z - 10 &&
                px < (l.x + l.width) * z + 10 &&
                py > l.y * z - 10 &&
                py < (l.y + l.height) * z + 10,
            )
            const occupied =
              placed.some((q) => Math.hypot(q.x - px, q.y - py) < 23) ||
              Object.values(inspection.points).some((q) => Math.hypot(q.x * z - px, q.y * z - py) < 15)
            const outer = px < 10 || py < 10 || px > scene.width * z - 10 || py > scene.height * z - 10
            return { dx, dy, x: px, y: py, score: k + (occupied ? 100 : 0) + (busy ? 40 : 0) + (outer ? 20 : 0) }
          })
          .sort((a, b) => a.score - b.score)[0]
        placed.push(badge)
        return (
          <button
            type="button"
            className="mc-branch-marker"
            key={b.index}
            tabIndex={-1}
            data-branch-pick={b.index}
            aria-label={t('{0} {1} 미리보기', choices.label, (i + 1))}
            aria-pressed={b.index === active}
            data-current={b.index === choices.current || undefined}
            data-hover={hover === b.index || undefined}
            data-ui-hint="" aria-description={b.peer ? t('{0}와 위치 맞바꾸기', b.peer) : choices.label + ' ' + (i + 1)}
            onPointerDown={(e) => {
              e.stopPropagation()
              e.preventDefault()
            }}
            onPointerEnter={() => aim(b.index)}
            onPointerLeave={() => aim(undefined)}
            onClick={(e) => {
              e.stopPropagation()
              select(i)
            }}
            style={{ left: x - offset.left, top: y - offset.top }}
          >
            <b style={{ transform: 'translate(' + badge.dx + 'px,' + badge.dy + 'px)' }}>{i + 1}</b>
          </button>
        )
      })}
    </>
  )
}
