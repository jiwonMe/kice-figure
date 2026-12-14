import { kindTitle } from '../../src/math/edit'
import { length } from '../../src/math/coordinates'
import { isFree, type Declaration } from '../../src/math/source'
import { choice, type Motion } from '../../src/math/motion/inputs'
import { centerId, external, pointAxis, shiftBy, toward } from '../../src/math/motion/local'
import type { MathInspection, Vec } from '../../src/math/types'
const blue = '#0d99ff',
  violet = '#9747ff'

export function motionHint(motion: Motion, q: Declaration, name?: string) {
  const mode = choice(motion, name)
  const drive = mode?.caption ?? mode?.name
  const menu = motion.drives.length > 1 ? ' · 우클릭으로 이동 기준 선택' : ' · 우클릭으로 좌표 입력'
  switch (mode?.support ? undefined : motion.local) {
    case 'free':
      return ['점 이동', 'Shift 방향 고정 · Ctrl/⌘ 맞춤 해제']
    case 'path':
      return ['경로를 따라 이동', 'Shift 간격 맞춤 · 경로 유지' + menu]
    case 'turn':
      return ['회전', 'Shift 15°씩 · 중심과 반지름 유지' + menu]
    case 'division':
      return [external(q) ? '외분비 조절' : '내분비 조절', 'Shift 10%씩 · 양 끝점 유지' + menu]
    case 'dilate':
      return ['배율 조절', 'Shift 0.1씩 · 중심 유지' + menu]
    case 'offset':
      return [kindTitle(q), '방향을 따라 거리 조절 · Shift 0.5씩' + menu]
    case 'space':
      return [
        '공간의 점',
        '끌어서 X와 Z 조절 · 대각선 손잡이로 깊이 Y 조절' +
          (motion.drives.length > 1 ? ' · 우클릭으로 이동 기준 선택' : ''),
      ]
  }
  if (!drive)
    return [
      kindTitle(q),
      motion.constants?.length
        ? '우클릭으로 함수의 상수를 연결하면 점을 끌 수 있어요'
        : '고정된 작도 관계 · 두 번 클릭해 라벨 편집',
    ]
  return [kindTitle(q) + ' 이동', drive + ' 연동' + menu + ' · Shift 방향 고정']
}
type Props = { q: Declaration; motion: Motion; ins: MathInspection; z: number; drive?: string }

/** Visualize the locus, not the bounding rectangle of the mark. Render
 * behind hit targets. Never include controls in the print scene. */
export function PointTrace({ q, motion, ins, z, drive }: Props) {
  const p = ins.points[q.id]
  if (!p || isFree(q) || motion.fixed) return null
  const { points, paths } = ins
  const group = choice(motion, drive)
  const direction = group?.axis === undefined && !group?.support ? pointAxis(q, points) : group?.axis
  const track =
    q.kind === 'PointOnPath'
      ? q.positional[0]
      : q.kind === 'ClosestPointOnPath'
        ? q.positional[0].split(/\s+on\s+/)[1]
        : undefined
  const curve = (id: string) => paths[id] || ins.guides?.[id]
  const tracks = (track && !group?.support ? [track] : (group?.tracks ?? [])).filter(curve)
  const ring =
    !group?.support && (q.kind === 'RotatePoint' || q.kind === 'ArcEnd') ? points[centerId(q)] : undefined
  const ticks = (p: Vec, d: Vec) => [shiftBy(p, d, -65 / z), shiftBy(p, d, 65 / z)]
  const line = direction && !tracks.length && !ring ? ticks(p, direction) : undefined
  const parentIds = new Set(group?.inputs.flatMap((v) => (v.peer ? [v.owner, v.peer] : [v.owner])))
  if (parentIds.has('@')) for (const id of motion.sources) if (points[id]) parentIds.add(id)
  return (
    <g
      className="mc-locus"
      data-motion-guide={q.id}
      pointerEvents="none"
      stroke={blue}
      strokeWidth={1.15 / z}
      fill="none"
    >
      {tracks.map((k) => (
        <g key={k} data-motion-track={k}>
          <path d={curve(k)} strokeWidth={5 / z} opacity={0.14} />
          <path d={curve(k)} opacity={0.84} />
        </g>
      ))}
      {ring && (
        <>
          <circle cx={ring.x} cy={ring.y} r={length(ring, p)} strokeDasharray={3 / z + ' ' + 3 / z} />
          <line x1={ring.x} y1={ring.y} x2={p.x} y2={p.y} opacity={0.85} />
        </>
      )}
      {line && (
        <g strokeLinecap="round">
          <line x1={line[0].x} y1={line[0].y} x2={line[1].x} y2={line[1].y} opacity={0.8} />
          {line.map((at, i) => {
            const d = toward(at, p)!
            const inner = shiftBy(at, d, 5 / z)
            return (
              <path
                key={i}
                d={
                  'M' +
                  (inner.x - (3 * d.y) / z) +
                  ' ' +
                  (inner.y + (3 * d.x) / z) +
                  'L' +
                  at.x +
                  ' ' +
                  at.y +
                  'L' +
                  (inner.x + (3 * d.y) / z) +
                  ' ' +
                  (inner.y - (3 * d.x) / z)
                }
              />
            )
          })}
        </g>
      )}
      {(!motion.local || group?.support) &&
        [...parentIds].map((id) => {
          const other = points[id]
          if (!other || other === p) return null
          return (
            <g key={id} stroke={violet} data-drives={id}>
              <line x1={other.x} y1={other.y} x2={p.x} y2={p.y} strokeDasharray={3 / z + ' ' + 3 / z} />
              <circle cx={other.x} cy={other.y} r={7.5 / z} fill={violet} fillOpacity={0.1} />
            </g>
          )
        })}
    </g>
  )
}

export function PointGlyph({ motion, active, ink }: { motion: Motion; active: boolean; ink: string }) {
  const stroke = active ? 'white' : ink
  const color = active ? ink : 'white'
  if (!motion.local)
    return (
      <>
        <path d="M0 -5.4L5.4 0 0 5.4 -5.4 0Z" stroke={ink} fill={color} strokeWidth={1.25} />
        {!motion.fixed && <circle r={1.8} fill={stroke} />}
      </>
    )
  return (
    <>
      <circle r={motion.local === 'free' ? 4 : 4.85} fill={color} stroke={ink} strokeWidth={1.25} />
      {motion.local === 'turn' ? (
        <path
          d="M-2 0a2.1 2.1 0 1 1 2 2M-2 -1.5v1.5h1.5"
          fill="none"
          stroke={stroke}
          strokeWidth={1.1}
          strokeLinecap="round"
        />
      ) : motion.local === 'space' ? (
        <path d="M-2 -1L0 0 2 -1M0 0V2.2" fill="none" stroke={stroke} strokeWidth={1.3} strokeLinecap="round" />
      ) : (
        motion.local !== 'free' && <circle r={1.85} fill={stroke} />
      )}
    </>
  )
}
