import { t as tr } from '../../../src/i18n/index'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Check, Expand, Search, Star, UsersRound } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { SearchField } from '@/components/ui/search-field'
import { SearchSelect } from '@/components/ui/search-select'
import {
  findPortraits,
  isPresenterPose,
  portraitEntry,
  portraitGroups,
} from '../../../src/diagrams/presenter/catalog'
import { poseInfo, poses } from '../../../src/diagrams/presenter/geometry'
import type { ExamPresenterMark as Presenter, PresenterPose } from '../../../src/diagrams/presenter/types'
import { PortraitPreview } from './PortraitActions'

const savedKey = 'kice-figure.favorite-portraits.v1'
function favorites(): PresenterPose[] {
  try {
    const data = JSON.parse(localStorage.getItem(savedKey) ?? '[]')
    return Array.isArray(data) ? data.filter(isPresenterPose) : []
  } catch {
    return []
  }
}
const labels: Record<string, string> = { '': tr('전체'), saved: tr('즐겨찾기'), ...Object.fromEntries(Object.entries(portraitGroups).map(([k, v]) => [k, tr(v)])) }
type Props = {
  mark: Presenter
  choose: (pose: PresenterPose) => void
}
type GridProps = {
  items: readonly PresenterPose[]
  facing: Presenter['facing']
  selected: PresenterPose
  focus: (pose?: PresenterPose) => void
  click: (pose: PresenterPose) => void
  apply?: (pose: PresenterPose) => void
  saved: readonly PresenterPose[]
  filter: string
  wide?: boolean
}
function PortraitGrid({ items, facing, selected, focus, click, apply, wide, saved, filter }: GridProps) {
  const ref = useRef<HTMLDivElement>(null)
  const current = items.includes(selected) ? selected : items[0]
  // Keep keyboard focus and the visible row together after undo or filtering.
  useLayoutEffect(() => {
    const list = ref.current
    const b = list?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!list || !b) return
    const box = b.getBoundingClientRect()
    const bounds = list.getBoundingClientRect()
    if (box.top < bounds.top || box.bottom > bounds.bottom)
      list.scrollTop += box.top - bounds.top - (bounds.height - box.height) / 2
  }, [selected, filter])
  function move(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (!ref.current) return
    const cols = getComputedStyle(ref.current).gridTemplateColumns.split(' ').length
    const destinations: Record<string, number> = {
      ArrowLeft: i - 1,
      ArrowRight: i + 1,
      ArrowUp: i - cols,
      ArrowDown: i + cols,
      Home: 0,
      End: items.length - 1,
    }
    if (!(e.key in destinations)) return
    e.stopPropagation()
    e.preventDefault()
    const next = Math.min(items.length - 1, Math.max(0, destinations[e.key]))
    ref.current.querySelectorAll('button')[next]?.focus()
  }
  return (
    <div
      className="portrait-list scroll"
      role="group"
      aria-label={tr('인물 고르기')}
      ref={ref}
      onPointerLeave={() => focus()}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) focus()
      }}
    >
      {items.map((pose, i) => {
        const q = poseInfo(pose)
        return (
          <button
            type="button"
            key={pose}
            title={tr(q.title)}
            data-portrait={pose}
            aria-label={tr(q.title)}
            aria-pressed={selected === pose}
            tabIndex={current === pose ? 0 : -1}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') focus(pose)
            }}
            onFocus={() => focus(pose)}
            onKeyDown={(e) => move(e, i)}
            onClick={() => click(pose)}
            onDoubleClick={() => apply?.(pose)}
          >
            <PortraitPreview pose={pose} facing={facing} texture={false} />
            {wide && <span className="portrait-tile-name">{tr(q.title)}</span>}
            {saved.includes(pose) && <Star className="portrait-saved" size={12} fill="currentColor" />}
            {selected === pose && <Check className="portrait-selected" size={13} strokeWidth={2.5} />}
          </button>
        )
      })}
    </div>
  )
}
export function PortraitPicker({ mark: m, choose }: Props) {
  const [open, expand] = useState(false)
  const [query, search] = useState('')
  const [group, filter] = useState('')
  const [focus, hover] = useState<PresenterPose>()
  const [candidate, select] = useState<PresenterPose>(m.pose)
  const [saved, save] = useState(favorites)
  const favoriteOnly = group === 'saved'
  const items = useMemo(
    () => findPortraits(query, favoriteOnly ? undefined : group, favoriteOnly ? saved : poses),
    [query, group, favoriteOnly, saved],
  )
  const selected = open ? candidate : m.pose
  const current = items.includes(selected) ? selected : items[0]
  const target = focus && items.includes(focus) ? focus : open ? (current ?? selected) : selected
  const entry = portraitEntry(target)
  const p = poseInfo(target)
  const starred = saved.includes(target)
  function star() {
    const next = starred ? saved.filter((v) => v !== target) : [target, ...saved]
    save(next)
    try {
      localStorage.setItem(savedKey, JSON.stringify(next))
    } catch {
      /* Session-only in restricted storage. */
    }
  }
  function apply(pose: PresenterPose) {
    if (m.pose !== pose) choose(pose)
    hover(undefined)
    expand(false)
  }
  useEffect(() => {
    if (!open) select(m.pose)
  }, [m.pose, open])
  const field = (wide: boolean) => (
    <div className="portrait-search" data-property-name={wide ? undefined : tr('인물 검색')} data-property-kind="text">
      <Search size={14} />
      <SearchField
        name={wide ? tr('확대 목록에서 인물 검색') : tr('인물 검색')}
        placeholder={wide ? tr('이름, 동작, 과목, 문항 번호로 검색') : tr('동작, 과목, 연도')}
        value={query}
        onValueChange={(q) => {
          search(q)
          hover(undefined)
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Enter' && current) {
            e.preventDefault()
            apply(current)
          }
          if (e.key === 'Escape' && query) {
            e.preventDefault()
            e.stopPropagation()
            search('')
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            e.currentTarget
              .closest('.portrait-picker,.portrait-dialog')
              ?.querySelector<HTMLButtonElement>('.portrait-list button[tabindex="0"]')
              ?.focus()
          }
        }}
      />
    </div>
  )
  const results = (wide = false) =>
    items.length ? (
      <PortraitGrid
        key={query + ':' + group}
        items={items}
        selected={selected}
        facing={m.facing}
        filter={group + query}
        focus={hover}
        click={wide ? select : apply}
        wide={wide}
        apply={wide ? apply : undefined}
        saved={saved}
      />
    ) : (
      <div role="status" className="portrait-empty">
        {favoriteOnly && !saved.length
          ? tr('별을 눌러 자주 쓰는 인물을 모아 보세요.')
          : tr('조건에 맞는 인물이 없습니다.')}
        <button
          onClick={() => {
            filter('')
            search('')
          }}
        >
          {tr('전체 인물 보기')}
        </button>
      </div>
    )
  function fullGallery() {
    hover(undefined)
    select(current ?? m.pose)
    expand(true)
  }
  const picture = (
    <PortraitPreview
      pose={target}
      facing={m.facing}
      ink={m.ink}
      shading={m.shading}
      texture={m.texture}
      alt={tr(p.title)}
    />
  )
  const saveFavorite = (
    <button
      type="button"
      aria-label={tr('인물 즐겨찾기')}
      data-ui-hint={starred ? tr('즐겨찾기 해제') : tr('즐겨찾기에 추가')}
      aria-pressed={starred}
      onClick={star}
    >
      <Star size={15} fill={starred ? 'currentColor' : 'none'} />
    </button>
  )
  const detail = (
    <>
      <div className="portrait-caption">
        <strong data-ui-hint={tr(p.title)} data-hint-overflow="">
          {tr(p.title)}
        </strong>
        {open && (
          <span>
            {p.width} × {p.height}
          </span>
        )}
      </div>
      <div className="portrait-source" data-ui-hint={entry.sourceCaption} data-hint-overflow="">
        {entry.sourceCaption}
      </div>
    </>
  )
  return (
    <div className="portrait-picker">
      <div className="portrait-summary">
        <button
          type="button"
          className="portrait-preview"
          aria-label={tr('인물 목록 크게 보기')}
          data-ui-hint={tr('크게 보고 인물 교체하기')}
          aria-haspopup="dialog"
          onClick={fullGallery}
        >
          {picture}
          <Expand size={12} />
        </button>
        <div className="portrait-details">
          {detail}
          <div>
            <button type="button" onClick={fullGallery} aria-haspopup="dialog">
              <UsersRound size={13} />{tr(' 전체 보기')}
            </button>
            {saveFavorite}
          </div>
        </div>
      </div>
      <div className="portrait-filters">
        {field(false)}
        <SearchSelect
          aria-label={tr('인물 분류')}
          value={group}
          onValueChange={(v) => {
            filter(v)
            hover(undefined)
          }}
        >
          {Object.entries(labels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </SearchSelect>
      </div>
      <div className="portrait-match-count" aria-live="polite">
        <span>
          {tr('{0}개{1}', items.length, group || query ? tr(' / {0}개', poses.length) : '')}
        </span>
        <button
          onClick={() => {
            filter(favoriteOnly ? '' : 'saved')
            hover(undefined)
          }}
          aria-pressed={favoriteOnly}
        >
          <Star />
          {tr('즐겨찾기 {0}', saved.length)}
        </button>
      </div>
      {results()}
      <Dialog
        open={open}
        onOpenChange={(v) => {
          expand(v)
          hover(undefined)
        }}
      >
        <DialogContent
          className="portrait-dialog"
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            document.querySelector<HTMLInputElement>('.portrait-dialog [role=searchbox]')?.focus()
          }}
        >
          <DialogTitle>
            <UsersRound />
            {tr('기출 인물 삽화 ')}<span>{items.length}</span>
          </DialogTitle>
          <DialogDescription className="sr-only">
            {tr('인물을 골라 미리 보고 두 번 클릭해 변경합니다. 방향키로도 살펴볼 수 있습니다.')}
          </DialogDescription>
          {field(true)}
          <div className="portrait-tabs scroll" role="group" aria-label={tr('역할로 찾기')}>
            {Object.entries(labels).map(([k, t]) => (
              <button
                key={k}
                aria-pressed={group === k}
                onClick={() => {
                  filter(k)
                  hover(undefined)
                }}
              >
                {k === 'saved' && <Star />}
                {t}
              </button>
            ))}
          </div>
          <div className="portrait-body">
            {results(true)}
            <aside>
              <div className="portrait-preview">
                {picture}
                <div className="portrait-preview-actions">{saveFavorite}</div>
              </div>
              {detail}
              <div className="portrait-keywords">
                {p.keywords
                  .split(' ')
                  .slice(0, 6)
                  .map((v, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        search(v)
                        filter('')
                        hover(undefined)
                      }}
                    >
                      {v}
                    </button>
                  ))}
              </div>
              <button className="portrait-apply" disabled={!current} onClick={() => current && apply(current)}>
                {current === m.pose ? tr('선택 완료') : tr('이 인물로 변경')}
              </button>
            </aside>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
