import { t } from '../../src/i18n/index'
import { useMemo, useState } from 'react'
import { Link2, Move, MoveHorizontal, MoveVertical, Unlink2, X } from 'lucide-react'
import {
  coordinateLinks,
  linkCoordinates,
  linkableAxes,
  releaseCoordinates,
  type LinkAxis,
} from '../../src/math/coordinate-links'
import type { Source } from '../../src/math/source'
import { DropdownMenuItem } from '../components/ui/dropdown-menu'
import type { ConstructionProps } from './PointConstruction'
import { PointPanelHeader } from './PointPanelHeader'
import { useMathProposal } from './useMathProposal'
import './coordinate-links.css'

type Selection = { selected: string[]; source: Source }
type Props = Selection & ConstructionProps & { close: () => void }

export function ReleaseLinks({
  source,
  selected,
  apply,
}: Selection & { apply: (dsl: string, ids: string[]) => void }) {
  const links = coordinateLinks(source).filter((l) => selected.some((id) => l.offsets.has(id)))
  return (
    <>
      {links.map((link) => {
        const ids = [...link.offsets.keys()]
        const name = t('{0} {1} 연결 해제', ids.join(' · '), link.axis.toUpperCase())
        return (
          <DropdownMenuItem
            key={link.name}
            aria-label={name}
            data-ui-hint=""
            onSelect={() => apply(releaseCoordinates(source, link.name), ids)}
          >
            <Unlink2 aria-hidden />
            <span>{name}</span>
          </DropdownMenuItem>
        )
      })}
    </>
  )
}

const options = [
  { key: 'x', icon: MoveHorizontal, label: t('X 가로') },
  { key: 'y', icon: MoveVertical, label: t('Y 세로') },
  { key: 'xy', icon: Move, label: t('둘 다') },
] as const

export function CoordinateLinker({ source, selected, preview, mark, apply, close }: Props) {
  const eligible = linkableAxes(source, selected)
  const [axis, choose] = useState<LinkAxis>(eligible[0])
  const [reference, pick] = useState(selected[0])
  const [snap, toggle] = useState(false)
  const align = snap && axis !== 'xy'
  const { edit, problem } = useMemo(() => {
    try {
      const ids = [reference, ...selected.filter((v) => v !== reference)]
      return { edit: { dsl: linkCoordinates(source, ids, axis, align), ids: selected } }
    } catch (e) {
      return { problem: (e as Error).message }
    }
  }, [source, selected, axis, reference, align])
  const { next, pending, error } = useMathProposal(
    mark,
    edit,
    preview,
    t('이 위치로 정렬할 수 없어요. 기준점이나 축을 바꿔 보세요.'),
  )
  const axisName = axis.toUpperCase()
  const issue = problem || error
  const description =
    axis === 'xy'
      ? t('한 점을 끌면 다른 점도 같은 거리와 방향으로 움직입니다.')
      : axis === 'x'
        ? t('가로로 함께 움직이고 세로 위치는 따로 조절합니다.')
        : t('세로로 함께 움직이고 가로 위치는 따로 조절합니다.')
  return (
    <form
      className="mc-link-form"
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault()
        if (!next) return
        close()
        apply(next)
      }}
    >
      <PointPanelHeader>
        <strong>{t('좌표 연결')}</strong>
        <small data-ui-hint={selected.join(' · ')}>{selected.join(' · ')}</small>
        <button type="button" data-ui-hint="" aria-description={t('닫기 (Esc)')} aria-label={t('좌표 연결 닫기')} onClick={close}>
          <X />
        </button>
      </PointPanelHeader>
      <div role="group" className="mc-link-axes" aria-label={t('함께 움직일 축')}>
        {options.map(({ key, label, icon: Icon }) => (
          <button
            type="button"
            key={key}
            aria-pressed={key === axis}
            disabled={key === 'xy' ? eligible.length !== 2 : !eligible.includes(key)}
            onClick={() => choose(key)}
          >
            <Icon aria-hidden />
            {label}
          </button>
        ))}
      </div>
      {axis !== 'xy' && (
        <div className="mc-entry-mode" role="group" aria-label={t('초기 배치')}>
          <button type="button" aria-pressed={!align} onClick={() => toggle(false)}>
            {t('간격 유지')}
          </button>
          <button type="button" aria-pressed={align} onClick={() => toggle(true)}>
            {t('같은 {0}로 정렬', axisName)}
          </button>
        </div>
      )}
      {align && (
        <div className="mc-point-order" role="group" aria-label={t('정렬 기준점')}>
          <span>{t('기준점')}</span>
          <div>
            {selected.map((id) => (
              <button key={id} type="button" aria-pressed={id === reference} onClick={() => pick(id)}>
                {id}
              </button>
            ))}
          </div>
        </div>
      )}
      <p role="status" className="mc-position-info" data-alert={!!issue}>
        {issue || (pending ? t('미리보기 준비 중…') : description)}
      </p>
      <footer>
        <button type="button" onClick={close}>
          {t('취소')}
        </button>
        <button type="submit" className="mc-position-apply" disabled={!next}>
          <Link2 aria-hidden />
          {t('연결하기')}
        </button>
      </footer>
    </form>
  )
}
