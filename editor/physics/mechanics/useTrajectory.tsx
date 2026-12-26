import { t as tr } from '../../../src/i18n/index'
import { usePlacement } from '../../canvas/usePlacement'
import { useMemo, useState, type PointerEvent } from 'react'
import {
  Navigation2,
  ArrowUpRight,
  Check,
  Circle,
  CircleDashed,
  CircleDot,
  Dot,
  Spline,
  Waypoints,
} from 'lucide-react'
import {
  addArc,
  addTimePoint,
  continueTrajectory,
  type SegmentShape,
  sampleTimes,
  trajectoryPart,
  type TrajectoryPlacement,
} from '../../../src/physics/mechanics/trajectory-edit'
import { trajectoryLayout, trajectoryArc, snapTime } from '../../../src/physics/mechanics/trajectory-geometry'
import type { TrajectoryMark as Mark, TrajectoryPoint } from '../../../src/physics/mechanics/trajectory-types'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { Badge } from '../../canvas/GripPrimitives'
import { useLayerOrigin } from '../../canvas/useLayerOrigin'
import { node, round, type Document } from '../../model'

type Press = PointerEvent<HTMLDivElement>
type Mode = TrajectoryPlacement | 'arc'
const modes = [
  ['arc', tr('경로'), Spline],
  ['ball', tr('공'), CircleDot],
  ['outline', tr('빈 원'), Circle],
  ['ghost', tr('점선 원'), CircleDashed],
  ['dot', tr('위치점'), Dot],
  ['vector', tr('속도'), ArrowUpRight],
  ['direction', tr('방향'), Navigation2],
] as const
type Props = {
  doc: Document
  id: string
  z: number
  svg: SVGSVGElement
  enabled: boolean
  focusPart?: string
  editPart: (part: string, m: Mark) => void
}
type Ghost = {
  at: Point
  hint: string
  path?: string
  vector?: { x: number; y: number; angle: number }
  r?: number
  apply?: () => void
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export function useTrajectory({ doc, id, z, svg, enabled, focusPart, editPart }: Props) {
  const raw = enabled && id ? node(doc, id) : undefined
  const m = raw?.type === 'trajectory' ? (raw as Mark) : undefined
  const origin = useLayerOrigin(m, id, svg, z)
  const data = useMemo(() => m && trajectoryLayout(m), [m])
  const { mode, choose, ghost, preview, leave, finish, active } = usePlacement<Mode, Ghost>(id, !!m)
  const selected = focusPart && m ? trajectoryPart(m, focusPart)?.i : undefined
  const curve = data?.curves[selected ?? 0]
  const [shape, setShape] = useState<SegmentShape>('free')
  const local = (e: Press) => {
    const b = svg.getBoundingClientRect()
    return { x: round((e.clientX - b.left) / z - origin!.x), y: round((e.clientY - b.top) / z - origin!.y) }
  }
  function plan(e: Press, start?: Point): Ghost | undefined {
    if (!m || !origin || !data || !mode) return
    const p = local(e),
      free = e.ctrlKey || e.metaKey
    const { curves, points, fs } = data
    if (mode === 'arc') {
      const next = curves.flatMap((c) => [c.a, c.b]).find((k) => !free && distance(k, p) * z <= 9) ?? p
      if (!start) return { at: next, hint: tr('시작점에서 끝점까지 끌기') }
      const dx = next.x - start.x,
        dy = next.y - start.y
      const len = Math.hypot(dx, dy)
      if (len * z < 4) return { at: start, hint: tr('끝점까지 끌기') }
      const theta = (Math.round((Math.atan2(dy, dx) * 4) / Math.PI) * Math.PI) / 4
      const end = e.shiftKey
        ? { x: round(start.x + len * Math.cos(theta)), y: round(start.y + len * Math.sin(theta)) }
        : next
      const placed = continueTrajectory(m, curve?.arc ?? curves[0].arc, start, end, shape, e.altKey)
      return {
        at: placed.end,
        path: trajectoryArc(placed).path,
        hint: tr('경로 추가'),
        apply: () => {
          const result = addArc(m, placed)
          editPart(result.key, result.mark)
          finish()
        },
      }
    }
    const c = curves
      .map((c) => ({ c, d: c.closest(p).distance }))
      .sort((a, b) => a.d - b.d || (a.c === curve ? -1 : b.c === curve ? 1 : 0))[0]
    if (c.d * z > Math.max(42, fs * z * 1.4)) return { at: p, hint: tr('경로 가까이에 놓으세요.') }
    const path = c.c
    const target = points
      .filter((pt) => pt.curve === path && distance(p, pt.anchor) * z < Math.max(10, pt.radius * z + 4))
      .sort((a, b) => distance(a.anchor, p) - distance(b.anchor, p))[0]
    const directional = mode === 'vector' || mode === 'direction'
    const t: TrajectoryPoint['at'] =
      !free && target ? target.p.at : snapTime(path, p, z, !directional && e.shiftKey, free)
    const u = t === 'peak' ? path.peak : t
    const backwards = directional && e.shiftKey
    const result = addTimePoint(m, path.arc.id, t, mode, backwards)
    const i = Number(result.key.split(':')[1])
    const { anchor, arrow, radius, heading } = trajectoryLayout(result.mark).points[i]
    return {
      at: anchor,
      path: path.path,
      r: mode === 'direction' ? 0 : radius,
      hint:
        path.arc.id +
        ' · ' +
        (t === 'peak' ? tr('최고점 · ') : '') +
        +(u * 100).toFixed(2) +
        '%' +
        (backwards ? tr(' · 반대 방향') : ''),
      vector:
        mode === 'direction' && heading
          ? { ...heading.tip, angle: heading.angle }
          : mode === 'vector' && arrow
            ? { ...arrow.tip, angle: arrow.angle }
            : undefined,
      apply: () => {
        editPart(result.key, result.mark)
        if (!e.altKey) finish()
      },
    }
  }
  function track(e: Press) {
    preview(plan(e))
  }
  function start(e: Press) {
    const q = plan(e)
    if (!q) return
    const draft = (e: Press) => plan(e, q.at)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, ev: Press) => preview(draft(ev)),
      finish: (_: number, __: number, ev: Press) => {
        const next = draft(ev)
        leave()
        next?.apply?.()
      },
    }
  }
  const bar = m && curve && (
    <div
      className="float plot-ink trajectory-ink"
      role="group"
      aria-label={tr('운동 경로 도구')}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row">
        {modes.map(([k, name, Icon]) => (
          <button
            key={k}
            aria-label={tr('{0} 놓기', name)}
            data-ui-hint=""
            aria-pressed={mode === k}
            onClick={() => {
              leave()
              if (k === 'arc')
                setShape(curve.arc.mode === 'straight' || curve.arc.mode === 'circular' ? curve.arc.mode : 'free')
              choose(k === mode ? undefined : k)
            }}
          >
            <Icon />
            <span>{name}</span>
          </button>
        ))}
        <button
          aria-label={tr('같은 시간 간격으로 5등분')}
          data-ui-hint="" aria-description={tr('선택한 경로를 같은 시간 간격으로 5등분')}
          onClick={() => {
            finish()
            editPart('arcs:' + curve.arc.id, sampleTimes(m, curve.arc.id, 5))
          }}
        >
          <Waypoints />
          <span>{tr('5등분')}</span>
        </button>
        {mode && (
          <button className="plot-submit" data-ui-hint="" aria-description={tr('배치 마치기')} aria-label={tr('운동 경로 배치 완료')} onClick={finish}>
            <Check />
          </button>
        )}
      </div>
      {mode && (
        <div className="plot-ink-row plot-style">
          {mode === 'arc' &&
            (
              [
                ['straight', tr('직선')],
                ['free', tr('포물선')],
                ['circular', tr('원호')],
              ] as const
            ).map(([k, title]) => (
              <button
                key={k}
                aria-label={tr('{0} 경로로 이어 그리기', title)}
                aria-pressed={shape === k}
                onClick={() => {
                  leave()
                  setShape(k)
                }}
              >
                {title}
              </button>
            ))}
          <small>
            {mode === 'arc'
              ? tr('두 끝점 드래그 · Shift 45° · Ctrl/⌘ 자유 배치{0}', (shape === 'straight' ? '' : tr(' · Alt 반전')))
              : tr('{0} · Alt 연속 배치 · 우클릭 완료', (mode === 'vector'
                  ? tr('속도를 표시할 위치 클릭 · Shift 반대 방향')
                  : mode === 'direction'
                    ? tr('경로 위 클릭 · Shift 반대 방향')
                    : tr('경로 위 클릭 · Shift 10등분')))}
          </small>
        </div>
      )}
    </div>
  )
  const a = ghost?.vector
  const guides = active && origin && ghost && (
    <g className="plot-ink-guide" pointerEvents="none">
      <g
        transform={`translate(${origin.x * z} ${origin.y * z}) scale(${z})`}
        fill="none"
        stroke="#0d99ff"
        strokeWidth={1.6 / z}
      >
        {ghost.path && <path d={ghost.path} opacity={mode === 'arc' ? 1 : 0.5} />}
        {!!ghost.r && (
          <circle
            cx={ghost.at.x}
            cy={ghost.at.y}
            r={ghost.r}
            strokeDasharray={mode === 'ghost' ? '3 2' : undefined}
            fill={mode === 'ball' || mode === 'dot' ? '#0d99ff38' : 'white'}
          />
        )}
        {a && (
          <>
            <line x1={ghost.at.x} y1={ghost.at.y} x2={a.x} y2={a.y} />
            <path
              transform={`translate(${a.x} ${a.y}) rotate(${-a.angle}) scale(${1 / z})`}
              d="M-9,-4L0,0L-9,4Z"
              fill="#0d99ff"
              stroke="none"
            />
          </>
        )}
        <circle cx={ghost.at.x} cy={ghost.at.y} r={3.5 / z} fill="#0d99ff" />
      </g>
      <Badge
        x={(origin.x + ghost.at.x) * z}
        y={(origin.y + ghost.at.y) * z - 29 - (ghost.r ?? 0) * z}
        text={ghost.hint}
      />
    </g>
  )
  return { active, bar, start, track, finish, leave, guides }
}
