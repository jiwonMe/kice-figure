import { t } from '../../../src/i18n/index'
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, Check, CornerDownLeft, Search, X } from 'lucide-react'
import type { MathDraft } from '../useMathDraft'
import type { Studio } from './StudioPanel'
import { findSource, location, revealSource } from './sourceNavigation'
import './source.css'

export type SourceView = { value?: string; top?: number; left?: number; start?: number; end?: number }
type Props = { draft: MathDraft; state: Studio; page: SourceView }

export function SourceEditor({ draft: d, state: s, page }: Props) {
  const value = s.code ?? d.mark.dsl
  const [query, search] = useState<string>()
  const [index, move] = useState(0)
  const [cursor, point] = useState({ line: 1, column: 1 })
  const gutter = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const lines = useMemo(() => value.split('\n').length, [value])
  const numbers = useMemo(() => Array.from({ length: lines }, (_, i) => i + 1).join('\n'), [lines])
  const results = useMemo(() => findSource(value, query ?? ''), [query, value])
  const active = Math.min(index, results.length - 1)
  const found = results[active]
  const looking = query !== undefined
  const bad = d.error?.issues?.find((issue) => issue.line > 0)?.line

  useLayoutEffect(() => {
    const el = s.textarea.current!
    if (page.value === el.value) {
      el.setSelectionRange(page.start ?? 0, page.end ?? 0)
      el.scrollTop = page.top ?? 0
      el.scrollLeft = page.left ?? 0
      point(location(el.value, el.selectionStart))
    }
    return () => {
      page.value = el.value
      page.top = el.scrollTop
      page.left = el.scrollLeft
      page.start = el.selectionStart
      page.end = el.selectionEnd
    }
  }, [page, s.textarea])
  useLayoutEffect(() => {
    if (!looking) return
    input.current?.focus({ preventScroll: true })
    input.current?.select()
  }, [looking])
  useLayoutEffect(() => {
    if (!found || !s.textarea.current || document.activeElement === s.textarea.current) return
    const el = s.textarea.current
    revealSource(el, found, false)
    point(location(value, found.start))
    return () => {
      el.style.removeProperty('--found-width')
    }
  }, [found, s.textarea, value])
  useLayoutEffect(() => {
    const el = s.textarea.current
    if (!bad || !el || !s.changed) return
    const height = parseFloat(getComputedStyle(el).lineHeight)
    const top = (bad - 1) * height
    if (top < el.scrollTop || top + height * 2 > el.scrollTop + el.clientHeight)
      el.scrollTop = Math.max(0, top - el.clientHeight / 3)
  }, [bad, s.textarea, s.changed])

  function close() {
    search(undefined)
    s.textarea.current?.focus({ preventScroll: true })
  }
  function open() {
    if (looking) return close()
    const el = s.textarea.current!
    const selected = value.slice(el.selectionStart, el.selectionEnd)
    search(selected.length <= 80 && !selected.includes('\n') ? selected : '')
    move(0)
  }
  function next(back = false) {
    if (results.length) move((active + (back ? -1 : 1) + results.length) % results.length)
    input.current?.focus()
  }
  const current = cursor.line
  return (
    <div
      className="ms-editor"
      data-escape-local={looking ? '' : undefined}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (looking && e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          close()
        } else if (
          looking &&
          (e.key === 'F3' || (e.target === input.current && e.key === 'Enter' && !e.ctrlKey && !e.metaKey))
        ) {
          e.preventDefault()
          e.stopPropagation()
          next(e.shiftKey)
        }
      }}
    >
      <header className="ms-code-actions">
        <button
          className="ms-source-find"
          aria-pressed={looking}
          type="button"
          aria-label={t('원문 찾기')}
          data-ui-hint={t('원문 찾기 · Ctrl/⌘ F')}
          onClick={open}
        >
          <Search />
        </button>
        <span className="ms-code-state" data-changed={s.changed || undefined}>
          <i />
          {d.busy ? t('확인 중') : s.changed ? t('미적용') : t('적용됨')}
        </span>
        <button
          disabled={!s.changed}
          data-ui-hint={t('마지막 적용본으로 되돌리기')}
          onClick={() => {
            s.write(undefined)
            d.cancel()
          }}
        >
          {t('되돌리기')}
        </button>
        <button
          className="km-primary"
          disabled={d.busy || !s.changed}
          data-ui-hint={t('원문 적용 · Ctrl/⌘ Enter')}
          onClick={() => void s.editCode()}
        >
          {t('원문 적용')}
          <CornerDownLeft />
        </button>
      </header>
      {looking && (
        <div className="ms-source-search ms-search">
          <input
            ref={input}
            role="searchbox"
            aria-label={t('원문 검색')}
            spellCheck={false}
            placeholder={t('내용 또는 :행 번호')}
            autoComplete="off"
            value={query}
            onChange={(e) => {
              search(e.target.value)
              move(0)
            }}
          />
          <small aria-live="polite">
            {query && (results.length ? active + 1 + ' / ' + results.length : t('없음'))}
          </small>
          <button
            aria-label={t('이전 일치 항목')}
            data-ui-hint={t('이전 · Shift Enter')}
            disabled={!results.length}
            onClick={() => next(true)}
          >
            <ArrowUp />
          </button>
          <button
            aria-label={t('다음 일치 항목')}
            data-ui-hint={t('다음 · Enter')}
            disabled={!results.length}
            onClick={() => next()}
          >
            <ArrowDown />
          </button>
          <button aria-label={t('원문 검색 닫기')} data-ui-hint={t('닫기 · Esc')} onClick={close}>
            <X />
          </button>
        </div>
      )}
      <div
        className="ms-codebox"
        data-error={bad === current || undefined}
        style={{ '--cursor-row': current - 1, '--line-digits': String(lines).length } as CSSProperties}
      >
        <div className="ms-gutter" aria-hidden="true">
          <div ref={gutter}>
            {numbers}
            <b>{current}</b>
            {bad && bad !== current && <strong style={{ '--error-row': bad - 1 } as CSSProperties}>{bad}</strong>}
          </div>
        </div>
        <textarea
          ref={s.textarea}
          wrap="off"
          aria-label={t('KICEDraw 원문')}
          autoCorrect="off"
          spellCheck={false}
          autoCapitalize="off"
          aria-invalid={!!d.error}
          value={value}
          onScroll={(e) => {
            if (gutter.current) gutter.current.style.transform = 'translateY(-' + e.currentTarget.scrollTop + 'px)'
          }}
          onSelect={(e) => point(location(e.currentTarget.value, e.currentTarget.selectionStart))}
          onChange={(e) => {
            d.cancel()
            s.write(e.currentTarget.value === d.mark.dsl ? undefined : e.currentTarget.value)
            point(location(e.currentTarget.value, e.currentTarget.selectionStart))
          }}
        />
      </div>
      {d.error && (
        <div className="ms-code-error" role="alert">
          <AlertTriangle />
          <span>{d.error.message}</span>
          <button aria-label={t('메시지 닫기')} onClick={() => d.warn(undefined)}>
            <X />
          </button>
          {bad != null && (
            <button
              onClick={() => {
                search(undefined)
                s.source(bad - 1)
              }}
            >
              {t('해당 줄')}
            </button>
          )}
        </div>
      )}
      <footer>
        <span>{t('KICEDraw · {0}행', lines)}</span>
        <span>
          {t('{0}행 {1}열', current, cursor.column)}
        </span>
        <span>Ctrl/⌘ + Enter</span>
        {!s.changed && !d.busy && <Check />}
      </footer>
    </div>
  )
}
