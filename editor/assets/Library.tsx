import { SearchSelect } from '@/components/ui/search-select'
import { LibraryItem } from './LibraryItem'
import { editorError } from '../workspace/analytics'
import { scienceFormats, type FigureFormat } from '../science-catalog'
import { useEffect, useMemo, useState } from 'react'
import { FolderOpen, LayoutGrid, Search, Upload, Layers2, PencilRuler, ImagePlus } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import { Input } from '../components/ui/input'
import { Button } from '../components/ui/button'
import { readReference, type ReferenceImage } from './Reference'
import {
  caption,
  exams,
  readEntry,
  readOriginal,
  recordChoice,
  type Entry,
  type LibraryMode,
} from './library-data'

const formats = { geographic: '좌표 지도', circuit: '회로도', mathDiagram: '수학 작도', ...scienceFormats }
const unique = <T,>(items: T[]) => Array.from(new Set(items))
const norm = (s: string) => s.normalize('NFKC').replace(/\s/g, '').toLowerCase()
const modesOfUse = [
  ['open', '도판 열기', FolderOpen, '기존 도판을 열어 편집합니다. 이미지 도판은 한 장의 레이어로 열립니다.'],
  ['blank', '백지에서 그리기', PencilRuler, '원본 크기의 빈 아트보드를 만들고 원본을 옆에 띄웁니다.'],
  ['reference', '원본만 참조', Layers2, '지금 그리던 작업을 유지하면서 원본을 옆에 띄웁니다.'],
] as const
export function Library({
  initialMode,
  refer,
  rows,
  close,
  open,
  upload,
}: {
  rows: Entry[]
  initialMode: LibraryMode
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

  async function choose(r: Entry, thumbnail: HTMLImageElement, mode: LibraryMode = intent) {
    recordChoice(r, mode)
    if (mode === 'open') {
      const preferred = r.formats?.find((f) => formats[f] === kind) ?? r.format
      return open(r.id, readEntry(r), preferred)
    }
    try {
      const image = await readOriginal(r, thumbnail)
      if (thumbnail.isConnected) refer(image, mode === 'blank')
    } catch {
      editorError('library')
      warn('원본을 불러올 수 없습니다. 다시 선택해 주세요.')
    }
  }
  const [mode, setMode] = useState(''),
    [sub, setSub] = useState(''),
    [subject, setSubject] = useState(''),
    [year, setYear] = useState(''),
    [exam, setExam] = useState(''),
    [kind, setKind] = useState(''),
    [search, setSearch] = useState('')
  const [limit, setLimit] = useState(36)
  const modes = unique(rows.map((r) => r.mode))
  const filtered = useMemo(() => {
    const seen = new Map<string, Entry>()
    const keywords = search.trim().split(/\s+/).filter(Boolean).map(norm)
    for (const r of rows) {
      const available = r.formats ?? (r.format ? [r.format] : [])
      if (
        (mode && mode !== r.mode) ||
        (sub && sub !== r.sub) ||
        (subject && subject !== r.subject) ||
        (year && +year !== r.year) ||
        (exam && exam !== r.exam) ||
        (kind &&
          (kind === 'JSON'
            ? !r.editable
            : kind === '이미지'
              ? r.editable
              : !available.some((f) => formats[f] === kind)))
      )
        continue
      if (keywords.length) {
        const fields = norm(
          [
            r.id,
            caption(r),
            r.exam === 'SAMPLE' ? '수능 예비문항 예시문항' : '',
            r.mode,
            r.sub,
            r.evidence,
            r.terms,
            ...available,
            ...available.map((type) => formats[type]),
          ].join(' '),
        )
        if (!keywords.every((k) => (/^\d+번$/.test(k) ? k === r.number + '번' : fields.includes(k)))) continue
      }
      if (!seen.has(r.id) || r.placement !== '부도구') seen.set(r.id, r)
    }
    return [...seen.values()].sort(
      (a, b) => Number(b.editable) - Number(a.editable) || b.year - a.year || a.id.localeCompare(b.id),
    )
  }, [rows, mode, sub, subject, year, exam, kind, search])
  useEffect(() => setLimit(36), [filtered])
  function filter(title: string, value: string, change: (v: string) => void, opts: string[]) {
    return (
      <SearchSelect aria-label={title} value={value} onValueChange={change}>
        <option value="">{title}</option>
        {opts.map((v) => (
          <option key={v} value={v}>
            {exams[v] ?? v}
          </option>
        ))}
      </SearchSelect>
    )
  }
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent className="library sm:max-w-[1100px]">
        <header>
          <FolderOpen />
          <DialogTitle>기출 라이브러리</DialogTitle>
          <Button variant="secondary" size="sm" onClick={upload}>
            <Upload />
            JSON 열기
          </Button>
        </header>
        <DialogDescription className="sr-only">
          기출을 선택해 편집을 시작합니다. 이미지는 원본 이미지 레이어로 열립니다.
        </DialogDescription>
        <div className="reference-action">
          <div className="reference-picks" aria-label="도판 사용 방법" role="group">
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
                  <ImagePlus />내 이미지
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
          <nav>
            {['', ...modes].map((v) => (
              <button
                key={v}
                className={v === mode ? 'chosen' : ''}
                onClick={() => {
                  setMode(v)
                  setSub('')
                }}
              >
                {v || (
                  <>
                    <LayoutGrid />
                    전체 기출
                  </>
                )}
              </button>
            ))}
          </nav>
          <section>
            <div className="filters">
              <div className="search">
                <Search />
                <Input
                  placeholder="기출, 과목, 도판 유형 검색"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              {filter(
                '전체 유형',
                sub,
                setSub,
                unique(rows.filter((r) => !mode || mode === r.mode).map((r) => r.sub)),
              )}
              {filter('전체 과목', subject, setSubject, unique(rows.map((r) => r.subject)).sort())}
              {filter(
                '전체 연도',
                year,
                setYear,
                unique(rows.map((r) => String(r.year)))
                  .sort()
                  .reverse(),
              )}
              {filter('전체 시험', exam, setExam, Object.keys(exams))}
              {filter('전체 형식', kind, setKind, ['JSON', ...Object.values(formats), '이미지'])}
            </div>
            <div className="summary">
              <strong>
                {mode || '전체 기출'} · {filtered.length.toLocaleString()}
              </strong>
              {copied ? (
                <>
                  <span className="link-copied" role="status">
                    {copied.message}
                  </span>
                  {copied.manual && (
                    <input
                      readOnly
                      aria-label="기출 링크"
                      value={copied.manual}
                      onFocus={(e) => e.target.select()}
                      onClick={(e) => e.currentTarget.select()}
                    />
                  )}
                </>
              ) : (
                <span>
                  {intent !== 'open'
                    ? '참조 이미지는 내보내는 파일에 포함되지 않습니다.'
                    : kind === formats.circuit || mode.includes('회로')
                      ? '회로도는 접속점을 드래그하거나 데이터 탭에서 연결을 편집합니다.'
                      : kind === formats.geographic || mode.includes('지도')
                        ? '좌표 지도는 경위도 또는 행정구역 코드로 편집합니다.'
                        : 'JSON 도판을 열면 속성과 데이터 탭에서 내용을 바꿀 수 있습니다.'}
                </span>
              )}
            </div>
            <div className="results" key={[mode, sub, subject, year, exam, kind, search].join('/')}>
              {filtered.slice(0, limit).map((r) => (
                <LibraryItem
                  key={r.id}
                  row={r}
                  choose={choose}
                  copied={(message, manual) => announce({ message, manual })}
                  badge={
                    r.formats?.some((f) => formats[f] === kind)
                      ? kind
                      : r.format
                        ? formats[r.format]
                        : r.editable
                          ? 'JSON'
                          : '이미지'
                  }
                />
              ))}
              {!filtered.length && (
                <div className="no-figures">
                  <p>검색 결과가 없습니다.</p>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearch('')
                      setMode('')
                      setSub('')
                      setSubject('')
                      setYear('')
                      setExam('')
                      setKind('')
                    }}
                  >
                    검색과 필터 지우기
                  </Button>
                </div>
              )}
              {limit < filtered.length && (
                <Button className="col-span-full" variant="secondary" onClick={() => setLimit(limit + 48)}>
                  더 보기
                </Button>
              )}
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}
