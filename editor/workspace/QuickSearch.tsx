import { t, localeTag } from '../../src/i18n/index'
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CornerDownLeft, History, Images, Search, X } from 'lucide-react'
import { actionHistory, quickIndex, scopes, type SearchScope } from '../../src/workspace/quick-search'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { findInLibrary } from '../assets/Library'
import { caption } from '../assets/library-data'
import { quickActions, type Action, type QuickContext } from './quick-actions'
import './quick-search.css'

const historyKey = 'kice-figure.actions.recent'
function history(used?: string) {
  try {
    const entries = actionHistory(localStorage.getItem(historyKey), used)
    if (used) localStorage.setItem(historyKey, JSON.stringify(entries))
    return entries
  } catch {
    return []
  }
}
const verbs = { 작업: t('실행'), 레이어: t('선택'), 에셋: t('삽입'), 기출: t('미리보기'), 탭: t('전환') }
function suggestions(
  find: ReturnType<typeof quickIndex<Action>>,
  c: QuickContext,
  search: string,
  scope: SearchScope,
  recent: string[],
) {
  const query = search.trim()
  const all = scope === '전체'
  const actions = find(query, scope, recent)
  if (!all && scope !== '기출') return actions
  if (!query && all) return actions
  const matches = findInLibrary(c.desk.rows)({ query })
  const options = matches.slice(0, all ? 5 : 18)
  const names = options.map(caption)
  const results: Action[] = options.map((entry, index) => ({
    id: 'exam:' + entry.id,
    title:
      names[index] +
      (names.indexOf(names[index]) !== names.lastIndexOf(names[index])
        ? ' · ' + entry.id.replace(/^.*-([TF])0*(\d+)$/, (_, type, n) => (type === 'T' ? t('표 ') : t('그림 ')) + n)
        : ''),
    section: '기출',
    group: entry.editable ? t('편집 가능') : t('원본 이미지'),
    note: entry.sub + ' · ' + entry.id,
    image: '/library/' + entry.id + '.png',
    Icon: Images,
    run: () => c.library(query, index),
  }))
  if (results.length < matches.length)
    results.push({
      id: 'exam:more',
      title: t('기출 {0}개 모두 보기', matches.length.toLocaleString(localeTag())),
      group: t('라이브러리'),
      section: '기출',
      Icon: ArrowRight,
      run: () => c.library(query),
    })
  if (!results.length) return actions
  return [...actions.slice(0, 6), ...results, ...actions.slice(6)]
}

export function QuickSearch({ context: c, close }: { context: QuickContext; close: () => void }) {
  const [query, write] = useState('')
  const [scope, setScope] = useState<SearchScope>('전체')
  const [active, highlight] = useState(0)
  const [recent] = useState(() => history())
  const [limit, show] = useState(40)
  const search = useMemo(() => quickIndex(quickActions(c)), [c])
  const matches = useMemo(() => suggestions(search, c, query, scope, recent), [search, c, query, scope, recent])
  const index = Math.min(active, matches.length - 1)
  const item = matches[index]
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const keyboard = useRef(true)
  const ran = useRef(false)
  const rowId = (i: number) => id + '-option-' + i
  function reset(value: string, section = scope) {
    write(value)
    setScope(section)
    highlight(0)
    show(40)
    keyboard.current = true
    if (list.current) list.current.scrollTop = 0
  }
  function focus(section: SearchScope) {
    reset(query, section)
    input.current?.focus({ preventScroll: true })
  }
  function run(option: Action) {
    if (ran.current) return
    ran.current = true
    if (option.section === '작업' || option.section === '에셋') history(option.id)
    close()
    option.run()
  }
  useLayoutEffect(() => {
    if (!keyboard.current || index < 0) return
    list.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [index, scope, query])
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent
        className="command-palette"
        showCloseButton={false}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          input.current?.focus()
        }}
        onCloseAutoFocus={(e) => {
          if (ran.current) e.preventDefault()
        }}
        onEscapeKeyDown={(e) => {
          if (e.isComposing || e.keyCode === 229) e.preventDefault()
        }}
      >
        <DialogTitle className="sr-only">{t('빠른 검색')}</DialogTitle>
        <DialogDescription className="sr-only">
          {t('초성이나 이름으로 검색하고 위아래 방향키와 Enter로 선택하세요.')}
        </DialogDescription>
        <div className="qs-input">
          <Search />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            aria-controls={id}
            aria-activedescendant={item ? rowId(index) : undefined}
            aria-label={t('빠른 검색')}
            value={query}
            placeholder={t('도구, 에셋, 기출, 레이어 검색')}
            onChange={(e) => reset(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
              if (e.altKey && /^Digit[1-6]$/.test(e.code)) {
                e.preventDefault()
                focus(scopes[Number(e.code.slice(-1)) - 1])
                return
              }
              if (e.altKey || e.ctrlKey || e.metaKey) return
              if (e.key === 'Enter') {
                e.preventDefault()
                if (item && !e.repeat) run(item)
                return
              }
              if (!item) return
              const amount = ({ ArrowDown: 1, ArrowUp: -1, PageDown: 7, PageUp: -7 } as Record<string, number>)[
                e.key
              ]
              if (!amount) return
              e.preventDefault()
              const n = matches.length
              const next =
                Math.abs(amount) > 1 ? Math.max(0, Math.min(n - 1, index + amount)) : (index + amount + n) % n
              keyboard.current = true
              if (next >= limit) show(next + 40)
              highlight(next)
            }}
          />
          {query && (
            <button
              type="button"
              aria-label={t('검색어 지우기')}
              onClick={() => {
                reset('')
                input.current?.focus()
              }}
            >
              <X />
            </button>
          )}
          <button type="button" className="qs-close" onClick={close} aria-label={t('빠른 검색 닫기')}>
            <kbd>Esc</kbd>
          </button>
        </div>
        <div className="qs-scopes" role="group" aria-label={t('검색 범위')}>
          {scopes.map((s, i) => (
            <button
              type="button"
              key={s}
              data-ui-hint="" aria-description={t(s) + ' · Alt ' + (i + 1)}
              aria-pressed={s === scope}
              onClick={() => focus(s)}
            >
              {t(s)}
            </button>
          ))}
        </div>
        <div
          className="qs-items scroll"
          role="listbox"
          id={id}
          ref={list}
          aria-label={t('검색 결과')}
          onScroll={(e) => {
            const el = e.currentTarget
            if (limit < matches.length && el.scrollHeight - el.scrollTop - el.clientHeight < 160) show(limit + 40)
          }}
        >
          {matches.slice(0, limit).map((option, i) => {
            const { Icon, title, section, shortcut, group, image } = option
            const used = !query && scope === '전체' && recent.includes(option.id)
            return (
              <div
                key={option.id}
                role="option"
                id={rowId(i)}
                aria-selected={index === i}
                data-section={section}
                onPointerMove={(e) => {
                  if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) {
                    keyboard.current = false
                    highlight(i)
                  }
                }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => run(option)}
              >
                {image ? (
                  <img src={image} loading="lazy" alt="" draggable={false} />
                ) : (
                  <span className="qs-icon">
                    <Icon />
                  </span>
                )}
                <span className="qs-title">{title}</span>
                {used && <History className="qs-recent" aria-label={t('최근 사용')} />}
                <span className="qs-tag">
                  {section === '에셋' ? t('에셋 · ') : section === '레이어' ? t('레이어 · ') : ''}
                  {group}
                </span>
                {shortcut ? <kbd>{shortcut}</kbd> : <CornerDownLeft className="qs-return" />}
              </div>
            )
          })}
        </div>
        {!item && (
          <div className="qs-empty" role="status">
            <strong>
              {!query && scope === '레이어' ? t('선택할 수 있는 레이어가 없어요') : t('일치하는 결과가 없어요')}
            </strong>
            <button
              onClick={() => {
                reset(scope === '전체' ? '' : query, '전체')
                input.current?.focus()
              }}
            >
              {scope === '전체' ? t('검색어 지우기') : t('전체에서 검색')}
            </button>
          </div>
        )}
        <div className="qs-footer">
          <span>
            {item?.note ??
              (item?.section === '에셋'
                ? t('현재 아트보드에 삽입')
                : item?.section === '레이어'
                  ? t('현재 도판에서 선택')
                  : t('↑ ↓  이동'))}
          </span>
          {item && (
            <span>
              <CornerDownLeft />
              {item.id === 'exam:more' ? t('열기') : verbs[item.section]}
            </span>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
