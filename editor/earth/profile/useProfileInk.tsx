import { t } from '../../../src/i18n/index'
import { useEffect, useState, type MouseEvent, type PointerEvent } from 'react'
import {
  MousePointer2,
  MapPinPlus,
  ListPlus,
  Wind,
  ArrowLeftRight,
  Check,
  ArrowUpDown,
  AlignVerticalJustifyCenter,
  AlignHorizontalSpaceAround,
  Spline,
  MoveUpRight,
} from 'lucide-react'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { curvePath } from '../../../src/graphics/cubic'
import { polyline } from '../../../src/graphics/projected'
import { maxSites, maxLevels, type TerrainProfileMark as Profile } from '../../../src/earth/profile/types'
import {
  profileKnots,
  profileGeometry,
  dragHeight,
  clamp,
  elevationAt,
  levelY,
} from '../../../src/earth/profile/geometry'
import { addLevel, snapHeight } from '../../../src/earth/profile/edit'
import { insertSite, cutAt, selectedSites, matchHeights, spaceSites } from '../../../src/earth/profile/actions'
import { paintWind } from '../../../src/earth/profile/wind-edit'
import {
  levelKey,
  windKey,
  profilePart,
  toggleWind,
  shapeSlope,
  toggleMeasure,
  type ProfileEdit,
} from '../../../src/earth/profile/parts'
import { useLayerOrigin } from '../../canvas/useLayerOrigin'
import type { Handle } from '../../canvas/gizmo'
import { Badge } from '../../canvas/GripPrimitives'

type Mouse = MouseEvent<HTMLDivElement>
type Press = PointerEvent<HTMLDivElement>
type Mode = 'plant' | 'level' | 'wind'
type Ghost = { p: Point; text: string; d?: string; tip?: { q: Point; angle: number }; x?: number }
type Options = {
  m?: Profile
  keys: string[]
  svg: SVGSVGElement
  z: number
  id: string
  warn: (s: string) => void
  edit: (e: ProfileEdit) => void
}
const help = {
  plant: t('원하는 높이를 클릭 · Shift 연속 배치 · Alt 이름 없이 추가'),
  level: t('지점을 누르면 연결 · 빈 곳을 누르면 고정 · Shift 연속 배치'),
  wind: t('비탈을 따라 드래그 · 겹치는 화살표만 교체 · Shift 계속 그리기'),
}

export function useProfileInk({ m, keys, svg, z, id, warn, edit }: Options) {
  const origin = useLayerOrigin(m, id, svg, z)
  const [mode, setMode] = useState<Mode>()
  const [ghost, show] = useState<Ghost>()
  const active = !!m && !!mode
  const leave = () => show(undefined)
  function finish() {
    leave()
    setMode(undefined)
  }
  useEffect(() => {
    finish()
  }, [id, !!m])
  useEffect(() => {
    if (!active) return
    function key(e: KeyboardEvent) {
      if (e.target instanceof Element && e.target.closest('[role=combobox],[data-select-popup]')) return
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        finish()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [active])
  function at(e: Mouse) {
    if (!origin) return
    const r = svg.getBoundingClientRect()
    return { x: (e.clientX - r.left) / z - origin.x, y: (e.clientY - r.top) / z - origin.y }
  }
  function split(e: Mouse, handle?: Handle) {
    if (!m || !handle) return
    const p = profilePart(m, handle.focus)
    if (p?.kind !== 'slope') return
    const next = cutAt(m, p.i, at(e))
    if (next) edit(next)
    else warn(t('두 지점 사이의 빈 곳을 더블클릭하세요.'))
    return true
  }
  function locate(e: Press, start?: Point): { ghost: Ghost; result?: ProfileEdit } | undefined {
    const q = at(e)
    if (!m || !q || !mode) return
    if (mode === 'wind') {
      const painted = start && paintWind(m, start, q)
      if (!painted) return { ghost: { p: q, text: start ? t('조금 더 길게 끌기') : t('바람 시작점') } }
      const { next, index, flow: f } = painted
      const a = f.line[f.line.length - 2]
      return {
        ghost: {
          p: q,
          d: polyline(...f.line),
          text: t('바람  {0}', Math.round(f.to - f.from)) + ' px',
          tip: { q: f.tip, angle: (Math.atan2(f.tip.y - a.y, f.tip.x - a.x) * 180) / Math.PI },
        },
        result: { next, key: windKey(index) },
      }
    }
    const free = e.metaKey || e.ctrlKey
    const value = clamp(elevationAt(m, q.y), m.datum ?? 0, m.ceiling)
    const h = free ? value : snapHeight(m, [], dragHeight(m, value), 5 / z)
    const y = levelY(m, h),
      x = clamp(q.x, 0, m.width)
    const p = { x, y },
      text = t('고도 {0}', +h.toFixed(3))
    if (mode === 'level') {
      const i = free ? -1 : profileKnots(m).findIndex((k) => Math.hypot(k.x - q.x, k.y - q.y) < 12 / z)
      const site = m.points[i]
      const next = addLevel(m, site?.id ?? h)
      if (next === m) return { ghost: { p, text: site ? t('이미 연결된 지점') : t('고도선 수 한도') } }
      const j = next.levels!.length - 1
      const level = profileGeometry(next).levels[j]
      return {
        ghost: {
          p: { x: site ? level.x : x, y: level.y },
          x: level.x,
          text: site ? site.id + t(' 지점에 연결') : text,
        },
        result: { next, key: levelKey(j) },
      }
    }
    const close = m.points.some((a) => Math.abs(a.at * m.width - x) * z < 3)
    const result = close ? undefined : insertSite(m, p, !e.altKey)
    return {
      ghost: {
        p,
        text: result ? text : t('옆으로 조금 이동'),
        d: result ? curvePath(profileKnots(result.next)) : undefined,
        x: m.width,
      },
      result,
    }
  }
  function start(e: Press) {
    const a = at(e)
    if (!a || !m || !mode) return
    show(locate(e)?.ghost)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, q: Press) => show(locate(q, a)?.ghost),
      finish: (_: number, __: number, q: Press) => {
        const set = locate(q, a)
        leave()
        if (!set?.result) {
          warn(
            mode === 'wind'
              ? t('지표를 따라 화살표를 더 길게 끌어 주세요.')
              : (set?.ghost.text ?? t('단면 안에 위치를 지정하세요.')),
          )
          return
        }
        edit(set.result)
        if (!q.shiftKey) finish()
      },
    }
  }
  const part = m && keys.length === 1 ? profilePart(m, keys[0]) : undefined
  const points = m ? selectedSites(m, keys) : []
  const choose = (key: Mode) => {
    leave()
    setMode(mode === key ? undefined : key)
  }
  const bar = m && (
    <div
      className="float plot-ink profile-ink"
      role="group"
      aria-label={t('지형 단면 도구')}
      data-slot="plot-ink"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row">
        <button aria-label={t('단면 선택')} aria-pressed={!active} data-ui-hint="" aria-description={t('선택 · Esc')} onClick={finish}>
          <MousePointer2 />
        </button>
        <i />
        <button
          disabled={m.points.length >= maxSites}
          aria-label={t('지점 찍기')}
          aria-pressed={mode === 'plant'}
          data-ui-hint="" aria-description={help.plant}
          onClick={() => choose('plant')}
        >
          <MapPinPlus />
          <span>{t('지점')}</span>
        </button>
        <button
          disabled={(m.levels?.length ?? 0) >= maxLevels}
          aria-label={t('고도선 그리기')}
          aria-pressed={mode === 'level'}
          data-ui-hint="" aria-description={help.level}
          onClick={() => choose('level')}
        >
          <ListPlus />
          <span>{t('고도선')}</span>
        </button>
        <button
          aria-label={t('바람 그리기')}
          aria-pressed={mode === 'wind'}
          data-ui-hint="" aria-description={help.wind}
          onClick={() => choose('wind')}
        >
          <Wind />
          <span>{t('바람')}</span>
        </button>
        {active ? (
          <button className="plot-submit" onClick={finish} data-ui-hint="" aria-description={t('완료 · Enter')}>
            <Check />
            {t('완료')}
          </button>
        ) : (
          <>
            {m.wind && (
              <button aria-label={t('풍향 반전')} data-ui-hint="" onClick={() => edit({ next: toggleWind(m), keys })}>
                <ArrowLeftRight />
              </button>
            )}
            {part?.kind === 'slope' && (
              <>
                <i />
                <button
                  aria-label={t('비탈을 직선으로')}
                  data-ui-hint="" aria-description={t('직선으로 잇기')}
                  onClick={() => edit({ next: shapeSlope(m, part.i, true), keys })}
                >
                  <MoveUpRight />
                </button>
                <button
                  aria-label={t('비탈을 곡선으로')}
                  data-ui-hint="" aria-description={t('부드러운 곡선으로 잇기')}
                  onClick={() => edit({ next: shapeSlope(m, part.i, false), keys })}
                >
                  <Spline />
                </button>
              </>
            )}
            {points.length > 0 && (
              <>
                <i />
                <button
                  disabled={points.every((i) => m.points[i].elevation <= (m.datum ?? 0))}
                  aria-label={t('높이 치수선')}
                  aria-pressed={points.every((i) => m.points[i].measure?.kind === 'dimension')}
                  data-ui-hint="" aria-description={t('선택한 지점의 높이 표시')}
                  onClick={() => edit({ next: toggleMeasure(m, points, 'dimension'), keys })}
                >
                  <ArrowUpDown />
                </button>
                {points.length > 1 && (
                  <button
                    aria-label={t('고도 맞추기')}
                    data-ui-hint="" aria-description={t('마지막으로 선택한 지점에 고도 맞추기')}
                    onClick={() => edit({ next: matchHeights(m, points), keys })}
                  >
                    <AlignVerticalJustifyCenter />
                  </button>
                )}
                {points.length > 2 && (
                  <button
                    disabled={spaceSites(m, points) === m}
                    aria-label={t('가로 간격 맞추기')}
                    data-ui-hint="" aria-description={t('가로 간격 같게')}
                    onClick={() => edit({ next: spaceSites(m, points), keys })}
                  >
                    <AlignHorizontalSpaceAround />
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
      {mode && <p className="plot-hint">{help[mode]}</p>}
    </div>
  )
  const empty =
    m &&
    origin &&
    !m.levels?.length &&
    !m.wind &&
    m.points.length === 2 &&
    m.points.every((p) => !p.label && p.elevation === (m.datum ?? 0))
  const bounds = m && origin && (empty || mode === 'plant' || mode === 'level') && (
    <g pointerEvents="none" transform={'translate(' + origin.x * z + ' ' + origin.y * z + ')'}>
      <path
        d={'M0 ' + m.height * z + 'V0H' + m.width * z + 'V' + m.height * z}
        stroke="#0d99ff"
        strokeOpacity=".52"
        strokeWidth="1"
        fill="none"
        strokeDasharray="4 4"
      />
      <text x={6} y={-6} fontSize="11" fill="#0786de">
        {t('고도 {0}', m.ceiling)}
      </text>
      {empty && !active && m.width * z > 180 && m.height * z > 68 && (
        <g transform={'translate(' + (m.width * z) / 2 + ' ' + (m.height * z) / 2 + ')'}>
          <path d="M-22 1 C-11 1 -10 -15 0 -15 S10 1 22 1" fill="none" stroke="#0d99ff" strokeWidth={1.25} />
          <circle cx="0" cy="-15" r="3" fill="#fff" stroke="#0d99ff" strokeWidth={1.3} />
          <text textAnchor="middle" y="22" fontSize="12" fill="#41627a">
            {t('지점 도구로 첫 봉우리를 찍으세요')}
          </text>
        </g>
      )}
    </g>
  )
  const draft = active && ghost && origin && (
    <g pointerEvents="none">
      <g transform={'translate(' + origin.x * z + ' ' + origin.y * z + ')'} stroke="#0d99ff" fill="none">
        {ghost.d && (
          <path d={ghost.d} transform={'scale(' + z + ')'} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
        )}
        {ghost.x !== undefined && (
          <line x2={ghost.x * z} y1={ghost.p.y * z} y2={ghost.p.y * z} strokeDasharray="3 3" />
        )}
        {ghost.tip ? (
          <path
            d="M0 0L-9 -4 -7 0 -9 4Z"
            fill="#0d99ff"
            transform={
              'translate(' + ghost.tip.q.x * z + ' ' + ghost.tip.q.y * z + ')rotate(' + ghost.tip.angle + ')'
            }
          />
        ) : (
          <circle r={4.5} fill="white" strokeWidth={1.6} cx={ghost.p.x * z} cy={ghost.p.y * z} />
        )}
      </g>
      <Badge text={ghost.text} x={(origin.x + ghost.p.x) * z} y={(origin.y + ghost.p.y) * z - 24} />
    </g>
  )
  const guides = (
    <>
      {bounds}
      {draft}
    </>
  )
  return { bar, active, at, start, finish, leave, track: (e: Press) => show(locate(e)?.ghost), split, guides }
}
