import { t } from '../../src/i18n/index'
import { SearchField } from '@/components/ui/search-field'
import { SearchSelect } from '@/components/ui/search-select'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  DraftingCompass,
  LoaderCircle,
  ScanSearch,
  Search,
  SearchX,
} from 'lucide-react'
import { exams, readFigure, recordChoice } from '../assets/library-data'
import {
  categories,
  initialFilters,
  matchingSamples,
  paperSamples,
  type ExamplesPage,
  type Filters,
  type Sample,
} from './inspector/ExampleIndex'
import { message, type MathDraft } from './useMathDraft'
import './inspector/examples.css'

type Props = { draft: MathDraft; load: (dsl: string) => void; page: ExamplesPage }
const groups = Object.keys(categories) as Filters['group'][]

export function MathExamples({ draft: d, load, page }: Props) {
  const [filters, change] = useState(page.filters ?? initialFilters)
  const [index, move] = useState(page.index ?? 0)
  const [papers, store] = useState<Sample[]>()
  const [failed, report] = useState(false)
  const [attempt, retry] = useState(0)
  const [pending, opening] = useState<string>()
  const [warning, warn] = useState<string>()
  const [large, enlarge] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLElement>(null)
  const { query, group, year, exam } = filters
  const rows = useMemo(() => matchingSamples(papers ?? [], filters), [papers, filters])
  const active = Math.max(0, Math.min(rows.length - 1, index))
  const entry = rows[active]
  const years = useMemo(
    () => Array.from(new Set(papers?.flatMap((row) => ('paper' in row.source ? [row.source.paper.year] : [])))),
    [papers],
  )
  const showPapers = group === 'paper' || group === 'all'
  const busy = d.busy || !!pending
  useEffect(() => {
    let live = true
    const request = (page.request ??= paperSamples())
    request
      .then((items) => {
        if (live) store(items)
      })
      .catch(() => {
        if (page.request === request) delete page.request
        if (live) report(true)
      })
    return () => {
      live = false
    }
  }, [page, attempt])
  useLayoutEffect(() => {
    if (list.current && page.top != null) list.current.scrollTop = page.top
  }, [papers, page, large])
  useLayoutEffect(() => {
    page.filters = filters
    page.index = index
  }, [page, filters, index])
  useLayoutEffect(() => {
    if (large)
      pane.current
        ?.querySelector<HTMLButtonElement>('.ms-example-detail .km-primary')
        ?.focus({ preventScroll: true })
  }, [large])

  function filter(patch: Partial<Filters>) {
    page.top = 0
    if (list.current) list.current.scrollTop = 0
    enlarge(false)
    change({ ...filters, ...patch })
    warn(undefined)
    move(0)
  }
  function choose(i: number) {
    const next = (i + rows.length) % rows.length
    move(next)
    list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
  }
  function back() {
    enlarge(false)
    requestAnimationFrame(() => {
      const row = list.current?.children[active]
      row?.scrollIntoView({ block: 'nearest' })
      row?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
    })
  }
  async function open(item: Sample) {
    if (busy) return
    warn(undefined)
    if ('example' in item.source) return load(item.source.example.dsl)
    const { paper } = item.source
    opening(item.key)
    try {
      const sheet = (await readFigure(paper.id)).marks?.find((a: { type: string }) => a.type === 'mathDiagram')
      if (!pane.current?.isConnected) return
      if (!sheet?.dsl) throw Error(t('이 그림은 기출 패널에서 열 수 있습니다.'))
      recordChoice(paper, 'open')
      load(sheet.dsl)
    } catch (e) {
      warn(message(e))
    } finally {
      opening(undefined)
    }
  }
  function keyboard(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing || e.keyCode === 229 || (e.defaultPrevented && e.key !== 'Escape')) return
    const target = e.target as HTMLElement
    const onInput = target.matches('input[role=searchbox]')
    if (e.key === 'Escape' && large) {
      e.preventDefault()
      e.stopPropagation()
      back()
      return
    }
    if (e.key === 'Escape' && onInput) {
      e.preventDefault()
      e.stopPropagation()
      if (query) filter({ query: '' })
      else target.blur()
      return
    }
    if (!entry) return
    if (large) {
      if (onInput || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
      e.preventDefault()
      e.stopPropagation()
      choose(active + (e.key === 'ArrowLeft' ? -1 : 1))
      return
    }
    const row = target.closest<HTMLElement>('[data-example]')
    if (!row && !onInput) return
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      e.stopPropagation()
      const next = (row ? Number(row.dataset.example) : active) + (e.key === 'ArrowUp' ? -1 : 1)
      choose(next)
      if (row)
        list.current?.children[(next + rows.length) % rows.length]
          ?.querySelector<HTMLButtonElement>('button')
          ?.focus({ preventScroll: true })
    } else if (e.key === 'Enter' && (onInput || e.shiftKey)) {
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat) return
      if (e.shiftKey) {
        if (row) move(Number(row.dataset.example))
        enlarge(true)
      } else void open(entry)
    }
  }
  return (
    <section
      className="ms-examples"
      ref={pane}
      onKeyDown={keyboard}
      aria-label={t('작도 예제')}
      data-escape-local={large ? '' : undefined}
    >
      <div className="ms-search" data-escape-local="">
        <Search />
        <SearchField
          name={t('작도 예제 검색')}
          value={query}
          placeholder={t('삼각형, 2028 19번, ㅍㅁㅅ')}
          onValueChange={(query) => filter({ query })}
        />
      </div>
      {!large && (
        <div role="group" aria-label={t('작도 예제 종류')} className="ms-example-groups">
          {groups.map((k) => (
            <button type="button" key={k} aria-pressed={group === k} onClick={() => filter({ group: k })}>
              {categories[k]}
            </button>
          ))}
        </div>
      )}
      {!large && group === 'paper' && (
        <div className="ms-example-filters">
          <SearchSelect aria-label={t('기출 학년도')} value={year} onValueChange={(year) => filter({ year })}>
            <option value="">{t('전체 학년도')}</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {t('{0}학년도', y)}
              </option>
            ))}
          </SearchSelect>
          <SearchSelect aria-label={t('기출 시험')} value={exam} onValueChange={(exam) => filter({ exam })}>
            <option value="">{t('모든 시험')}</option>
            {Object.entries(exams).filter(([v]) => papers?.some(({ source }) => 'paper' in source && source.paper.exam === v)).map(([v, title]) => (
              <option value={v} key={v}>
                {title}
              </option>
            ))}
          </SearchSelect>
        </div>
      )}
      {warning && <p role="alert">{warning}</p>}
      {large && entry ? (
        <div className="ms-example-detail">
          <div>
            <button className="ms-back" onClick={back} data-ui-hint={t('목록으로 · Esc')}>
              <ArrowLeft />
              {t('목록')}
            </button>
            <span aria-live="polite">
              {active + 1} / {rows.length}
            </span>
            <button
              aria-label={t('이전 예제')}
              data-ui-hint={t('이전 예제 · ←')}
              disabled={rows.length === 1}
              onClick={() => choose(active - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label={t('다음 예제')}
              data-ui-hint={t('다음 예제 · →')}
              disabled={rows.length === 1}
              onClick={() => choose(active + 1)}
            >
              <ChevronRight />
            </button>
          </div>
          <article>
            {entry.thumbnail ? <img alt={entry.title} src={entry.thumbnail} /> : <DraftingCompass />}
            <small>{entry.caption}</small>
            <h3>{entry.title}</h3>
            {'paper' in entry.source && <p>{t(entry.source.paper.sub)}</p>}
          </article>
          <button className="km-primary" disabled={busy} onClick={() => void open(entry)}>
            {pending ? <LoaderCircle className="animate-spin" /> : <Check />}{t('작도판에서 열기')}
          </button>
          <p>{t('현재 작도를 교체합니다. 실행 취소로 복원할 수 있어요.')}</p>
        </div>
      ) : (
        <>
          {query && entry && (
            <span className="sr-only" role="status">
              {entry.title} · {entry.caption}
            </span>
          )}
          <div className="ms-results">
            <span aria-live="polite">{t('{0}개', rows.length)}</span>
            <small>{t('Enter 열기 · Shift + Enter 미리보기')}</small>
          </div>
          {showPapers && failed && (
            <div className="ms-library-error" role="status">
              {t('기출을 불러오지 못했어요.')}
              <button
                onClick={() => {
                  report(false)
                  retry((n) => n + 1)
                }}
              >
                {t('다시 시도')}
              </button>
            </div>
          )}
          <div
            className="ms-list scroll"
            ref={list}
            onScroll={(e) => {
              page.top = e.currentTarget.scrollTop
            }}
          >
            {rows.map((item, i) => (
              <div className="ms-sample" key={item.key} data-example={i} data-active={i === active || undefined}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    move(i)
                    void open(item)
                  }}
                  data-ui-hint={item.title + ' · ' + item.caption}
                  aria-description={t('현재 작도를 교체합니다. 실행 취소로 복원할 수 있어요.')}
                >
                  {item.thumbnail ? <img loading="lazy" src={item.thumbnail} alt="" /> : <DraftingCompass />}
                  <span>
                    {item.title}
                    <small>{item.caption}</small>
                  </span>
                </button>
                <button
                  className="ms-inspect-example"
                  aria-label={t('{0} 미리보기', item.title)}
                  data-ui-hint={t('크게 보기 · Shift + Enter')}
                  onClick={() => {
                    move(i)
                    enlarge(true)
                  }}
                  disabled={busy}
                >
                  {pending === item.key ? <LoaderCircle className="animate-spin" /> : <ScanSearch />}
                </button>
              </div>
            ))}
            {!rows.length &&
              (showPapers && !papers ? (
                !failed && (
                  <p role="status">
                    <LoaderCircle className="animate-spin" />{t(' 기출을 불러오는 중')}
                  </p>
                )
              ) : (
                <div className="ms-empty-results">
                  <SearchX />
                  <p>{t('조건에 맞는 작도가 없습니다.')}</p>
                  <button onClick={() => filter(initialFilters)}>{t('모든 예제 보기')}</button>
                </div>
              ))}
          </div>
          <p className="ms-sample-tip">{t('선택하면 현재 작도가 바뀝니다. 실행 취소로 복원할 수 있어요.')}</p>
        </>
      )}
    </section>
  )
}
