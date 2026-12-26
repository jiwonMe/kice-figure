import { t } from '../../../src/i18n/index'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Check, LockKeyhole, LockKeyholeOpen, Move, Search, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import type { Source } from '../../../src/math/source'
import type { MathDiagramMark } from '../../../src/math/types'
import type { Drive } from '../../../src/math/motion/inputs'
import { heldPoints, maxHeld, setHold } from '../../../src/math/motion/hold'
import { kindTitle } from '../../../src/math/edit'
import { PointPanelHeader } from '../PointPanelHeader'
import { Direction } from '../DriveOptions'
import { studyMath, type Output } from '../math-runtime'
import { diagramMotions } from '../usePointMotions'
import type { HoldPreview } from './HoldOverlay'
import './holds.css'

export type ShowHold = (preview?: HoldPreview) => void
type Props = {
  selected: string[]
  source: Source
  output: Output
  mark: MathDiagramMark
  open: boolean
  set: (on: boolean) => void
  active?: boolean
  side: 'top' | 'bottom' | 'left' | 'right'
  align: 'start' | 'center' | 'end'
  offset: number
  show: ShowHold
  apply: (dsl: string, id: string) => void
}
export type HoldTools = Pick<Props, 'show' | 'apply'>
export function HoldAction(props: Props) {
  const { open, set, side, align, offset, active } = props
  const label = active ? t('고정할 점 변경') : t('다른 점 고정')
  return (
    <Popover.Root open={open} onOpenChange={set}>
      <Popover.Trigger asChild>
        <button
          className="mc-position-button mc-hold-toggle"
          type="button"
          data-ui-hint="" aria-description={t('{0} · 한 점을 끌 때 다른 점은 제자리에 둡니다', label)}
          aria-label={label}
          aria-pressed={!!active}
        >
          {active ? <LockKeyhole /> : <LockKeyholeOpen />}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="mc-position-panel mc-hold-panel"
          aria-label={t('다른 점 고정')}
          side={side}
          align={align}
          sideOffset={offset}
          collisionPadding={10}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(e.target as HTMLElement)
              .querySelector<HTMLElement>('[data-target="true"],.mc-hold-option:enabled')
              ?.focus({ preventScroll: true })
          }}
        >
          <HoldForm key={props.selected.join(',')} {...props} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

type Study = { dsl: string; drive?: Drive }
function HoldForm({ selected, mark, source, output, show, set, apply }: Props) {
  const many = selected.length > 1
  const [id, move] = useState(selected[0])
  const saved = heldPoints(source, id)
  const [held, lock] = useState(() => (many ? selected.slice(1) : (saved ?? [])))
  const [hover, aim] = useState<string>()
  const [query, find] = useState('')
  const [answer, record] = useState<Study>()
  const motions = useMemo(() => diagramMotions(source, output), [source, output])
  const { points, frame } = output.inspection
  const options = useMemo(() => {
    const fields = (key: string) =>
      motions
        .get(key)
        ?.drives.filter((d) => !d.held)
        .flatMap((d) => d.inputs.map((v) => v.owner + '.' + v.field)) ?? []
    const direct = new Set(fields(id))
    const priority = (key: string) =>
      selected.includes(key) ? 0 : saved?.includes(key) ? 1 : fields(key).some((v) => direct.has(v)) ? 2 : 3
    return [...motions.keys()]
      .filter((k) => k !== id && points[k] && motions.get(k)?.local !== 'space')
      .sort((a, b) => priority(a) - priority(b))
  }, [id, motions, selected, points, saved?.join(',')])
  const dsl = useMemo(() => {
    if (!held.length) return
    try {
      return setHold(source, motions, id, held)
    } catch {
      return
    }
  }, [source, motions, id, held])
  const active = answer && answer.dsl === dsl ? answer : undefined
  const drive = active?.drive
  useEffect(() => {
    if (!frame || !dsl) return
    let cancel: (() => void) | undefined
    const timer = setTimeout(() => {
      cancel = studyMath({ ...mark, dsl }, { id, frame }, (m) => {
        const drive = m?.drives[0]
        record({ dsl, drive: drive?.held ? drive : undefined })
      })
    }, 48)
    return () => {
      clearTimeout(timer)
      cancel?.()
    }
  }, [dsl, id, frame, mark.width])
  useLayoutEffect(() => {
    show({ id, held, drive, hover })
    return () => show()
  }, [id, held, drive, hover, show])
  function changeTarget(key: string) {
    if (key === id) return
    lock((old) => [...new Set([...old.filter((k) => k !== key), id])].slice(0, maxHeld))
    move(key)
    aim(undefined)
    find('')
  }
  const unavailable = !!held.length && (!dsl || (active && (!drive || drive.inactive)))
  const allowed = !!dsl && !!drive && !drive.inactive
  const msg = !held.length
    ? t('제자리에 둘 점을 선택하세요.')
    : !dsl
      ? t('연결값을 찾지 못했습니다. 선택한 점을 바꿔 주세요.')
      : !active
        ? t('작도 조건 확인 중…')
        : unavailable
          ? t('이 조합에서는 {0} 위치가 정해져요. 고정할 점을 줄여 보세요.', id)
          : drive?.axis
            ? t('한 방향으로 이동 가능')
            : t('두 방향으로 이동 가능')
  const matches = options.filter((k) =>
    (k + ' ' + kindTitle(source.byId.get(k)!)).toLowerCase().includes(query.trim().toLowerCase()),
  )
  const contributors = drive?.contributors?.filter((k) => k !== id && k !== '@' && points[k] && !held.includes(k))
  function save(next: string) {
    set(false)
    apply(next, id)
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (allowed) save(dsl)
      }}
    >
      <PointPanelHeader>
        <strong>{t('다른 점 고정')}</strong>
        <small>{t('{0} 단독 이동', id)}</small>
        <button type="button" data-ui-hint="" aria-description={t('닫기')} aria-label={t('고정 설정 닫기')} onClick={() => set(false)}>
          <X />
        </button>
      </PointPanelHeader>
      {many && (
        <div className="mc-hold-move">
          <span>{t('옮길 점')}</span>
          <div role="group" aria-label={t('옮길 점')}>
            {selected.map((key) => (
              <button
                key={key}
                type="button"
                data-target={id === key}
                aria-pressed={id === key}
                aria-label={t('{0} 옮기기', key)}
                data-ui-hint="" aria-description={key + ' · ' + kindTitle(source.byId.get(key)!)}
                onClick={() => changeTarget(key)}
                onPointerEnter={() => aim(key)}
                onPointerLeave={() => aim(undefined)}
              >
                {id === key && <Move />}
                {key}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mc-hold-sub">
        <span>{t('제자리에 둘 점')}</span>
        <small>
          {held.length} / {maxHeld}
        </small>
        {!!held.length && (
          <button type="button" onClick={() => lock([])}>
            {t('선택 지우기')}
          </button>
        )}
      </div>
      {options.length > 6 && (
        <div className="mc-hold-search">
          <Search />
          <input
            aria-label={t('고정할 점 검색')}
            placeholder={t('이름, 중점, 교점…')}
            value={query}
            onChange={(e) => find(e.target.value)}
          />
        </div>
      )}
      <div className="mc-hold-list" aria-label={t('고정할 점')} role="group">
        {matches.map((key) => {
          const chosen = held.includes(key)
          return (
            <button
              key={key}
              type="button"
              onPointerEnter={() => aim(key)}
              onPointerLeave={() => aim(undefined)}
              onFocus={() => aim(key)}
              onBlur={() => aim(undefined)}
              disabled={!chosen && held.length === maxHeld}
              className="mc-hold-option"
              aria-label={t('{0} 제자리에 고정', key)}
              data-ui-hint="" aria-description={key + ' · ' + kindTitle(source.byId.get(key)!)}
              aria-pressed={chosen}
              onClick={() => lock((old) => (chosen ? old.filter((k) => k !== key) : [...old, key]))}
            >
              {chosen ? <LockKeyhole /> : <LockKeyholeOpen />}
              <b>{key}</b>
              <small>{kindTitle(source.byId.get(key)!)}</small>
              {chosen && <Check />}
            </button>
          )
        })}
        {!matches.length && <small>{t('해당하는 점이 없습니다.')}</small>}
      </div>
      <div className="mc-hold-result" data-error={unavailable || undefined} role="status">
        <div>
          {drive && !drive.inactive && <Direction drive={drive} />}
          {msg}
        </div>
        {allowed && (
          <small>
            {contributors?.length
              ? t('함께 움직이는 점  {0}', contributors.join(' · '))
              : t('다른 점을 직접 끌 때는 적용되지 않습니다.')}
          </small>
        )}
      </div>
      <footer>
        {saved?.length ? (
          <button type="button" onClick={() => save(setHold(source, motions, id))}>
            {t('고정 해제')}
          </button>
        ) : (
          <button type="button" onClick={() => set(false)}>
            {t('취소')}
          </button>
        )}
        <button className="mc-hold-save" type="submit" disabled={!allowed}>
          <Check />
          {t('{0} 이동에 적용', id)}
        </button>
      </footer>
    </form>
  )
}
