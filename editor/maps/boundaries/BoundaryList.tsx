import { t } from '../../../src/i18n/index'
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { Check, CheckCheck, EyeOff, LocateFixed, Scan, Search, Spline, X } from 'lucide-react'
import { ContextMenu } from 'radix-ui'
import { modifier, union, type Studio } from '../useMapStudio'
import { useRowWindow } from '../useRowWindow'
import { BoundaryContext } from './BoundarySurface'

type Tab = 'all' | 'here' | 'edited'
export function BoundaryList({ s }: { s: Studio }) {
  const [text, search] = useState('')
  const [tab, filter] = useState<Tab>('all')
  const b = s.border
  const { edits, category } = b
  const rows = useMemo(() => {
    const match = b.find(text)
    return b.pairs.filter((p) => {
      if ((tab === 'edited' && !edits.has(p.id)) || (tab === 'here' && !b.visible.has(p.id))) return false
      return match(p)
    })
  }, [tab, text, b.pairs, b.visible, edits, b.find])
  const w = useRowWindow(rows.length, 32, 80)
  const anchor = useRef('')
  const previous = useRef<HTMLElement | null>(null)
  const selected = new Set(b.edges)
  const current = b.edges.at(-1)
  useEffect(() => {
    w.ref.current?.scrollTo({ top: 0 })
    anchor.current = ''
  }, [tab, text])
  useEffect(() => {
    if (!current || w.ref.current?.matches(':hover')) return
    w.reveal(rows.findIndex((p) => p.id === current))
  }, [current])
  function go(id: string) {
    b.select(b.listLayer, [id])
    b.frame([id])
    s.side('canvas')
  }
  function pick(e: MouseEvent, id: string) {
    if (e.shiftKey && anchor.current) {
      const first = rows.findIndex((q) => q.id === anchor.current)
      const last = rows.findIndex((q) => q.id === id)
      if (first !== -1 && last !== -1) {
        const span = rows.slice(Math.min(first, last), Math.max(first, last) + 1).map((q) => q.id)
        b.select(b.listLayer, union(b.edges, first > last ? span.reverse() : span))
        return
      }
    }
    b.choose(id, modifier(e) || s.additive)
    anchor.current = id
  }
  return (
    <>
      <div className="ms-list-head">
        <div className="ms-tabs" role="group" aria-label={t('{0} 목록 범위', category)}>
          {(
            [
              ['all', t('전체')],
              ['here', t('화면 안')],
              ['edited', t('수정됨')],
            ] as const
          ).map(([k, label]) => (
            <button key={k} aria-pressed={tab === k} onClick={() => filter(k)}>
              {label}
            </button>
          ))}
          <button
            aria-label={t('검색된 {0} 모두 선택', category)}
            disabled={!rows.length}
            data-ui-hint="" aria-description={t('{0}개 {1} 선택', rows.length, category)}
            onClick={(e) =>
              b.select(
                b.listLayer,
                union(
                  modifier(e) ? b.edges : [],
                  rows.map((q) => q.id),
                ),
              )
            }
          >
            <CheckCheck />
          </button>
        </div>
        <div className="ms-filter">
          <Search />
          <input
            ref={s.search}
            aria-label={t('{0} 검색', category)}
            placeholder={b.local ? t('지역명 두 개 또는 코드') : t('국가명 한 개 또는 두 개')}
            value={text}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Enter' && rows.length) {
                e.preventDefault()
                const key = rows[0].id
                if (modifier(e)) b.choose(key, true)
                else if (!b.visible.has(key)) go(key)
                else b.choose(key)
                e.currentTarget.select()
              }
            }}
          />
          {text ? (
            <button
              aria-label={t('{0} 검색 지우기', category)}
              onClick={() => {
                search('')
                s.search.current?.focus()
              }}
            >
              <X />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
        <div className="mb-count">
          <span role="status">
            {t('{0} {1}개', category, rows.length)}
          </span>
          <span>{selected.size ? t('{0}개 선택', selected.size) : t('두 번 눌러 확대')}</span>
        </div>
      </div>
      <ContextMenu.Root>
        <ContextMenu.Trigger asChild>
          <div className="ms-places" ref={w.ref} onPointerLeave={() => b.hover('')}>
            {!rows.length && (
              <div className="ms-empty">
                {text
                  ? b.local
                    ? t('맞닿은 지역을 찾을 수 없습니다.')
                    : t('일치하는 육상 국경선이 없습니다.')
                  : tab === 'here'
                    ? t('현재 도곽 안에 표시할 경계가 없습니다.')
                    : t('따로 설정한 선이 없습니다.')}
                {tab !== 'all' && <button onClick={() => filter('all')}>{t('전체에서 찾기')}</button>}
              </div>
            )}
            {!!w.before && <div style={{ height: w.before }} />}
            {rows.slice(w.first, w.end).map((q) => {
              const changed = edits.get(q.id),
                active = selected.has(q.id),
                here = b.visible.has(q.id)
              const hidden = b.hidden(q)
              return (
                <div
                  className="ms-place"
                  key={q.id}
                  data-edge={q.id}
                  data-selected={active || undefined}
                  data-hover={b.hot === q.id || undefined}
                  onPointerEnter={() => b.hover(q.id)}
                >
                  <button
                    aria-pressed={active}
                    aria-label={[q.group, q.name, category].filter(Boolean).join(' ')}
                    data-ui-hint="" aria-description={
                      t('{0}{1}{2}{3} · 두 번 눌러 확대', (q.group ? q.group + ' · ' : ''), q.name, (hidden ? t(' · 인쇄에서 숨김') : ''), (!here ? t(' · 지도 밖') : ''))
                    }
                    onClick={(e) => pick(e, q.id)}
                    onDoubleClick={() => go(q.id)}
                    onContextMenu={(e) => {
                      if (e.ctrlKey && e.button === 0) {
                        e.preventDefault()
                        return
                      }
                      previous.current = e.currentTarget
                      if (!active) b.choose(q.id, modifier(e))
                    }}
                  >
                    <span className="ms-order">
                      {active ? <Check /> : hidden ? <EyeOff /> : changed ? <Spline /> : null}
                    </span>
                    <span className="ms-name">
                      {q.group && <span className="mb-country">{q.group}</span>}
                      {q.name}
                    </span>
                    {!here && <LocateFixed />}
                  </button>
                  <button
                    className="ms-add"
                    aria-label={t('{0} 확대', q.name)}
                    data-ui-hint="" aria-description={b.local ? t('두 지역이 보이도록 이동') : t('두 나라가 보이도록 이동')}
                    onClick={() => go(q.id)}
                  >
                    <Scan />
                  </button>
                </div>
              )
            })}
            {!!w.after && <div style={{ height: w.after }} />}
          </div>
        </ContextMenu.Trigger>
        <BoundaryContext s={s} restore={() => previous.current?.focus({ preventScroll: true })} />
      </ContextMenu.Root>
      <div className="ms-list-bottom">
        <button
          disabled={!selected.size}
          onClick={() => {
            b.fit()
            s.side('canvas')
          }}
        >
          <Scan />
          {t('선택 {0} 확대', category)}
        </button>
        <button
          onClick={() => {
            b.select(b.listLayer, b.edges)
            s.side('options')
          }}
        >
          <Spline />
          {selected.size ? t('선택선 편집') : t('기본선 설정')}
        </button>
      </div>
    </>
  )
}
