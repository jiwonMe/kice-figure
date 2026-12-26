import { t as tr } from '../../../src/i18n/index'
import { useEffect, useMemo, useState, type PointerEvent } from 'react'
import {
  ArrowDownToLine,
  SquareDashed,
  Box,
  ChevronRight,
  Circle,
  CircleDot,
  Route,
  ScanLine,
  Waypoints,
  Disc,
  Undo2,
  X,
} from 'lucide-react'
import { inclineLayout } from '../../../src/physics/mechanics/incline-geometry'
import type { InclineTrackMark, InclineCord } from '../../../src/physics/mechanics/incline-types'
import { priorInclineBody, addIncline, joinIncline, type TrackAsset } from '../../../src/physics/mechanics/incline-edit'
import { polyline } from '../../../src/graphics/projected'
import { offsetPoint, directionOf } from '../../../src/graphics/diagram-vector'
import { distance } from '../../../src/graphics/routed-path'
import { node, round, type Document } from '../../model'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { Badge } from '../../canvas/GripPrimitives'
import { useLayerOrigin } from '../../canvas/useLayerOrigin'
type Press = PointerEvent<HTMLDivElement>
type Cursor = { local: Point; at: number; free: boolean; shift: boolean }
type Via = NonNullable<InclineCord['via']>
type Trail = { from?: string; via: Via }
type Ghost = {
  path: string
  hint: string
  pin: Point
  next?: InclineTrackMark
  key?: string
  trail?: Trail
  fill?: boolean
}
const modes = [
  ['extend', Route, tr('연장'), tr('다음 꼭짓점을 클릭 · Shift 15° 단위')],
  ['block', Box, tr('물체'), tr('경로 위를 클릭 · Ctrl/⌘ 자유 배치')],
  ['ball', Circle, tr('공'), tr('경로 위를 클릭 · Ctrl/⌘ 자유 배치')],
  ['band', ScanLine, tr('마찰'), tr('경로를 따라 드래그해 구간 지정')],
  ['dot', CircleDot, tr('위치점'), tr('표시할 위치를 클릭')],
  ['wheel', Disc, tr('도르래'), tr('축을 놓을 곳에서 바퀴 중심까지 드래그')],
  ['load', ArrowDownToLine, tr('매달기'), tr('도르래 아래 왼쪽 또는 오른쪽을 클릭')],
  ['cord', Waypoints, tr('실'), tr('시작 물체 → 도르래 → 끝 물체 · Shift 반대쪽')],
  ['prior', SquareDashed, tr('이전 위치'), tr('이전 위치를 클릭해 점선으로 복사 · Ctrl/⌘ 자유 배치')],
] as const
type Props = {
  doc: Document
  id: string
  svg: SVGSVGElement
  z: number
  focusPart?: string
  enabled: boolean
  editPart: (part: string, q: InclineTrackMark) => void
  warn: (s: string) => void
}
export function useInclineTool({ doc, id, svg, z, enabled, editPart, warn, focusPart }: Props) {
  const raw = enabled && id ? node(doc, id) : undefined
  const m = raw?.type === 'inclineTrack' ? (raw as InclineTrackMark) : undefined
  const origin = useLayerOrigin(m, id, svg, z)
  const l = useMemo(() => m && inclineLayout(m), [m])
  const source = l?.bodies.find((b) => 'bodies:' + b.id === focusPart)
  const [pick, choose] = useState<TrackAsset | 'prior'>()
  const [ghost, paint] = useState<Ghost>()
  const [trail, route] = useState<Trail>({ via: [] })
  const mode = m && origin ? pick : undefined
  function leave() {
    paint(undefined)
  }
  function finish() {
    leave()
    choose(undefined)
    route({ via: [] })
  }
  function undo() {
    leave()
    route(trail.via.length ? { from: trail.from, via: trail.via.slice(0, -1) } : { via: [] })
  }
  useEffect(() => {
    finish()
  }, [m, id])
  useEffect(() => {
    if (!mode) return
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        (e.target as Element).closest(
          'textarea,input,select,[role=combobox],[contenteditable=true],[role=dialog],[role=menu]',
        )
      )
        return
      if (e.key === 'Escape') finish()
      else if (e.key === 'Backspace' || e.key === 'Delete' || ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ'))
        undo()
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })
  function cursor(e: Press): Cursor | undefined {
    if (!l || !origin || !m) return
    const b = svg.getBoundingClientRect()
    const local = { x: round((e.clientX - b.left) / z - origin.x), y: round((e.clientY - b.top) / z - origin.y) }
    const snap = l.profile.closest(local),
      free = e.ctrlKey || e.metaKey
    const k = Math.round(snap.at)
    const at = !free && distance(m.knots[k], snap.a) * z < 10 ? k : +snap.at.toFixed(6)
    return { at, local, free, shift: e.shiftKey }
  }
  function connect({ local, shift }: Cursor): Ghost | undefined {
    if (!m || !l) return
    const { from, via } = trail
    const hitBody = l.bodies.find((b) => distance(b.center, local) <= Math.max(b.width, b.height) * 0.68 + 6 / z)
    const hub = l.wheels.find((t) => distance(t.center, local) < t.w.radius + 10 / z)
    const point = hitBody?.center ?? hub?.center ?? local
    if (!from) {
      if (!hitBody) return { hint: tr('시작 물체 선택'), pin: local, path: '' }
      return {
        hint: tr('{0}에서 시작', hitBody.id),
        pin: point,
        path: hitBody.outline,
        trail: { from: hitBody.id, via: [] },
        fill: true,
      }
    }
    const rope = { from, to: point, id: '', via }
    const shape = (v = via, end: Point = point) =>
      inclineLayout({ ...m, cords: [{ ...rope, via: v, to: end }] }).cords[0].d
    if (hitBody && hitBody.id !== from) {
      const r = joinIncline(m, from, hitBody.id, via)
      return {
        hint: tr('{0} → {1} 연결', from, hitBody.id),
        pin: point,
        path: inclineLayout(r.next).cords.at(-1)!.d,
        ...r,
      }
    }
    if (hub && via.at(-1)?.wheel !== hub.id) {
      const next = [...via, { wheel: hub.id, reverse: shift }]
      return {
        hint: hub.id + (shift ? tr(' 반대쪽') : tr(' 통과')),
        pin: point,
        path: shape() + hub.d,
        trail: { from, via: next },
      }
    }
    return { hint: tr('도르래 또는 끝 물체 선택'), pin: point, path: shape() }
  }
  function plan(q?: Cursor, start?: Cursor): Ghost | undefined {
    if (!m || !l || !q || !mode) return
    if (mode === 'cord') return connect(q)
    if (mode === 'prior') {
      if (!source) return
      const result = priorInclineBody(m, source.id, q.at, q.local, q.free)
      const b = inclineLayout(result.next).bodies.at(-1)!
      return { ...result, path: b.outline, pin: b.center, hint: tr('{0} · 이전 위치', source.id) }
    }
    let pin = l.profile.resolve(q.at).a
    const last = m.knots.at(-1)!
    const moved = start && distance(start.local, q.local) * z > 3
    const loose = q.free && (mode === 'block' || mode === 'ball')
    if (mode === 'extend') {
      pin = q.local
      if (q.shift)
        pin = offsetPoint(last, Math.round(directionOf(last, q.local) / 15) * 15, distance(last, q.local))
      if (distance(last, pin) * z < 3) return
    }
    const anchor = (mode === 'wheel' || mode === 'band') && start ? start.at : q.at
    const free =
      loose || mode === 'load' || (mode === 'wheel' && moved) ? q.local : mode === 'extend' ? pin : undefined
    const r = addIncline(m, mode, anchor, mode === 'band' && moved ? q.at : undefined, free)
    const layout = inclineLayout(r.next)
    let path = '',
      hint = tr('위치 {0}', Number(q.at.toFixed(3)))
    if (mode === 'extend') {
      path = polyline(last, pin)
      hint = round(directionOf(last, pin)) + '°'
    } else if (mode === 'band') {
      path = layout.bands.at(-1)!.d
      hint = tr('마찰 구간')
    } else if (mode === 'wheel') {
      const t = layout.wheels.at(-1)!
      path = t.bar + t.d
      pin = t.center
      hint = tr('도르래 축')
    } else if (mode === 'dot') {
      hint = tr('위치점 · {0}', Number(q.at.toFixed(3)))
    } else {
      const b = layout.bodies.at(-1)!
      path = b.outline
      if (b.tie) {
        pin = b.center
        path += polyline(b.tie, b.top)
        hint = b.hang?.side === 'left' ? tr('왼쪽에 매달기') : tr('오른쪽에 매달기')
      } else if (loose) {
        pin = q.local
        hint = tr('자유 배치')
      } else hint = b.id + ' · ' + Number(b.angle.toFixed(1)) + '°'
    }
    return { ...r, pin, path, hint, fill: mode !== 'extend' }
  }
  function track(e: Press) {
    if (mode) paint(plan(cursor(e)))
  }
  function start(e: Press) {
    if (!mode) return
    const rect = svg.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return
    const a = cursor(e)
    paint(plan(a))
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, p: Press) => paint(plan(cursor(p), a)),
      finish: (_: number, __: number, p: Press) => {
        const result = plan(cursor(p), a)
        leave()
        if (result?.key && result.next) {
          editPart(result.key, result.next)
          finish()
        } else if (result?.trail) route(result.trail)
        else if (mode === 'cord') warn(result?.hint ?? tr('시작 물체를 선택하세요'))
      },
    }
  }
  const anchors =
    mode === 'cord' && l
      ? [
          l.bodies.find((t) => t.id === trail.from),
          ...trail.via.map((v) => l.wheels.find((t) => t.id === v.wheel)),
        ].flatMap((t) => (t ? [t] : []))
      : []
  const guides = mode && origin && l && (
    <g className="plot-ink-guide" pointerEvents="none">
      <g
        stroke="currentColor"
        fill="none"
        strokeWidth={1.45 / z}
        transform={'scale(' + z + ') translate(' + origin.x + ' ' + origin.y + ')'}
      >
        {mode === 'cord' ? (
          <>
            {l.bodies.map((b) => (
              <path
                key={b.id}
                d={b.outline}
                opacity={trail.from === b.id ? 1 : 0.6}
                fill={trail.from === b.id ? 'currentColor' : 'none'}
                fillOpacity=".15"
              />
            ))}
            {trail.from && l.wheels.map((t) => <path key={t.id} d={t.d} strokeDasharray={3 / z + ' ' + 2 / z} />)}
            {anchors.map((t, i) => (
              <circle key={i} cx={t.center.x} cy={t.center.y} r={4 / z} fill="currentColor" stroke="white" />
            ))}
          </>
        ) : (
          <>
            <path d={l.profile.d} opacity=".7" />
            {m?.knots.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={3 / z} fill="white" />
            ))}
          </>
        )}
        {ghost && (
          <>
            {ghost.path && (
              <path
                d={ghost.path}
                strokeDasharray={mode === 'prior' ? 4 / z + ' ' + 3 / z : undefined}
                fill={ghost.fill ? 'currentColor' : 'none'}
                fillOpacity={0.13}
                strokeWidth={1.65 / z}
              />
            )}
            <circle cx={ghost.pin.x} cy={ghost.pin.y} r={4 / z} fill="white" />
          </>
        )}
      </g>
      {ghost && (
        <Badge
          x={(origin.x + ghost.pin.x) * z}
          y={(origin.y + ghost.pin.y) * z - 30}
          text={ghost.hint}
          kind="readout"
          limit={svg.clientWidth}
        />
      )}
    </g>
  )
  const bar = m && l && origin && (
    <div
      className="float plot-ink incline-tools"
      role="group"
      aria-label={tr('빗면에 추가')}
      data-slot="incline-tools"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row">
        {modes.map(([key, Icon, title, tip]) => {
          if (key === 'prior' && !source) return null
          const reason =
            key === 'load' && !l.wheels.length
              ? tr('도르래를 먼저 놓으세요')
              : key === 'cord' && l.bodies.length < 2
                ? tr('물체를 두 개 이상 놓으세요')
                : ''
          return (
            <button
              key={key}
              type="button"
              aria-label={tr('{0} 놓기', title)}
              data-ui-hint="" aria-description={title + ' · ' + (reason || tip)}
              aria-pressed={mode === key}
              disabled={!!reason}
              onClick={() => {
                finish()
                if (mode !== key) choose(key)
              }}
            >
              <Icon />
              <span>{title}</span>
            </button>
          )
        })}
        {mode && (
          <>
            <i />
            {trail.from && (
              <button data-ui-hint="" aria-description={tr('한 단계 뒤로 · Backspace')} aria-label={tr('직전 연결점 취소')} onClick={undo}>
                <Undo2 />
              </button>
            )}
            <button aria-label={tr('놓기 취소')} data-ui-hint="" aria-description={tr('취소 · Esc')} onClick={finish}>
              <X />
            </button>
          </>
        )}
      </div>
      {mode && (
        <small>
          {trail.from ? (
            <>
              {[trail.from, ...trail.via.map((v) => v.wheel)].map((s, i) => (
                <strong key={i}>
                  {s}
                  <ChevronRight />
                </strong>
              ))}
              {tr('도르래 또는 끝 물체 선택 · Shift 반대쪽')}
            </>
          ) : (
            modes.find((t) => t[0] === mode)?.[3]
          )}
        </small>
      )}
    </div>
  )
  return { active: !!mode, bar, guides, start, track, leave, finish }
}
