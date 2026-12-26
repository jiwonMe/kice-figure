import { t } from '../../../src/i18n/index'
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check, CornerDownLeft, Plus, Search, X } from 'lucide-react'
import { propertyMatcher } from '../../properties/property-index'
import { tools, type Tool } from '../../../src/math/construction'
import './tools.css'

export type MenuItem = {
  id: string
  name: string
  icon: ReactNode
  shortcut?: string
  hint: string
  keywords?: string
  active?: boolean
  run: () => void
  build?: () => void
  roles?: string
}
type Props = {
  entries: MenuItem[]
  mode: Tool | 'all' | 'selection'
  group: Tool[]
  selection: string[]
  close: () => void
}

function matches(items: MenuItem[], query: string) {
  if (!query.trim()) return items
  const rank = propertyMatcher(query)
  return items
    .map((item) => ({ item, score: rank(item.name, [item.id, item.keywords, item.shortcut].join(' ')) }))
    .filter((result) => result.score >= 0)
    .sort((a, b) => a.score - b.score)
    .map((result) => result.item)
}

export function ToolMenu({ entries, mode, group, selection, close }: Props) {
  const list = useId()
  const [query, search] = useState('')
  const [index, move] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const currentGroup = mode !== 'all' && mode !== 'selection' && !query.trim()
  const build = mode === 'selection'
  const visible = matches(
    build
      ? entries.filter((e) => e.build)
      : currentGroup
        ? entries.filter((e) => group.includes(e.id as Tool))
        : entries,
    query,
  )
  const pos = Math.max(0, Math.min(visible.length - 1, index))
  const active = visible[pos]
  const title = build ? t('선택으로 작도') : currentGroup ? t('{0} 도구', tools[mode]) : t('작도 도구')
  useLayoutEffect(() => {
    const box = root.current
    if (!box) return
    const dialog = box.closest<HTMLElement>('.ms-dialog')!
    const trigger = dialog.querySelector<HTMLElement>(build ? '.ms-construct' : '.km-tools [aria-expanded=true]')
    const before = document.activeElement
    function place() {
      if (!box) return
      const rect = dialog.getBoundingClientRect(),
        rail = dialog.querySelector('.km-tools')!.getBoundingClientRect()
      const start = trigger?.getBoundingClientRect()
      const side = dialog.querySelector('.ms-side')?.getBoundingClientRect()
      const x = build && side?.width ? side.left - rect.left - box.offsetWidth - 8 : rail.right - rect.left + 7
      box.style.left = Math.min(Math.max(6, x), rect.width - box.offsetWidth - 6) + 'px'
      box.style.top =
        Math.max(6, Math.min(rect.height - box.offsetHeight - 8, (start?.top ?? rail.top) - rect.top)) + 'px'
    }
    place()
    const watcher = new ResizeObserver(place)
    watcher.observe(dialog)
    watcher.observe(box)
    input.current?.focus({ preventScroll: true })
    return () => {
      watcher.disconnect()
      if (
        (document.activeElement === document.body || box.contains(document.activeElement)) &&
        before instanceof HTMLElement &&
        before.isConnected
      )
        before.focus({ preventScroll: true })
    }
  }, [build])
  useLayoutEffect(() => {
    results.current?.children[pos]?.scrollIntoView({ block: 'nearest' })
  }, [query, pos])
  function select(item: MenuItem, fromSelection = build) {
    close()
    if (fromSelection && item.build) item.build()
    else item.run()
  }
  return (
    <>
      <div
        className="ms-scrim"
        onPointerDown={(e) => {
          e.preventDefault()
          close()
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div
        className="ms-tool-menu"
        ref={root}
        data-build={build || undefined}
        role="dialog"
        aria-label={title}
        data-escape-local=""
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) close()
        }}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.nativeEvent.isComposing || e.keyCode === 229) return
          if (e.key === 'Escape') {
            e.preventDefault()
            close()
            return
          }
          if (e.target !== input.current || !active) return
          if (e.key === 'Enter') {
            e.preventDefault()
            if (!e.repeat) select(active, build || !!(e.shiftKey && active.build))
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            move((pos + (e.key === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length)
          }
        }}
      >
        <div className="ms-tool-search">
          <Search />
          <input
            ref={input}
            role="combobox"
            aria-label={t('작도 도구 검색')}
            aria-haspopup="menu"
            aria-controls={list}
            aria-expanded
            aria-autocomplete="list"
            aria-activedescendant={active ? list + '-' + pos : undefined}
            placeholder={build ? t('가능한 작도 찾기') : t('도구 이름이나 초성 검색')}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => {
              move(0)
              search(e.target.value)
              if (results.current) results.current.scrollTop = 0
            }}
          />
          <button type="button" aria-label={t('도구 목록 닫기')} data-ui-hint={t('닫기 · Esc')} onClick={close}>
            <X />
          </button>
        </div>
        <div className="ms-tool-caption">
          <b>{title}</b>
          <span>{build ? selection.join(' · ') : query ? t('{0}개 결과', visible.length) : t('{0}개', visible.length)}</span>
        </div>
        <div id={list} ref={results} role="menu" aria-label={title}>
          {visible.map((entry, i) => (
            <div
              role="none"
              className="ms-tool-row"
              key={entry.id}
              onPointerMove={(e) => {
                if (e.pointerType === 'mouse' && pos !== i) move(i)
              }}
            >
              <button
                role="menuitem"
                data-mtool={entry.id}
                id={list + '-' + i}
                tabIndex={-1}
                data-focus={pos === i || undefined}
                aria-label={entry.name}
                aria-description={build ? entry.roles : entry.hint}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => select(entry, build || !!(e.shiftKey && entry.build))}
              >
                {entry.icon}
                <span>{entry.name}</span>
                {build ? (
                  <small>{entry.roles}</small>
                ) : entry.active ? (
                  <Check />
                ) : entry.shortcut ? (
                  <kbd>{entry.shortcut}</kbd>
                ) : null}
              </button>
              {!build && entry.build && (
                <button
                  type="button"
                  role="menuitem"
                  className="ms-create-from"
                  aria-label={t('선택으로 {0} 만들기', entry.name)}
                  aria-description={entry.roles}
                  data-ui-hint={t('{0}선택으로 {1} 만들기', (entry.roles ? entry.roles + ' · ' : ''), entry.name)}
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => select(entry, true)}
                >
                  <Plus />
                </button>
              )}
            </div>
          ))}
          {!visible.length && <p>{t('일치하는 도구가 없습니다.')}</p>}
        </div>
        {active && (
          <div className="ms-tool-help">
            {build ? (
              <small>
                <kbd>Enter</kbd>{t(' 작도 ')}<kbd>Esc</kbd>{t(' 닫기')}
              </small>
            ) : (
              <>
                <span>{active.hint}</span>
                {visible.some((entry) => entry.build) && (
                  <small>
                    <Plus />{t(' 선택한 요소로 작도 ')}<kbd>Shift</kbd>
                    <CornerDownLeft />
                  </small>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </>
  )
}
