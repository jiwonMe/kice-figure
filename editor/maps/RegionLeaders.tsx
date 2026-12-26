import { t as tr } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import {
  junctionOwner,
  joinLeaders,
  unjoinLeaders,
  canJoinLeaders,
  oneJunction,
} from '../../src/maps/map-junction'
import { Type, GitFork, MoveUpRight, CornerUpRight } from 'lucide-react'
import { Toggle } from './MapInputs'
import { bareLeader, extent, leaderJoint } from '../../src/maps/map-leader'
import { landings } from '../../src/maps/map-landings'
import { changeLabels } from '../../src/maps/map-labels'
import { mapRound } from '../../src/maps/map-edit'
import type { MapRegion } from '../../src/maps/map-regions'
import type { Studio } from './useMapStudio'

type Mode = NonNullable<MapRegion['leaderStyle']>

export function setLeader(s: Studio, mode: Mode) {
  const { m, regions } = s
  s.change(
    changeLabels(m, regions, (id) => {
      const q = s.byId.get(id)
      if (!q || q.row.card) return {}
      const label = q.row.label || s.title(id)
      const row = {
        ...q.row,
        label,
        leader: true,
        leaderStyle: mode,
        leaderRun: undefined,
        leaderOnly: mode === 'fork' ? q.row.leaderOnly : undefined,
      }
      if (mode === 'straight' || leaderJoint(row, q, q.size)) return row
      const { width } = extent(label, q.size, row)
      if (mode === 'fork') {
        const path = s.paths.find((p) => p.id === id)?.d
        if (path) {
          const targets = landings(path, row.leaderTips).slice(0, row.leaderCount ?? 2)
          if (targets.length > 1) {
            const meanY = targets.reduce((total, c) => total + c.y, 0) / targets.length
            const a = Math.min(...targets.map((t) => t.x))
            const b = Math.max(...targets.map((t) => t.x))
            const side = q.x <= m.width / 2 ? -1 : 1
            const dir =
              side < 0 && a < width + q.size && m.width - b > width + q.size
                ? 1
                : side > 0 && m.width - b < width + q.size && a > width + q.size
                  ? -1
                  : side
            const center = (dir < 0 ? a : b) + dir * (width * 0.5 + q.size * 1.75)
            const x = Math.min(m.width - width / 2 - 2, Math.max(width / 2 + 2, center))
            return { ...row, dx: mapRound(x - q.x), dy: mapRound(meanY - q.y) }
          }
        }
      }
      const sign = q.x > m.width / 2 ? -1 : 1
      const dx = mapRound(sign * (width / 2 + 1.55 * q.size))
      return { ...row, dx, dy: mode === 'elbow' ? mapRound((q.y > m.height / 2 ? -1 : 1) * q.size * 1.5) : 0 }
    }),
  )
}
export function branches(s: Studio, id: string) {
  const path = s.paths.find((p) => p.id === id)?.d
  return path ? landings(path).length : 0
}

export function junctionAction(s: Studio) {
  const { byId, ids, m, items } = s
  if (oneJunction(byId, ids)) return { title: tr('모은 지시선 해제'), run: () => s.change(unjoinLeaders(m, ids)) }
  if (!canJoinLeaders(byId, ids)) return
  return {
    title: tr('지시선 한곳에 모으기'),
    run: () => {
      s.change(joinLeaders(m, items, ids))
      s.setTool('select')
      s.notify(tr('연결점을 더블클릭해 공통 기호를 넣으세요. Shift는 방향 고정, Alt는 한 갈래만 분리합니다.'))
    },
  }
}
export function JoinLeaders({ s }: { s: Studio }) {
  const action = junctionAction(s)
  const owner = s.ids.length && oneJunction(s.byId, s.ids) ? junctionOwner(s.byId, s.ids[0]) : undefined
  if (!action && !owner) return null
  return (
    <>
      {owner && (
        <div className="ms-row">
          <button
            type="button"
            className="ms-field"
            onClick={() => {
              s.setTool('select')
              s.edit('hub:' + owner.id)
            }}
          >
            <Type />
            {owner.row.leaderHub?.label ? tr('공통 기호 편집') : tr('공통 기호 넣기')}
          </button>
        </div>
      )}
      {action && (
        <div className="ms-row">
          <button type="button" className="ms-field" onClick={action.run}>
            <GitFork />
            {action.title}
          </button>
        </div>
      )}
    </>
  )
}

export function RegionLeaders({ s }: { s: Studio }) {
  const { m, regions: ids } = s
  const row = s.byId.get(ids[0])?.row
  if (!ids.length || s.points.length || !row || row.card) return null
  const count = ids.length === 1 ? branches(s, ids[0]) : 6
  const lines = (row.label ?? '').split('\n')
  const showLines = lines.length > 1 && ids.every((id) => (s.label(id) ?? '').split('\n').length === lines.length)
  const current = row.leaderStyle ?? 'straight'
  const mode = ids.every((id) => (s.byId.get(id)?.row.leaderStyle ?? 'straight') === current) ? current : undefined
  return (
    <>
      <div className="ms-row">
        {(
          [
            ['straight', tr('직선'), MoveUpRight],
            ['elbow', tr('꺾은선'), CornerUpRight],
            ['fork', tr('갈래'), GitFork],
          ] as const
        ).map(([key, name, Icon]) => (
          <button
            type="button"
            className="ms-field"
            key={key}
            aria-label={tr('{0} 지시선', name)}
            aria-pressed={mode === key}
            disabled={key === 'fork' && count < 2}
            data-ui-hint="" aria-description={
              key === 'fork'
                ? count < 2
                  ? tr('떨어진 구역이 보일 때 사용할 수 있습니다')
                  : tr('떨어진 구역에 하나의 기호를 연결합니다')
                : tr('{0} 지시선', name)
            }
            onClick={() => setLeader(s, key)}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      {mode === 'fork' && (
        <Toggle
          checked={!!bareLeader(row)}
          change={(leaderOnly) =>
            s.change(
              changeLabels(m, ids, (id) => {
                const q = s.byId.get(id)
                if (!q) return {}
                const joint = leaderJoint(q.row, q, q.size)
                return leaderOnly
                  ? {
                      leaderOnly,
                      leaderRun: undefined,
                      ...(joint && { dx: mapRound(joint.elbow.x - q.x), dy: mapRound(joint.elbow.y - q.y) }),
                    }
                  : { leaderOnly: false, label: q.row.label || s.title(id) }
              }),
            )
          }
        >
          {tr('글자 없이 갈래만')}
        </Toggle>
      )}
      {showLines && !bareLeader(row) && (
        <label className="ms-row">
          <span>{tr('연결할 줄')}</span>
          <SearchSelect
            aria-label={tr('지시선을 연결할 줄')}
            value={row.leaderLine && lines[row.leaderLine - 1]?.trim() ? row.leaderLine : 0}
            onValueChange={(next) => {
              const leaderLine = Number(next) || undefined
              s.change(changeLabels(m, ids, () => ({ leaderLine })))
            }}
          >
            <option value={0}>{tr('전체 기호')}</option>
            {lines.map(
              (line, i) =>
                line.trim() && (
                  <option key={i} value={i + 1}>
                    {tr('{0}행 · {1}', i + 1, line.slice(0, 18))}
                  </option>
                ),
            )}
          </SearchSelect>
        </label>
      )}
      {mode === 'fork' && (
        <div className="ms-row">
          <SearchSelect
            aria-label={tr('지시선 갈래 수')}
            value={Math.min(Math.max(1, count), row.leaderCount ?? 2)}
            disabled={count < 2}
            onValueChange={(next) => {
              const n = +next
              s.change(changeLabels(m, ids, () => ({ leaderCount: n })))
            }}
          >
            {Array.from({ length: Math.max(1, count) }, (_, k) => (
              <option key={k} value={k + 1}>
                {k === 0 ? tr('가장 큰 구역 한 곳') : tr('큰 구역 {0}곳', (k + 1))}
              </option>
            ))}
          </SearchSelect>
          <small>{count < 2 ? tr('도곽 안에 한 곳만 보입니다.') : tr('끝점을 끌어 구역 안에서 이동합니다.')}</small>
        </div>
      )}
      {ids.some((id) => s.byId.get(id)?.row.leaderTips?.some(Boolean)) && (
        <button
          className="ms-field"
          onClick={() => s.change(changeLabels(m, ids, () => ({ leaderTips: undefined })))}
        >
          {tr('끝점 자동 배치')}
        </button>
      )}
      {mode !== 'fork' && !row.radius && row.leader && <small>{tr('파란 십자를 끌어 선 끝을 이동 · Alt 자동')}</small>}
      {bareLeader(row) ? (
        <small>{tr('파란 연결점을 끌어 이동 · Shift 축 고정 · 더블클릭해 기호 추가')}</small>
      ) : (
        (mode === 'fork' || mode === 'elbow') && <small>{tr('파란 연결점을 끌어 위치 조절 · Shift ¼씩 · Alt 자동')}</small>
      )}
    </>
  )
}

export function LeaderTip({ studio = false }: { studio?: boolean }) {
  return (
    <>
      <circle className={studio ? undefined : 'handle-target'} r={8.5} fill="transparent" pointerEvents="all" />
      <g pointerEvents="none" stroke="#0d99ff" strokeWidth={1.4} fill="white">
        <circle r={4.3} />
        <circle r={1.4} fill="#0d99ff" stroke="none" />
        <path d="M0 -6.7V-4.3M0 4.3V6.7M4.3 0H6.7M-4.3 0H-6.7" />
      </g>
    </>
  )
}
export function LeaderGrip({
  arms,
  angle = 0,
  studio = false,
  fork = false,
}: {
  angle?: number
  arms?: number[]
  studio?: boolean
  fork?: boolean
}) {
  return (
    <g transform={'rotate(' + (arms ? 0 : angle) + ')'}>
      <circle className={studio ? undefined : 'handle-target'} r={10} fill="transparent" pointerEvents="all" />
      <g pointerEvents="none" stroke="#0d99ff" strokeWidth={1.5} fill="none" strokeLinecap="round">
        {arms ? (
          arms.map((a, k) => <path key={k} transform={'rotate(' + a + ')'} d="M0 0H12" />)
        ) : (
          <path d={fork ? 'M-9 0H0L7-5M0 0L7 5' : 'M-9 0H0L6-6'} />
        )}
        <circle r={arms ? 5 : 3.6} fill="white" />
        {arms && <circle r={1.4} fill="#0d99ff" stroke="none" />}
      </g>
    </g>
  )
}
