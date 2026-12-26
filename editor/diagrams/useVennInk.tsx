import { t } from '../../src/i18n/index'
import { useId, useMemo, type PointerEvent } from 'react'
import { Check, Eraser, Frame, LetterText, Slash, Grid2X2, Orbit } from 'lucide-react'
import { node, type Document } from '../model'
import { Badge } from '../canvas/GripPrimitives'
import { useLayerOrigin } from '../canvas/useLayerOrigin'
import { usePlacement } from '../canvas/usePlacement'
import { paintRegion, arrangeSets, type VennInk } from '../../src/diagrams/venn-edit'
import { membersAt, encloseSets } from '../../src/diagrams/venn-universe'
import { areaPaths } from './venn-paths'
import type { SetDiagramMark } from '../../src/types'

type Props = {
  doc: Document
  id: string
  svg: SVGSVGElement
  z: number
  enabled: boolean
  editPart: (key: string, m: SetDiagramMark) => void
  select: (id: string, focus?: string) => void
}
type Press = PointerEvent<HTMLDivElement>
type Target = { members: string[]; x: number; y: number; ink: VennInk }
const tools = [
  ['right', t('오른쪽 빗금'), t('빗금'), Slash],
  ['left', t('왼쪽 빗금'), t('반대'), Slash],
  ['cross', t('교차 빗금'), t('교차'), Grid2X2],
  ['label', t('영역에 기호 넣기'), t('기호'), LetterText],
  ['erase', t('영역 빗금 지우기'), t('지우기'), Eraser],
] as const
export function useVennInk({ doc, id, svg, z, enabled, editPart, select }: Props) {
  const mark = id && enabled ? node(doc, id) : undefined
  const m = mark?.type === 'setDiagram' ? (mark as SetDiagramMark) : undefined
  const at = useMemo(() => (m ? { x: m.x ?? 0, y: m.y ?? 0 } : undefined), [m])
  const origin = useLayerOrigin(at, id, svg, z)
  const { active, mode, choose, leave, finish, ghost, preview } = usePlacement<VennInk, Target>(id, !!m)
  function target(e: Press): Target | undefined {
    if (!m || !mode || !origin) return
    const rect = svg.getBoundingClientRect()
    const x = (e.clientX - rect.left) / z - origin.x,
      y = (e.clientY - rect.top) / z - origin.y
    const members = membersAt(m, { x, y })
    const ink = e.altKey
      ? 'erase'
      : e.ctrlKey || e.metaKey
        ? 'label'
        : e.shiftKey
          ? mode === 'left'
            ? 'right'
            : 'left'
          : mode
    return members && { x, y, members, ink }
  }
  function track(e: Press) {
    preview(target(e))
  }
  function start(e: Press) {
    if (!m || !mode || !origin) return
    track(e)
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, e: Press) => track(e),
      finish: (_: number, __: number, e: Press) => {
        leave()
        const a = target(e)
        if (!a) return
        const painted = paintRegion(m, a.members, a.ink)
        if (painted) editPart(painted.key, painted.next)
      },
    }
  }
  const bar = m && (
    <div
      className="float plot-ink venn-ink"
      role="group"
      aria-label={t('집합 영역 편집')}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row">
        {tools.map(([key, name, title, Icon]) => (
          <button
            key={key}
            data-ui-hint="" aria-description={t('{0} · Shift 방향 전환 · Ctrl/⌘ 기호 · Alt 지우기', name)}
            aria-label={name}
            aria-pressed={mode === key}
            onClick={() => {
              leave()
              choose(mode === key ? undefined : key)
            }}
          >
            <Icon
              style={{ transform: key === 'left' ? 'scaleX(-1)' : key === 'cross' ? 'rotate(45deg)' : undefined }}
            />
            <span>{title}</span>
          </button>
        ))}
        <i />
        <button
          data-ui-hint="" aria-description={t('전체집합 테두리 추가 또는 선택')}
          aria-label={t('전체집합 테두리 설정')}
          onClick={() => {
            finish()
            if (m.universe) select(id, 'universe')
            else editPart('universe', { ...m, universe: encloseSets(m) })
          }}
        >
          <Frame />
          <span>{t('전체집합')}</span>
        </button>
        {m.sets.length > 1 && (
          <button
            data-ui-hint="" aria-description={t('집합을 같은 크기의 원으로 고르게 배치')}
            aria-label={t('집합 고르게 배치')}
            onClick={() => {
              finish()
              editPart('diagram', arrangeSets(m))
            }}
          >
            <Orbit />
            <span>{t('정렬')}</span>
          </button>
        )}
        {active && (
          <button
            className="plot-submit"
            aria-label={t('영역 편집 완료')}
            data-ui-hint="" aria-description={t('완료 · Esc 또는 우클릭')}
            onClick={finish}
          >
            <Check />
            <span>{t('완료')}</span>
          </button>
        )}
      </div>
      {active && <small>{t('영역 클릭 · Shift 반대 방향 · Ctrl/⌘ 기호 · Alt 지우기')}</small>}
    </div>
  )
  const guides = active && m && ghost && origin && (
    <g transform={'translate(' + [origin.x * z, origin.y * z] + ')'} pointerEvents="none">
      <Preview m={m} ghost={ghost} z={z} />
      <Badge
        x={ghost.x * z}
        y={ghost.y * z - 26}
        text={
          (ghost.members.join(' ∩ ') || t('어느 집합에도 속하지 않음')) +
          ' · ' +
          tools.find(([key]) => key === ghost.ink)?.[2]
        }
      />
    </g>
  )
  return { active, bar, guides, leave, finish, start, track }
}

function Preview({ m, ghost, z }: { m: SetDiagramMark; ghost: Target; z: number }) {
  const key = useId()
  const { bounds, clips } = areaPaths(m, ghost.members, { x: 0, y: 0 })
  const { ink } = ghost
  const color = ink === 'erase' ? '#e45e49' : '#0d99ff'
  const show = ink !== 'label' && ink !== 'erase'
  const step = Math.max(2, m.hatchStep ?? 7)
  let fill = (
    <>
      <path d={bounds} fill={color} fillOpacity={0.2} />
      {show && <path d={bounds} fill={'url(#' + key + ')'} />}
    </>
  )
  for (let i = 0; i < clips.length; i++) fill = <g clipPath={'url(#' + key + '-' + i + ')'}>{fill}</g>
  return (
    <g transform={'scale(' + z + ')'}>
      <defs>
        {clips.map((d, i) => (
          <clipPath key={i} id={key + '-' + i}>
            <path d={d} clipRule="evenodd" />
          </clipPath>
        ))}
        <pattern id={key} width={step} height={step} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path
            d={(ink !== 'left' ? 'M0 0V' + step : '') + (ink !== 'right' ? 'M0 0H' + step : '')}
            stroke={color}
            strokeWidth={2 / z}
          />
        </pattern>
      </defs>
      {fill}
    </g>
  )
}
