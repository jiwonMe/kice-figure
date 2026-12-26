import { t } from '../../../src/i18n/index'
import { Check, ChevronDown, ChevronsUp, ListChecks, Layers3, Search, X, EyeOff, WandSparkles } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useSection } from '../../properties/PropertyNavigation'
import { propertyMatcher } from '../../properties/property-index'
import { hasRelations, relations, describeRelation } from '../../../src/math/relations/spec'
import { toggleIds } from '../../../src/math/manipulate'
import { isFree } from '../../../src/math/source'
import { automaticLength, rowLabel, displayLabel, kindTitle } from '../../../src/math/edit'
import type { MathDraft } from '../useMathDraft'
import { usePointView } from '../PointView'
import { ElementIcon } from './ElementIcon'
import type { Studio } from './StudioPanel'
import './elements.css'

export function elementRows(source: MathDraft['source']) {
  const conditions = hasRelations(source) ? relations(source) : []
  const linked = new Set(conditions.map((r) => r.target))
  const labels = new Map(conditions.map((r) => [r.row.id, describeRelation(r)]))
  return source.rows
    .filter((q) => q.kind !== 'Annotation')
    .map((q) => {
      const bound = linked.has(q.id)
      const kind = isFree(q) && bound ? t('조건이 있는 점') : kindTitle(q)
      const label = automaticLength(source, q) ? t('길이 자동') : displayLabel(rowLabel(source, q))
      const name = labels.get(q.id) ?? q.id
      const hidden = source.notes.get(q.id)?.fields.visible === 'false' || q.fields.visible === 'false'
      return { q, bound, kind, label, name, hidden }
    })
}
export type ElementRows = ReturnType<typeof elementRows>
export function Elements({ draft: d, state: s, rows }: { draft: MathDraft; state: Studio; rows: ElementRows }) {
  const { section, trigger, expand } = useSection(true, t('요소'))
  const [large, size] = useState(false)
  const [batch, selectMany] = useState(false)
  const [query, search] = useState<string>()
  const [index, move] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const find = useRef<HTMLButtonElement>(null)
  const multi = batch && rows.length > 1
  const picked = useRef<string | undefined>(undefined)
  const matches = useMemo(() => {
    if (!query?.trim()) return rows
    const rank = propertyMatcher(query)
    return rows
      .map((item) => ({
        item,
        score: rank(
          item.name,
          [item.label, item.kind, item.q.kind, item.q.id, item.hidden ? t('숨김') : ''].join(' '),
        ),
      }))
      .filter(({ score }) => score >= 0)
      .sort((a, b) => a.score - b.score)
      .map(({ item }) => item)
  }, [query, rows])
  const { highlight } = usePointView()
  const filtering = expand && query !== undefined
  const current = Math.min(index, matches.length - 1)
  const active = matches[current]?.q.id
  const selection = d.selected.join(' ')
  useLayoutEffect(() => {
    const root = list.current
    if (!root) return
    // Keep the scroll change local to the list, even when the page is in a dialog.
    const target = picked.current ?? d.selected.at(-1)
    picked.current = undefined
    const el = filtering
      ? root.children[current]
      : root.children[matches.findIndex((item) => item.q.id === target)]
    if (!(el instanceof HTMLElement)) return
    const top = el.offsetTop,
      bottom = top + el.offsetHeight
    if (top < root.scrollTop) root.scrollTop = top
    if (bottom > root.scrollTop + root.clientHeight) root.scrollTop = bottom - root.clientHeight
  }, [filtering, current, selection, expand, large, query])
  useEffect(() => () => highlight(), [highlight, expand])
  function open() {
    if (!expand) section.current?.querySelector<HTMLButtonElement>('[data-section-trigger]')?.click()
    search(query ?? '')
    requestAnimationFrame(() => {
      input.current?.focus()
      input.current?.select()
    })
  }
  function close() {
    search(undefined)
    move(0)
    highlight()
    find.current?.focus({ preventScroll: true })
  }
  function choose(id: string, e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }) {
    if (filtering) move(matches.findIndex((item) => item.q.id === id))
    else picked.current = id
    s.selectPanel(toggleIds(d.selected, id, multi || e.metaKey || e.ctrlKey || e.shiftKey))
  }
  function context(id: string, x: number, y: number) {
    const ids = d.selected.includes(id) ? d.selected : [id]
    s.selectPanel(ids, { menu: { x, y, ids, hit: { id, x: 0, y: 0 } } })
  }
  function keyboard(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    const searchInput = e.target === input.current
    if (e.key === 'Escape' && (filtering || multi)) {
      e.preventDefault()
      e.stopPropagation()
      if (filtering) close()
      else selectMany(false)
      return
    }
    if (!matches.length) return
    if (e.key === 'Enter' && searchInput) {
      e.preventDefault()
      e.stopPropagation()
      if (!active || e.repeat) return
      choose(active, e)
      if (!multi && !e.metaKey && !e.ctrlKey && !e.shiftKey) close()
      return
    }
    const row = (e.target as Element).closest<HTMLElement>('[data-element]')
    if (!row && !searchInput) return
    const start = searchInput ? current : Number(row!.dataset.element)
    if (row && ((e.shiftKey && e.key === 'F10') || e.key === 'ContextMenu')) {
      e.preventDefault()
      e.stopPropagation()
      const b = row.getBoundingClientRect()
      context(matches[start].q.id, b.left + 20, b.bottom)
      return
    }
    if (!['ArrowDown', 'ArrowUp'].includes(e.key) && (searchInput || !['Home', 'End'].includes(e.key))) return
    e.preventDefault()
    e.stopPropagation()
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? matches.length - 1
          : (start + (e.key === 'ArrowUp' ? -1 : 1) + matches.length) % matches.length
    move(next)
    if (searchInput) highlight(matches[next].q.id)
    else (list.current?.children[next] as HTMLElement)?.focus()
  }
  return (
    <section
      ref={section}
      className="ms-layers"
      data-property-section={t('요소')}
      data-escape-local={filtering || multi ? '' : undefined}
      data-multi={multi || undefined}
      data-property-value={t('{0}개', rows.length)}
      data-large={(large && expand) || undefined}
      data-expanded={expand}
      onKeyDown={keyboard}
    >
      <div className="sheet-title">
        <button type="button" {...trigger} aria-label={t('요소')}>
          <Layers3 />
          {t('요소')}
          <small>
            {filtering ? matches.length + ' / ' : multi ? d.selected.length + ' / ' : ''}
            {rows.length}
          </small>
          <ChevronDown />
        </button>
        <span className="ms-space" />
        {d.selected.length > 0 && (
          <button
            className="ms-tidy"
            aria-label={t('라벨 정리')}
            data-ui-hint={t('겹친 라벨과 여백을 자동으로 정리')}
            disabled={d.busy}
            onClick={() => void d.edit({ dsl: d.mark.dsl, ids: d.selected }, { arrange: true })}
          >
            <WandSparkles />
          </button>
        )}
        {expand && rows.length > 1 && (
          <button
            className="ms-select-many"
            aria-label={t('여러 요소 선택')}
            aria-pressed={multi}
            data-ui-hint={multi ? t('여러 요소 선택 마치기 · Esc') : t('여러 요소 선택 · 한 번씩 눌러 추가하거나 해제')}
            onClick={() => selectMany(!multi)}
          >
            <ListChecks />
          </button>
        )}
        {expand && rows.length > 3 && (
          <button
            aria-label={large ? t('요소 목록 줄이기') : t('요소 목록 넓히기')}
            data-ui-hint=""
            onClick={() => size(!large)}
          >
            <ChevronsUp />
          </button>
        )}
        <button
          className="ms-find-element"
          ref={find}
          aria-label={t('요소 찾기')}
          data-ui-hint={t('요소 찾기 · ⌘/Ctrl F')}
          aria-keyshortcuts="Control+f Meta+f"
          aria-pressed={filtering}
          onClick={filtering ? close : open}
        >
          <Search />
        </button>
      </div>
      {filtering && (
        <div className="ms-search" data-escape-local="">
          <Search />
          <input
            ref={input}
            aria-label={t('요소 검색')}
            placeholder={t('이름, 라벨, 종류 검색')}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => {
              move(0)
              search(e.target.value)
              highlight()
            }}
          />
          <button onClick={close} aria-label={t('요소 검색 닫기')} data-ui-hint={t('닫기 · Esc')}>
            <X />
          </button>
        </div>
      )}
      {expand &&
        (!matches.length ? (
          <p>{rows.length ? t('일치하는 요소가 없습니다.') : t('점을 놓거나 함수를 그리면 여기에 표시됩니다.')}</p>
        ) : (
          <div
            ref={list}
            className="ms-elements"
            onPointerLeave={() => highlight()}
            onBlur={() => highlight()}
            data-escape-local={filtering ? '' : undefined}
          >
            {matches.map(({ q, bound, kind, label, name, hidden }, i) => (
              <button
                key={q.id}
                data-element={i}
                data-active={(filtering && active === q.id) || undefined}
                aria-pressed={d.selected.includes(q.id)}
                data-ui-hint={d.source.lines[q.index]}
                aria-description={
                  multi
                    ? t('눌러서 선택에 추가하거나 해제')
                    : t('두 번 클릭해 원문 보기 · Shift 또는 Ctrl/⌘로 다중 선택')
                }
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'touch') highlight(q.id)
                }}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) highlight(q.id)
                }}
                onPointerDown={(e) => {
                  // macOS can dispatch a contextmenu instead of a Control-click.
                  if (e.ctrlKey && e.button === 0) {
                    e.preventDefault()
                    choose(q.id, e)
                  }
                }}
                onClick={(e) => {
                  if (!e.ctrlKey || !e.detail) choose(q.id, e)
                }}
                onDoubleClick={(e) => {
                  if (!multi && !e.ctrlKey && !e.metaKey && !e.shiftKey) s.source(q.index)
                }}
                onContextMenu={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  if (e.ctrlKey) return
                  context(q.id, e.clientX, e.clientY)
                }}
              >
                {multi && <i aria-hidden="true">{d.selected.includes(q.id) && <Check />}</i>}
                <ElementIcon row={q} linked={bound} />
                <b>{name}</b>
                {label && label !== name && <em>{label}</em>}
                {hidden && <EyeOff aria-label={t('숨김')} />}
                <span>{kind}</span>
              </button>
            ))}
          </div>
        ))}
    </section>
  )
}
