import { t } from '../../src/i18n/index'
import { SearchField } from '@/components/ui/search-field'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { CircleDot, Diamond, EyeOff, Minus, Plus, Search, X, ScanSearch } from 'lucide-react'
import { Popover } from 'radix-ui'
import { automaticPoints } from '../../src/math/motion/visibility'
import { diagramMotions } from './usePointMotions'
import { readSource } from '../../src/math/source'
import { kindTitle, rowLabel, displayLabel } from '../../src/math/edit'
import { toggleIds } from '../../src/math/manipulate'
import { choice } from '../../src/math/motion/inputs'
import type { MathDiagramMark } from '../../src/math/types'
import { peekMath, type Output } from './math-runtime'
import { useMathActions } from './MathProvider'
import { usePointView } from './PointView'
import { PointPanelHeader } from './PointPanelHeader'
import './point-browser.css'

export function PointBrowser({ mark, z }: { mark: MathDiagramMark; z: number }) {
  const [open, expand] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const [side, place] = useState<'left' | 'right' | 'top' | 'bottom'>('left')
  const anchor = useMemo(
    () => ({
      current: {
        getBoundingClientRect() {
          const btn = trigger.current
          const box = btn?.closest('.stage')?.querySelector('.mc-direct')?.getBoundingClientRect()
          if (!btn || !box) return btn?.getBoundingClientRect() ?? new DOMRect()
          if (side === 'top' || side === 'bottom') {
            const y = side === 'top' ? innerHeight - 6 : 6
            return new DOMRect(0, y, innerWidth, 0)
          }
          return box
        },
      },
    }),
    [side],
  )
  const { mode, highlight } = usePointView()
  const output = peekMath(mark)
  useEffect(() => () => highlight(), [highlight])
  if (!output || !Object.keys(output.inspection.points).length) return null
  function show(value: boolean) {
    if (value) {
      const paper = trigger.current?.closest('.stage')?.querySelector('.mc-direct')?.getBoundingClientRect()
      if (paper) {
        const left = paper.left,
          right = innerWidth - paper.right
        if (Math.max(left, right) >= 310) place(left >= right ? 'left' : 'right')
        else place(innerHeight - paper.bottom >= paper.top ? 'top' : 'bottom')
      }
    }
    expand(value)
    if (!value) highlight()
  }
  return (
    <Popover.Root open={open} onOpenChange={show}>
      <Popover.Anchor virtualRef={anchor} />
      <Popover.Trigger
        ref={trigger}
        className="mc-point-list-trigger"
        type="button"
        aria-label={t('작도점 찾기')}
        data-ui-hint="" aria-description={t('작도점 찾기 · 보조점 표시')}
        data-mode={mode}
      >
        <ScanSearch />
        <span>{t('점')}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="mc-position-panel mc-point-list"
          side={side}
          align={side === 'top' || side === 'bottom' ? 'center' : 'start'}
          sideOffset={8}
          collisionPadding={10}
          aria-label={t('작도점 찾기')}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.stopPropagation()}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            if (matchMedia('(pointer: fine)').matches)
              (e.target as HTMLElement).querySelector('input')?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            e.preventDefault()
            show(false)
          }}
        >
          <Points output={output} z={z} close={() => show(false)} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

const modes = [
  ['auto', t('자동')],
  ['all', t('모두')],
  ['selection', t('선택만')],
] as const
function Points({ output, z, close }: { output: Output; z: number; close: () => void }) {
  const { selected, select, choices } = useMathActions()
  const { mode, show, highlighted, highlight } = usePointView()
  const [query, search] = useState('')
  const [aux, filter] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const entries = useMemo(() => {
    const s = readSource(output.dsl)
    const motions = diagramMotions(s, output)
    const automatic = automaticPoints(s, output.inspection, motions, z)
    return [...motions].flatMap(([id, motion]) => {
      if (!output.inspection.points[id]) return []
      const q = s.byId.get(id)!
      const drive = choice(motion, choices.drivers.get(id))
      const caption = kindTitle(q)
      const label = displayLabel(rowLabel(s, q)).replaceAll('$', '')
      const name = label && label !== id ? label + ' · ' + id : id
      const hidden = !automatic.has(id)
      const hint = motion.local === 'free' ? t('자유 이동') : (drive?.caption ?? drive?.name)
      const description = hint && hint !== id && hint !== caption ? caption + ' · ' + hint : caption
      const info = [
        name,
        description,
        hidden ? t('보조점') : '',
        ...motion.drives.flatMap((d) => [d.name, d.caption, ...d.inputs.map((v) => v.title)]),
      ]
        .join(' ')
        .toLowerCase()
      return [{ id, name, description, hidden, info, free: motion.local === 'free' }]
    })
  }, [output, choices.drivers, z])
  const n = entries.filter((e) => e.hidden).length
  const active = selected.filter((id) => output.inspection.points[id])
  const words = query.trim().toLowerCase().split(/\s+/)
  const matches = entries.filter((e) => (!aux || e.hidden) && words.every((w) => e.info.includes(w)))
  function choose(id: string, more: boolean) {
    select(toggleIds(active, id, more))
    if (!more) close()
  }
  function key(e: KeyboardEvent) {
    e.stopPropagation()
    if (e.nativeEvent.isComposing) return
    if (!matches.length) return
    const at = matches.findIndex((v) => v.id === highlighted)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const index =
        at === -1
          ? e.key === 'ArrowDown'
            ? 0
            : matches.length - 1
          : (at + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length
      highlight(matches[index]?.id)
      const row = list.current?.children[index]
      if ((e.target as Element).closest('button')) row?.querySelector('button')?.focus({ preventScroll: true })
      row?.scrollIntoView({ block: 'nearest' })
    } else if (
      e.key === 'Enter' &&
      (at >= 0 || matches.length === 1) &&
      !(e.target as Element).closest('button')
    ) {
      e.preventDefault()
      choose(matches[Math.max(0, at)].id, e.ctrlKey || e.metaKey || e.shiftKey)
    }
  }
  return (
    <div className="mc-point-browser" onKeyDown={key}>
      <PointPanelHeader>
        <strong>{t('작도점')}</strong>
        <small>{t('{0}개', entries.length)}</small>
        <button type="button" aria-label={t('작도점 목록 닫기')} data-ui-hint="" aria-description={t('닫기 (Esc)')} onClick={close}>
          <X />
        </button>
      </PointPanelHeader>
      <div className="mc-entry-mode" role="group" aria-label={t('캔버스에 표시할 점')}>
        {modes.map(([id, text]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => {
              highlight()
              show(id)
            }}
          >
            {text}
          </button>
        ))}
      </div>
      <label className="mc-point-search">
        <Search />
        <SearchField
          name={t('점 검색')}
          placeholder={t('이름, 종류, 변수 검색')}
          value={query}
          onValueChange={(text) => {
            search(text)
            highlight()
          }}
        />
      </label>
      {n > 0 && (
        <button
          type="button"
          className="mc-show-guides"
          aria-pressed={aux}
          onClick={() => {
            filter(!aux)
            highlight()
          }}
        >
          <EyeOff />
          {t('보조점만 · {0}', n)}
        </button>
      )}
      <div ref={list} className="mc-point-rows" onPointerLeave={() => highlight()}>
        {matches.map(({ id, name, description, hidden, free }) => {
          const picked = active.includes(id)
          return (
            <div
              key={id}
              data-point-id={id}
              data-selected={picked}
              data-highlight={highlighted === id}
              onPointerEnter={() => highlight(id)}
              onFocus={() => highlight(id)}
            >
              <button
                type="button"
                aria-label={t('{0} 선택', id)}
                aria-pressed={picked}
                data-ui-hint="" aria-description={name + ' · ' + description}
                onClick={(e) => choose(id, e.shiftKey || e.ctrlKey || e.metaKey)}
              >
                {hidden ? <EyeOff /> : free ? <CircleDot /> : <Diamond />}
                <strong>{name}</strong>
                <span>{description}</span>
              </button>
              <button
                type="button"
                aria-label={id + (picked ? t(' 선택에서 빼기') : t(' 선택에 추가'))}
                data-ui-hint="" aria-description={picked ? t('선택에서 빼기') : t('선택에 추가')}
                onClick={() => choose(id, true)}
              >
                {picked ? <Minus /> : <Plus />}
              </button>
            </div>
          )
        })}
        {!matches.length && <p>{t('검색 결과가 없습니다.')}</p>}
      </div>
      <footer>
        <span>{active.length ? t('점 {0}개 선택', active.length) : t('Shift 또는 + 로 다중 선택')}</span>
        {active.length > 0 && (
          <button type="button" onClick={() => select([])}>
            {t('해제')}
          </button>
        )}
        <button type="button" className="mc-position-apply" onClick={close}>
          {t('완료')}
        </button>
      </footer>
    </div>
  )
}
