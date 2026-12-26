import { t } from '../../../src/i18n/index'
import type { PointerEvent } from 'react'
import {
  Circle,
  CircleDashed,
  Check,
  ArrowDownToLine,
  FlipHorizontal2,
  Spline,
  Ruler,
  ChartNoAxesCombined,
} from 'lucide-react'
import { bobAngle, placeBob, traceSwing, pendulumPart } from '../../../src/physics/mechanics/pendulum-edit'
import { swingPoint } from '../../../src/physics/mechanics/pendulum-geometry'
import type { PendulumMark as Mark } from '../../../src/physics/mechanics/pendulum-types'
import { Badge } from '../../canvas/GripPrimitives'
import { useLayerOrigin } from '../../canvas/useLayerOrigin'
import { usePlacement } from '../../canvas/usePlacement'
import { node, round, type Document } from '../../model'

type Press = PointerEvent<HTMLDivElement>
type Mode = 'solid' | 'ghost'
type Ghost = { x: number; y: number; angle: number }
type Props = {
  doc: Document
  id: string
  z: number
  svg: SVGSVGElement
  enabled: boolean
  focusPart?: string
  editPart: (key: string, m: Mark) => void
}

export function usePendulum({ doc, id, z, svg, enabled, focusPart, editPart }: Props) {
  const raw = enabled && id ? node(doc, id) : undefined
  const m = raw?.type === 'pendulum' ? (raw as Mark) : undefined
  const origin = useLayerOrigin(m, id, svg, z)
  const { mode, choose, ghost, preview, leave, finish, active } = usePlacement<Mode, Ghost>(id, !!m)
  const chosen = m && focusPart ? pendulumPart(m, focusPart) : undefined
  const index = chosen?.kind === 'positions' ? chosen.i : 0
  const pos = m?.positions[index]
  function place(angle: number, dashed = true) {
    if (!m) return
    const { key, next } = placeBob(m, angle, dashed)
    editPart(key, next)
  }
  const toggleDetail = (field: 'measure' | 'angleMark') => {
    if (!m || !pos) return
    const next = { ...pos }
    if (pos[field]) delete next[field]
    else if (field === 'measure') next.measure = { bend: round(m.length * 0.14), label: { text: '*L*' } }
    else next.angleMark = { radius: round(m.length * 0.23), label: { text: '*θ*' } }
    finish()
    editPart('positions:' + pos.id, { ...m, positions: m.positions.map((q, i) => (i === index ? next : q)) })
  }
  function plan(e: Press) {
    if (!origin || !m || !mode) return
    const rect = svg.getBoundingClientRect()
    const x = (e.clientX - rect.left) / z - origin.x,
      y = (e.clientY - rect.top) / z - origin.y
    if (Math.hypot(x, y) * z < 4) return
    const angle = bobAngle(x, y, e.shiftKey, e.ctrlKey || e.metaKey)
    return { ...swingPoint(m.length, angle), angle }
  }
  const track = (e: Press) => preview(plan(e))
  function start(e: Press) {
    if (!origin || !m || !mode) return
    track(e)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, event: Press) => track(event),
      finish: (_: number, __: number, event: Press) => {
        const next = plan(event)
        leave()
        if (!next) return
        place(next.angle, mode === 'ghost')
        if (!event.altKey) finish()
      },
    }
  }
  const bar = m && pos && (
    <div
      className="float plot-ink swing-ink"
      role="group"
      aria-label={t('진자 도구')}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row">
        {(
          [
            ['solid', t('실선 추'), Circle],
            ['ghost', t('점선 추'), CircleDashed],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            data-ui-hint=""
            aria-label={t('{0} 놓기', label)}
            aria-pressed={mode === key}
            onClick={() => {
              leave()
              choose(mode === key ? undefined : key)
            }}
          >
            <Icon />
            <span>{label}</span>
          </button>
        ))}
        <i />
        <button
          data-ui-hint="" aria-description={t('회전축 바로 아래에 점선 추 놓기')}
          aria-label={t('최저점에 추 놓기')}
          onClick={() => {
            finish()
            place(0)
          }}
        >
          <ArrowDownToLine />
          <span>{t('최저점')}</span>
        </button>
        <button
          data-ui-hint="" aria-description={t('선택한 추와 대칭인 위치에 점선 추 놓기')}
          aria-label={t('대칭 위치에 추 놓기')}
          disabled={!pos.angle}
          onClick={() => {
            finish()
            place(-pos.angle)
          }}
        >
          <FlipHorizontal2 />
          <span>{t('대칭')}</span>
        </button>
        <button
          data-ui-hint="" aria-description={t('양 끝의 추 사이에 원호 그리기')}
          aria-label={t('원호 궤적 전환')}
          disabled={!m.arc && !m.positions.some((q) => q.angle !== pos.angle)}
          aria-pressed={!!m.arc}
          onClick={() => {
            finish()
            editPart(m.arc ? 'pivot' : 'arc', traceSwing(m))
          }}
        >
          <Spline />
          <span>{t('궤적')}</span>
        </button>
        <button
          data-ui-hint="" aria-description={t('선택한 추의 실 길이 표기')}
          aria-label={t('실 길이 표기 전환')}
          aria-pressed={!!pos.measure}
          onClick={() => toggleDetail('measure')}
        >
          <Ruler />
          <span>{t('길이')}</span>
        </button>
        <button
          data-ui-hint="" aria-description={t('수직선과 실 사이의 각도')}
          aria-label={t('추 각도 표기 전환')}
          disabled={!pos.angle && !pos.angleMark}
          aria-pressed={!!pos.angleMark}
          onClick={() => toggleDetail('angleMark')}
        >
          <ChartNoAxesCombined />
          <span>{t('각도')}</span>
        </button>
        {mode && (
          <button className="plot-submit" aria-label={t('진자 배치 완료')} data-ui-hint="" aria-description={t('배치 마치기')} onClick={finish}>
            <Check />
          </button>
        )}
      </div>
      {mode && (
        <div className="plot-ink-row plot-style">
          <small>{t('방향 클릭 · Shift 15°씩 · Ctrl/⌘ 정밀 배치 · Alt 연속 배치 · 우클릭 완료')}</small>
        </div>
      )}
    </div>
  )
  const guides = active && origin && m && (
    <g className="plot-ink-guide" pointerEvents="none">
      <g
        transform={`translate(${origin.x * z} ${origin.y * z}) scale(${z})`}
        stroke="#0d99ff"
        strokeWidth={1.45 / z}
        fill="none"
      >
        <circle r={m.length} strokeDasharray={`${3 / z} ${3 / z}`} opacity={0.65} />
        <circle r={3.5 / z} fill="white" />
        {ghost && (
          <>
            <line x2={ghost.x} y2={ghost.y} strokeDasharray={mode === 'ghost' ? '4 3' : undefined} />
            <circle
              cx={ghost.x}
              cy={ghost.y}
              r={m.radius}
              fill="white"
              strokeDasharray={mode === 'ghost' ? '4 3' : undefined}
            />
          </>
        )}
      </g>
      {ghost && (
        <Badge
          x={(origin.x + ghost.x) * z}
          y={(origin.y + ghost.y - m.radius) * z - 25}
          text={round(ghost.angle) + '°'}
        />
      )}
    </g>
  )
  return { active, bar, start, track, finish, leave, guides }
}
