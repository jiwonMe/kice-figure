import { SearchField } from '@/components/ui/search-field'
import { useEffect, useState } from 'react'
import { ChevronRight, Search, BookOpen, LayoutTemplate, DraftingCompass } from 'lucide-react'
import { mathLibrary, type MathEntry } from '../../src/math/library'
import { isMathPreset } from '../../src/math/presets'
import { loadLibrary, readFigure, type Entry, caption } from '../assets/library-data'
import { previewPath } from '../assets/asset-groups'
import type { MathDraft } from './useMathDraft'

const norm = (s: string) => s.normalize('NFKC').toLowerCase().replaceAll(/\s/g, '')
export function MathExamples({ draft: d, load }: { draft: MathDraft; load: (dsl: string) => void }) {
  const [query, search] = useState('')
  const [list, save] = useState<Entry[]>([])
  const [pending, wait] = useState(false)
  const [filter, show] = useState<MathEntry['category'] | 'paper'>('start')
  useEffect(() => {
    let valid = true
    void loadLibrary()
      .then((r) => {
        if (valid)
          save(
            r.filter((a) => a.editable && a.mode === '수학' && (a.formats ?? [a.format]).includes('mathDiagram')),
          )
      })
      .catch(() => {})
    return () => {
      valid = false
    }
  }, [])
  const terms = query.trim().split(/\s+/).map(norm)
  const match = (s: string) => terms.every((t) => norm(s).includes(t))
  const examples = mathLibrary.filter(
    (r) =>
      filter !== 'paper' &&
      (query.trim() || r.category === filter) &&
      match([r.code, r.title, r.summary].join(' ')),
  )
  const papers = list.filter(
    (r) =>
      (query.trim() || filter === 'paper') &&
      match(
        [r.year, r.subject, r.sub, r.evidence, caption(r), r.id, r.exam === 'SAMPLE' ? '예비문항 수능' : ''].join(
          ' ',
        ),
      ),
  )
  async function fetchPaper(e: Entry) {
    if (pending) return
    wait(true)
    try {
      const sheet = (await readFigure(e.id)).marks?.find((a: { type: string }) => a.type === 'mathDiagram')
      if (!sheet?.dsl) throw Error('이 그림은 기출 패널에서 열 수 있습니다.')
      load(sheet.dsl)
    } catch (e) {
      d.report(e)
    } finally {
      wait(false)
    }
  }
  return (
    <section className="ms-examples">
      <div className="ms-search">
        <Search />
        <SearchField
          placeholder="원, 수열, 2028 19번…"
          name="작도 예제 검색"
          value={query}
          onValueChange={search}
        />
      </div>
      <div className="ms-quick">
        {(['start', 'paper', 'catalogue', 'exam'] as const).map((k, i) => (
          <button
            key={k}
            aria-pressed={filter === k && !query}
            onClick={() => {
              show(k)
              search('')
            }}
          >
            {['시작', '기출', '주제별', '작도 예시'][i]}
          </button>
        ))}
      </div>
      <p>예제로 작도판을 교체합니다. 실행 취소로 돌아올 수 있어요.</p>
      <div className="ms-list">
        {examples.map((e) => (
          <button disabled={d.busy} key={e.code} onClick={() => load(e.dsl)} data-ui-hint="" aria-description={e.summary}>
            {e.code !== 'mathBlank' ? (
              <img loading="lazy" src={previewPath(isMathPreset(e.code) ? e.code : `math.${e.code}`)} alt="" />
            ) : (
              <DraftingCompass />
            )}
            <span>
              {e.title}
              <small>{e.code}</small>
            </span>
            <ChevronRight />
          </button>
        ))}
        {papers.map((r) => (
          <button key={r.id} onClick={() => void fetchPaper(r)} disabled={d.busy || pending}>
            <img loading="lazy" src={'/library/' + r.id + '.png'} alt="" />
            <span>
              {r.evidence}
              <small>{caption(r)}</small>
            </span>
            <ChevronRight />
          </button>
        ))}
        {!examples.length && !papers.length && (
          <p>{filter === 'paper' ? <BookOpen /> : <LayoutTemplate />} 일치하는 작도 예제가 없습니다.</p>
        )}
      </div>
    </section>
  )
}
