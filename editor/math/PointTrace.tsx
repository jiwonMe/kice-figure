import { t } from '../../src/i18n/index'
import { kindTitle } from '../../src/math/edit'
import { length } from '../../src/math/coordinates'
import { coordinateLinks } from '../../src/math/coordinate-links'
import type { Declaration, Source } from '../../src/math/source'
import type { TraceArm } from '../../src/math/motion/locus'
import { choice, type Motion } from '../../src/math/motion/inputs'
import { centerId, external, pointAxis, shiftBy, toward } from '../../src/math/motion/local'
import type { MathInspection, Vec } from '../../src/math/types'
const blue = '#0d99ff',
  violet = '#9747ff'

export function motionCursor(motion: Motion, name?: string) {
  const group = choice(motion, name) ?? motion.prospective
  if (!group) return motion.constants?.length ? 'pointer' : 'default'
  if (group.inactive) return 'pointer'
  const axis = group.axis
  if (!axis || group.tracks?.length || (motion.local === 'turn' && !group.support)) return 'move'
  // Use a bidirectional resize cursor only while the visible locus stays
  // close to its tangent. A circle or a sharply curved path remains a move.
  if (
    group.locus?.arms.some(({ points }) => {
      const chord = toward(points[0], points.at(-1))
      return chord && Math.abs(chord.x * axis.y - chord.y * axis.x) > 0.16
    })
  )
    return 'move'
  const octant = Math.round((4 * Math.atan2(axis.y, axis.x)) / Math.PI)
  return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][(octant + 4) % 4]
}

export function motionHint(motion: Motion, q: Declaration, name?: string) {
  const mode = choice(motion, name)
  const drive = mode?.caption ?? mode?.name
  const menu = motion.drives.length > 1 ? t(' · 우클릭으로 이동 기준 선택') : t(' · 우클릭으로 좌표 입력')
  const grip = mode?.inputs[0]
  if (mode?.held)
    return [
      mode.caption!,
      mode.inactive ? t('고정할 점을 줄이거나 이동 기준을 바꾸세요') : t('{0}을 옮길 때만 적용{1}', q.id, menu),
    ]
  if (grip?.owner === q.id && grip.relation)
    return [
      grip.title!,
      ('radius' in grip.relation.track ? t('길이를 유지하며 회전') : t('표시된 방향으로 이동')) + menu,
    ]
  if (mode?.inactive) return [t('현재 위치 고정'), t('다른 이동 기준을 선택하세요{0}', menu)]
  if (mode?.custom && motion.local === 'free' && mode.inputs.length === 1)
    return [mode.inputs[0].field === 'x' ? t('가로 이동') : t('세로 이동'), t('선택한 축만 이동{0}', menu)]
  switch (mode?.support ? undefined : motion.local) {
    case 'free':
      return [t('점 이동'), t('Shift 방향 고정 · Ctrl/⌘ 맞춤 해제 · 과녁 버튼으로 좌표 입력')]
    case 'path':
      return [t('경로를 따라 이동'), t('Shift 간격 맞춤 · 경로 유지{0}', menu)]
    case 'turn':
      return [t('회전'), t('Shift 15°씩 · 중심과 반지름 유지{0}', menu)]
    case 'division':
      return [external(q) ? t('외분비 조절') : t('내분비 조절'), t('Shift 10%씩 · 양 끝점 유지{0}', menu)]
    case 'dilate':
      return [t('배율 조절'), t('Shift 0.1씩 · 중심 유지{0}', menu)]
    case 'offset':
      return [kindTitle(q), t('방향을 따라 거리 조절 · Shift 0.5씩{0}', menu)]
    case 'space':
      return [
        t('공간의 점'),
        t('끌어서 X와 Z 조절 · 대각선 손잡이로 깊이 Y 조절{0}', (motion.drives.length > 1 ? t(' · 우클릭으로 이동 기준 선택') : '')),
      ]
  }
  if (motion.prospective && motion.constants?.length === 1) {
    const item = motion.constants[0]
    return [t('함수와 함께 이동'), t('끌어서 {0}의 {1} 조절 · 우클릭으로 먼저 연결', item.curve, item.text)]
  }
  if (!drive && motion.branches)
    return [
      t('{0} 위치 선택', motion.branches.label),
      t('점 옆 번호나 우클릭으로 후보 {0}곳 확인', motion.branches.options.length),
    ]
  if (!drive)
    return [
      kindTitle(q),
      motion.constants?.length
        ? t('우클릭으로 함수의 상수를 연결하면 점을 끌 수 있어요')
        : t('고정된 작도 관계 · 두 번 클릭해 라벨 편집'),
    ]
  return [
    t('{0} 이동', (q.kind === 'FreePoint' ? t('조건에 맞춰') : kindTitle(q))),
    t('{0} 연동{1} · Shift 방향 고정', drive, menu),
  ]
}
function grip(id: string | undefined, z: number) {
  if (!id) return
  return {
    'data-mid': id,
    'data-part': 'locus',
    'aria-label': t('{0} 이동 경로', id),
    'aria-description': t('누른 위치로 이동 · 끌어서 조절 · Ctrl/⌘ 아래 경로 선택'),
    className: 'mc-trace-hit',
    strokeWidth: 12 / z,
    pointerEvents: 'stroke' as const,
  }
}

function Arm({ arm, z, id }: { arm: TraceArm; z: number; id?: string }) {
  const { points, end } = arm
  const at = points.at(-1)!
  const inward = toward(at, points.at(-2))
  const d = 'M' + points.map((p) => p.x + ' ' + p.y).join('L')
  const angle = inward && (Math.atan2(inward.y, inward.x) * 180) / Math.PI
  return (
    <g data-motion-end={end} strokeLinejoin="round" strokeLinecap="round">
      <path d={d} strokeWidth={5 / z} opacity={0.15} />
      <path d={d} strokeWidth={1.35 / z} />
      {id && <path d={d} {...grip(id, z)} />}
      {inward && end !== 'unknown' && length(at, points[0]) * z > 9 && (
        <path
          d={end === 'limit' ? 'M0 -4V4' : 'M5 -3L0 0 5 3'}
          transform={`translate(${at.x} ${at.y}) rotate(${angle}) scale(${1 / z})`}
          strokeWidth={1.5}
        />
      )}
    </g>
  )
}

function straightArms(
  q: Declaration,
  ins: MathInspection,
  p: Vec,
  direction: Vec,
  z: number,
  support?: boolean,
): TraceArm[] {
  const span = 72 / z
  if (!support && q.kind === 'Division') {
    const [a, b] = q.positional.map((k) => ins.points[k])
    const axis = toward(a, b)
    if (axis) {
      const ends: (Vec | undefined)[] = !external(q)
        ? [a, b]
        : +q.fields.m > +q.fields.n
          ? [b, undefined]
          : [undefined, a]
      return ends.map((at, i) =>
        at && length(p, at) <= span
          ? { points: [p, at], end: 'limit' }
          : { points: [p, shiftBy(p, axis, i ? span : -span)], end: 'more' },
      )
    }
  }
  return [-span, span].map((n) => ({ points: [p, shiftBy(p, direction, n)], end: 'more' }))
}

type Props = {
  source: Source
  q: Declaration
  motion: Motion
  ins: MathInspection
  z: number
  drive?: string
  interactive: boolean
}

/** Visualize the locus, not the bounding rectangle of the mark. Render
 * behind hit targets. Never include controls in the print scene. */
export function PointTrace({ source, q, motion, ins, z, drive, interactive }: Props) {
  const p = ins.points[q.id]
  if (!p || (motion.fixed && !motion.prospective)) return null
  const hit = interactive ? q.id : undefined
  const { points, paths } = ins
  const group = choice(motion, drive) ?? motion.prospective
  if (group?.inactive || (motion.local === 'free' && !group?.support)) return null
  const direction = group?.axis === undefined && !group?.support ? pointAxis(q, points) : group?.axis
  const track =
    q.kind === 'PointOnPath'
      ? q.positional[0]
      : q.kind === 'ClosestPointOnPath'
        ? q.positional[0].split(/\s+on\s+/)[1]
        : undefined
  const curve = (id: string) => paths[id] || ins.guides?.[id]
  const tracks = group?.locus ? [] : (track && !group?.support ? [track] : (group?.tracks ?? [])).filter(curve)
  const input = group?.inputs[0]
  const constrained = !group?.held && input?.owner === q.id ? input.relation : undefined
  const ring =
    constrained && 'radius' in constrained.track
      ? points[constrained.origin]
      : !group?.support && (q.kind === 'RotatePoint' || q.kind === 'ArcEnd')
        ? points[centerId(q)]
        : undefined
  const locus = group?.locus
  const arms =
    direction && !tracks.length && !ring
      ? (group?.trajectory ?? locus?.arms ?? straightArms(q, ins, p, direction, z, group?.support))
      : undefined
  const parentIds = new Set(group?.inputs.flatMap((v) => (v.peer ? [v.owner, v.peer] : [v.owner])))
  const linked = new Map<string, Set<string>>()
  for (const link of coordinateLinks(source)) {
    if (!group?.inputs.some((v) => v.owner === '@' && v.field === link.name)) continue
    for (const key of link.offsets.keys()) {
      if (key === q.id || !points[key]) continue
      parentIds.add(key)
      const axes = linked.get(key) ?? new Set<string>()
      axes.add(link.axis)
      linked.set(key, axes)
    }
  }
  if (parentIds.has('@')) for (const id of motion.sources) if (points[id]) parentIds.add(id)
  if (group?.held) {
    for (const id of parentIds)
      if (group.held.includes(id) || (group.contributors && !group.contributors.includes(id))) parentIds.delete(id)
  }
  return (
    <g
      className="mc-locus"
      data-motion-guide={q.id}
      data-motion-drive={group?.name}
      pointerEvents="none"
      stroke={blue}
      strokeWidth={1.15 / z}
      fill="none"
    >
      {tracks.map((k) => (
        <g key={k} data-motion-track={k}>
          <path d={curve(k)} strokeWidth={5 / z} opacity={0.14} />
          <path d={curve(k)} opacity={0.84} />
          {hit && <path d={curve(k)} {...grip(hit, z)} />}
        </g>
      ))}
      {ring && (
        <>
          <circle cx={ring.x} cy={ring.y} r={length(ring, p)} strokeDasharray={3 / z + ' ' + 3 / z} />
          {hit && <circle cx={ring.x} cy={ring.y} r={length(ring, p)} {...grip(hit, z)} />}
          <line x1={ring.x} y1={ring.y} x2={p.x} y2={p.y} opacity={0.85} />
        </>
      )}
      {arms && (
        <g data-motion-locus={group?.trajectory ? 'held' : locus ? 'sampled' : 'line'}>
          {arms.map((arm, i) => (
            <Arm key={i} arm={arm} z={z} id={hit} />
          ))}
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
              {linked.has(id) && (
                <g
                  transform={'translate(' + other.x + ' ' + other.y + ') scale(' + 1 / z + ')'}
                  data-coordinate-link={id}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {[...linked.get(id)!].map((axis) => (
                    <path
                      key={axis}
                      data-linked-axis={axis}
                      transform={axis === 'y' ? 'rotate(90)' : undefined}
                      d="M-10 -2.2 -12.2 0 -10 2.2 M10 -2.2 12.2 0 10 2.2"
                      strokeWidth={1.5}
                    />
                  ))}
                </g>
              )}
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
        {(!motion.fixed || motion.prospective) && <circle r={1.8} fill={stroke} />}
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
