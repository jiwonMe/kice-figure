import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { Check, CheckCheck, EyeOff, LocateFixed, Scan, Search, Spline, X } from 'lucide-react'
import { ContextMenu } from 'radix-ui'
import { countries } from '../../../src/maps/map-places'
import { inScope, pairId } from '../../../src/maps/boundaries/network'
import type { WorldMapMark } from '../../../src/maps/world-types'
import { modifier, union, type Studio } from '../useMapStudio'
import { useRowWindow } from '../useRowWindow'
import { BoundaryContext } from './BoundarySurface'

const names = new Map(
  countries.map((p) => [p.id, [p.id, p.name, ...(p.alias ?? [])].join(' ').normalize('NFKC').toLowerCase()]),
)
type Tab = 'all' | 'here' | 'edited'
export function BoundaryList({ s, m }: { s: Studio; m: WorldMapMark }) {
  const [text, search] = useState('')
  const [tab, filter] = useState<Tab>('all')
  const b = s.border
  const edits = useMemo(() => new Map(m.borderOverrides?.map((q) => [pairId(...q.ids), q])), [m.borderOverrides])
  const rows = useMemo(() => {
    const terms = text
      .normalize('NFKC')
      .trim()
      .toLowerCase()
      .split(/[\s·,，/–—-]+/)
      .filter(Boolean)
    return b.pairs.filter((p) => {
      if ((tab === 'edited' && !edits.has(p.id)) || (tab === 'here' && !b.visible.has(p.id))) return false
      return terms.every((q) => p.ids.some((a) => names.get(a)?.includes(q) || a === q))
    })
  }, [tab, text, b.pairs, b.visible, edits])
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
    b.select('borders', [id])
    b.frame([id])
    s.side('canvas')
  }
  function pick(e: MouseEvent, id: string) {
    if (e.shiftKey && anchor.current) {
      const first = rows.findIndex((q) => q.id === anchor.current)
      const last = rows.findIndex((q) => q.id === id)
      if (first !== -1 && last !== -1) {
        const span = rows.slice(Math.min(first, last), Math.max(first, last) + 1).map((q) => q.id)
        b.select('borders', union(b.edges, first > last ? span.reverse() : span))
        return
      }
    }
    b.choose(id, modifier(e) || s.additive)
    anchor.current = id
  }
  return (
    <>
      <div className="ms-list-head">
        <div className="ms-tabs" role="group" aria-label="국경선 목록 범위">
          {(
            [
              ['all', '전체'],
              ['here', '화면 안'],
              ['edited', '수정됨'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} aria-pressed={tab === k} onClick={() => filter(k)}>
              {label}
            </button>
          ))}
          <button
            aria-label="검색된 국경선 모두 선택"
            disabled={!rows.length}
            title={rows.length + '개 국경선 선택'}
            onClick={(e) =>
              b.select(
                'borders',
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
            aria-label="국경선 검색"
            placeholder="국가명 한 개 또는 두 개"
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
              aria-label="국경선 검색 지우기"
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
          <span role="status">국경선 {rows.length}개</span>
          <span>{selected.size ? selected.size + '개 선택' : '두 번 눌러 확대'}</span>
        </div>
      </div>
      <ContextMenu.Root>
        <ContextMenu.Trigger asChild>
          <div className="ms-places" ref={w.ref} onPointerLeave={() => b.hover('')}>
            {!rows.length && (
              <div className="ms-empty">
                {text
                  ? '일치하는 육상 국경선이 없습니다.'
                  : tab === 'here'
                    ? '현재 도곽 안에 국경선이 없습니다.'
                    : '따로 설정한 국경선이 없습니다.'}
                {tab !== 'all' && <button onClick={() => filter('all')}>전체에서 찾기</button>}
              </div>
            )}
            {!!w.before && <div style={{ height: w.before }} />}
            {rows.slice(w.first, w.end).map((q) => {
              const changed = edits.get(q.id),
                active = selected.has(q.id),
                here = b.visible.has(q.id)
              const hidden =
                !m.borders || changed?.hidden || (!changed && m.borderOverridesOnly) || !inScope(m, q.ids)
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
                    aria-label={q.name + ' 국경선'}
                    title={
                      q.name +
                      (hidden ? ' · 인쇄에서 숨김' : '') +
                      (!here ? ' · 지도 밖' : '') +
                      ' · 두 번 눌러 확대'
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
                    <span className="ms-name">{q.name}</span>
                    {!here && <LocateFixed />}
                  </button>
                  <button
                    className="ms-add"
                    aria-label={q.name + ' 확대'}
                    title="두 나라가 보이도록 이동"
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
          선택 국경선 확대
        </button>
        <button
          onClick={() => {
            b.select('borders')
            s.side('options')
          }}
        >
          <Spline />
          기본선 설정
        </button>
      </div>
    </>
  )
}
