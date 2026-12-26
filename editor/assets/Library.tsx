import { t, locale, localeTag } from '../../src/i18n/index'
import { SearchSelect } from '@/components/ui/search-select'
import { LibraryPreview } from './LibraryPreview'
import { libraryIndex } from '../../src/workspace/figure-search'
import { useCollections, type Shelf } from './useCollections'
import './library.css'
import { LibraryItem } from './LibraryItem'
import { editorError } from '../workspace/analytics'
import { scienceFormats, type FigureFormat } from '../science-catalog'
import { useEffect, useMemo, useState, useRef, type KeyboardEvent } from 'react'
import {
  SquarePen,
  FolderOpen,
  LayoutGrid,
  Search,
  Upload,
  Layers2,
  PencilRuler,
  ImagePlus,
  History,
  Star,
  X,
  RotateCcw,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import { Input } from '../components/ui/input'
import { Button } from '../components/ui/button'
import { readReference, type ReferenceImage } from './Reference'
import { exams, readEntry, readFigure, readOriginal, recordChoice, type Entry, type LibraryMode } from './library-data'

// Korean names are the filter values; translate them only when shown.
const formats = { geographic: '좌표 지도', circuit: '회로도', mathDiagram: '수학 작도', ...scienceFormats, bitmapPlate: '삽화·주석' }
const catalogs = new WeakMap<Entry[], ReturnType<typeof libraryIndex<Entry>>>()
export function findInLibrary(rows: Entry[]) {
  const cached = catalogs.get(rows)
  if (cached) return cached
  const search = libraryIndex(rows, (r) => {
    const keys = r.formats ?? (r.format ? [r.format] : [])
    const names = keys.map((f) => formats[f])
    const translated = locale() === 'ko' ? [] : [...names, r.subject, r.mode, r.sub].map((name) => t(name))
    return [...keys, ...names, ...translated]
  })
  catalogs.set(rows, search)
  return search
}
const unique = <T,>(items: T[]) => Array.from(new Set(items))
const modesOfUse = [
  ['open', t('도판 열기'), FolderOpen, t('기존 도판을 열어 편집합니다. 이미지 도판은 한 장의 레이어로 열립니다.')],
  ['blank', t('백지에서 그리기'), PencilRuler, t('원본 크기의 빈 아트보드를 만들고 원본을 옆에 띄웁니다.')],
  ['reference', t('원본만 참조'), Layers2, t('지금 그리던 작업을 유지하면서 원본을 옆에 띄웁니다.')],
] as const
export function Library({
  initialMode,
  initialSearch,
  refer,
  rows,
  close,
  open,
  upload,
}: {
  rows: Entry[]
  initialMode: LibraryMode
  initialSearch?: {query: string; preview?: number}
  refer: (source: ReferenceImage, fresh: boolean) => void
  close: () => void
  open: (id: string, content: Promise<unknown>, preferred?: FigureFormat) => void
  upload: () => void
}) {
  const [intent, useAs] = useState(initialMode)
  const [error, warn] = useState('')
  const [copied, announce] = useState<{ message: string; manual?: string }>()
  useEffect(() => {
    if (!copied || copied.manual) return
    const timer = window.setTimeout(() => announce(undefined), 2800)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function choose(r: Entry, thumbnail: HTMLImageElement, mode: LibraryMode | 'layers' = intent) {
    if (mode === 'layers') {
      shelves.visit(r.id)
      return open(r.id + '-layers', readFigure(r.id + '.layers'))
    }
    recordChoice(r, mode)
    if (mode === 'open') {
      shelves.visit(r.id)
      const preferred = r.formats?.find((f) => formats[f] === kind) ?? r.format
      return open(r.id, readEntry(r), preferred)
    }
    try {
      const image = await readOriginal(r, thumbnail)
      if (thumbnail.isConnected) {
        shelves.visit(r.id)
        refer(image, mode === 'blank')
      }
    } catch {
      editorError('library')
      warn(t('원본을 불러올 수 없습니다. 다시 선택해 주세요.'))
    }
  }
  const [mode, setMode] = useState(''),
    [sub, setSub] = useState(''),
    [subject, setSubject] = useState(''),
    [year, setYear] = useState(''),
    [exam, setExam] = useState(''),
    [kind, setKind] = useState(''),
    [search, setSearch] = useState(initialSearch?.query ?? '')
  const [limit, setLimit] = useState(36)
  const shelves = useCollections()
  const [shelf, showShelf] = useState<Shelf>()
  const [peek, preview] = useState<number | undefined>(initialSearch?.preview)
  const searchBox = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const modes = useMemo(() => unique(rows.map((r) => r.mode)), [rows])
  const find = findInLibrary(rows)
  const only = shelf && shelves[shelf]
  const filtered = useMemo(
    () => find({ mode, sub, subject, year, exam, kind, query: search, only }),
    [find, mode, sub, subject, year, exam, kind, search, only],
  )
  const current = peek === undefined || !filtered.length ? undefined : Math.min(filtered.length - 1, peek)
  const hasFilters = !!(sub || subject || year || exam || kind || search)
  const title = shelf === 'saved' ? t('즐겨찾기') : shelf === 'recent' ? t('최근 사용') : (mode ? t(mode) : t('전체 기출'))
  useEffect(() => setLimit(36), [mode, sub, subject, year, exam, kind, search, shelf])
  useEffect(() => {
    if (!filtered.length) preview(undefined)
  }, [filtered])
  function reset() {
    setSearch('')
    setSub('')
    setSubject('')
    setYear('')
    setExam('')
    setKind('')
  }
  function browse(next: string, saved?: Shelf) {
    setMode(next)
    showShelf(saved)
    setSub('')
  }
  function focusCard(i: number) {
    if (!list.current || i < 0 || i >= filtered.length) return
    const focus = () => {
      const card = list.current?.querySelectorAll<HTMLButtonElement>('.library-card')[i]
      if (card) {
        card.focus({ preventScroll: true })
        card.scrollIntoView({ block: 'nearest' })
      } else searchBox.current?.focus()
    }
    if (i < limit) focus()
    else {
      setLimit(Math.max(limit + 48, i + 1))
      requestAnimationFrame(focus)
    }
  }
  function keyboard(e: KeyboardEvent<HTMLDivElement>) {
    if (
      peek !== undefined ||
      e.defaultPrevented ||
      e.nativeEvent.isComposing ||
      e.nativeEvent.keyCode === 229 ||
      e.metaKey ||
      e.altKey ||
      e.ctrlKey
    )
      return
    const el = e.target as HTMLElement
    if (el.closest('[role=combobox],[data-select-popup],[role=menu]')) return
    if (el === searchBox.current) {
      if (!filtered.length) return
      if (e.key === 'Enter') {
        e.preventDefault()
        preview(0)
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        focusCard(0)
      }
      return
    }
    if (el.closest('input,textarea')) return
    if (e.key === '/') {
      e.preventDefault()
      searchBox.current?.select()
      return
    }
    if (!el.matches('.library-card') || !list.current) return
    const cards = Array.from(list.current.querySelectorAll('.library-card'))
    const i = cards.indexOf(el)
    const columns = getComputedStyle(list.current).gridTemplateColumns.split(' ').length
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key]
    if (step === undefined) return
    e.preventDefault()
    if (i + step < 0 && e.key === 'ArrowUp') searchBox.current?.focus()
    else if (i + step >= 0) focusCard(Math.min(filtered.length - 1, i + step))
  }
  function filter(title: string, value: string, change: (v: string) => void, opts: string[]) {
    return (
      <SearchSelect aria-label={title} value={value} onValueChange={change}>
        <option value="">{title}</option>
        {opts.map((v) => (
          <option key={v} value={v}>
            {exams[v] ?? t(v)}
          </option>
        ))}
      </SearchSelect>
    )
  }
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent
        className="library sm:max-w-[1100px]"
        onKeyDown={keyboard}
        onOpenAutoFocus={(e) => {
          if (matchMedia('(pointer: fine)').matches) {
            e.preventDefault()
            searchBox.current?.focus()
          }
        }}
      >
        <header>
          <FolderOpen />
          <DialogTitle>{t('기출 라이브러리')}</DialogTitle>
          <Button variant="secondary" size="sm" onClick={upload}>
            <Upload />
            {t('JSON 열기')}
          </Button>
        </header>
        <DialogDescription className="sr-only">
          {t('기출을 선택해 편집을 시작합니다. 이미지는 원본 이미지 레이어로 열립니다.')}
        </DialogDescription>
        <div className="reference-action">
          <div className="reference-picks" aria-label={t('도판 사용 방법')} role="group">
            {modesOfUse.map(([key, label, Icon]) => (
              <button
                key={key}
                aria-pressed={key === intent}
                onClick={() => {
                  warn('')
                  useAs(key)
                }}
              >
                <Icon />
                {label}
              </button>
            ))}
          </div>
          <p>{modesOfUse.find(([key]) => intent === key)?.[3]}</p>
          {intent !== 'open' && (
            <>
              <Button variant="secondary" size="sm" className="load-source" asChild>
                <label>
                  <ImagePlus />{t('내 이미지')}
                  <input
                    type="file"
                    hidden
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const el = e.currentTarget,
                        file = el.files?.[0]
                      el.value = ''
                      if (!file) return
                      try {
                        const image = await readReference(file)
                        if (el.isConnected) refer(image, intent === 'blank')
                        else URL.revokeObjectURL(image.src)
                      } catch (err) {
                        warn((err as Error).message)
                      }
                    }}
                  />
                </label>
              </Button>
            </>
          )}
          {error && <span role="alert">{error}</span>}
        </div>
        <div className="browse">
          <nav aria-label={t('기출 모음')}>
            <button className={!mode && !shelf ? 'chosen' : ''} onClick={() => browse('')}>
              <LayoutGrid />{t(' 전체 기출')}
            </button>
            <button className={shelf === 'saved' ? 'chosen' : ''} onClick={() => browse('', 'saved')}>
              <Star />{t(' 즐겨찾기 ')}{!!shelves.saved.length && <small>{shelves.saved.length}</small>}
            </button>
            <button className={shelf === 'recent' ? 'chosen' : ''} onClick={() => browse('', 'recent')}>
              <History />{t(' 최근 사용')}
            </button>
            <div className="library-rule" />
            {modes.map((v) => (
              <button key={v} className={v === mode ? 'chosen' : ''} onClick={() => browse(v)}>
                {t(v)}
              </button>
            ))}
          </nav>
          <section>
            <div className="filters">
              <div className="search">
                <Search />
                <Input
                  ref={searchBox}
                  aria-label={t('기출 검색')}
                  placeholder={t('기출, 과목, 도판 유형 검색')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search ? (
                  <button
                    className="library-clear"
                    aria-label={t('기출 검색어 지우기')}
                    onClick={() => {
                      setSearch('')
                      searchBox.current?.focus()
                    }}
                  >
                    <X />
                  </button>
                ) : (
                  <kbd>/</kbd>
                )}
              </div>
              {filter(
                t('전체 유형'),
                sub,
                setSub,
                unique(rows.filter((r) => !mode || mode === r.mode).map((r) => r.sub)),
              )}
              {filter(t('전체 과목'), subject, setSubject, unique(rows.map((r) => r.subject)).sort())}
              {filter(
                t('전체 연도'),
                year,
                setYear,
                unique(rows.map((r) => String(r.year)))
                  .sort()
                  .reverse(),
              )}
              {filter(t('전체 시험'), exam, setExam, Object.keys(exams).filter((key) => rows.some((row) => row.exam === key)))}
              {filter(t('전체 형식'), kind, setKind, ['JSON', ...Object.values(formats), '이미지'])}
            </div>
            <div className="summary">
              <strong role="status">
                {title} · {filtered.length.toLocaleString(localeTag())}
              </strong>
              {(!kind || ['JSON', '이미지'].includes(kind)) && (
                <button
                  className="library-editable"
                  aria-label={t('편집 가능만 보기')}
                  aria-pressed={kind === 'JSON'}
                  onClick={() => setKind(kind === 'JSON' ? '' : 'JSON')}
                >
                  <SquarePen />{t(' 편집 가능')}
                </button>
              )}
              {hasFilters && (
                <button className="library-reset" onClick={reset}>
                  <RotateCcw />{t(' 초기화')}
                </button>
              )}
              {shelf === 'recent' && !!shelves.recent.length && (
                <button className="library-reset" onClick={shelves.clearRecent}>
                  {t('기록 지우기')}
                </button>
              )}
              {copied ? (
                <>
                  <span className="link-copied" role="status">
                    {copied.message}
                  </span>
                  {copied.manual && (
                    <input
                      readOnly
                      aria-label={t('기출 링크')}
                      value={copied.manual}
                      onFocus={(e) => e.target.select()}
                      onClick={(e) => e.currentTarget.select()}
                    />
                  )}
                </>
              ) : (
                <span className="library-hint">
                  {shelves.temporary ? (
                    t('이 창에서만 저장됩니다.')
                  ) : intent !== 'open' ? (
                    t('참조 이미지는 내보내기에 포함되지 않습니다.')
                  ) : (
                    <>
                      <kbd>↑</kbd>
                      <kbd>↓</kbd>{t(' 이동 ')}<kbd>Space</kbd>{t(' 미리보기')}
                    </>
                  )}
                </span>
              )}
            </div>
            <div
              className="results"
              ref={list}
              key={[shelf, mode, sub, subject, year, exam, kind, search].join('/')}
            >
              {filtered.slice(0, limit).map((r, i) => (
                <LibraryItem
                  key={r.id}
                  row={r}
                  preview={() => preview(i)}
                  saved={shelves.saved.includes(r.id)}
                  toggle={() => shelves.toggle(r.id)}
                  choose={choose}
                  copied={(message, manual) => announce({ message, manual })}
                  badge={
                    r.formats?.some((f) => formats[f] === kind)
                      ? t(kind)
                      : r.format
                        ? t(formats[r.format])
                        : r.editable
                          ? r.parameterCount ? t('변수 {0}개', r.parameterCount) : 'JSON'
                          : r.pixelLayers ? t('픽셀 {0}층', r.pixelLayers) : t('이미지')
                  }
                />
              ))}
              {!filtered.length && (
                <div className="no-figures">
                  <p>
                    {shelf && !only?.length
                      ? shelf === 'saved'
                        ? t('기출 카드의 별을 눌러 자주 쓰는 도판을 모아 보세요.')
                        : t('사용한 기출이 여기에 표시됩니다.')
                      : t('검색 결과가 없습니다.')}
                  </p>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      reset()
                      browse('')
                    }}
                  >
                    {shelf && !only?.length ? t('전체 기출 보기') : t('검색과 필터 지우기')}
                  </Button>
                </div>
              )}
              {limit < filtered.length && (
                <Button className="col-span-full" variant="secondary" onClick={() => setLimit(limit + 48)}>
                  {t('더 보기')}
                </Button>
              )}
            </div>
          </section>
        </div>
        {current !== undefined && (
          <LibraryPreview
            row={filtered[current]}
            position={current}
            total={filtered.length}
            move={(step) => preview(Math.max(0, Math.min(filtered.length - 1, current + step)))}
            close={() => preview(undefined)}
            restore={() => focusCard(current)}
            intent={intent}
            choose={choose}
            saved={shelves.saved.includes(filtered[current].id)}
            toggle={() => shelves.toggle(filtered[current].id)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
