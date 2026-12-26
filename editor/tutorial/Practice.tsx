import { t as tr } from '../../src/i18n/index'
import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { assets, boards, bound, editURL, original, result, sources, type Board, type Lesson, useResource } from './course'
import { boardLink, clock, filmLink, galleryLink } from './links'
import { DownloadLink, Pending } from './shared'
import { Walkthrough } from './Walkthrough'
import { Compare, Inputs, Prompt } from './Materials'
import './practice.css'

const tabs = { steps: tr('한 단계씩'), compare: tr('원문 비교'), data: tr('입력 자료'), ai: tr('AI로 읽기') }
type Page = keyof typeof tabs
const query = new URLSearchParams(location.search)

export default function Practice({ board }: { board: Board }) {
  const { data, failed } = useResource<Lesson>('lessons/' + board.id)
  return data ? <Workbook b={board} lesson={data} /> : <Pending failed={failed} />
}

function Workbook({ b, lesson }: { b: Board; lesson: Lesson }) {
  const [step, setStep] = useState(bound(Math.trunc(Number(query.get('step'))) - 1, lesson.steps.length - 1))
  const [page, setPage] = useState<Page>(Object.keys(tabs).find(t => t === query.get('view')) as Page || 'steps')
  const section = useRef<HTMLDivElement>(null)
  const chapter = lesson.chapters.find(c => c.start <= step && step < c.end)!
  const index = boards.indexOf(b)
  const previous = boards[index - 1], next = boards[index + 1]
  function go(view: Page, index = step) {
    setStep(index)
    setPage(view)
    history.replaceState(null, '', boardLink(b.id, index + 1) + (view !== 'steps' ? '&view=' + view : ''))
    if (page !== view && section.current!.getBoundingClientRect().top < 0)
      section.current!.scrollIntoView({ behavior: 'instant' })
  }
  return (
    <>
      <div className="lesson-header">
        <div className="book-heading pair">
          <div>
            <div className="eyebrow">{tr('{0} · {1}쪽', b.label, b.page)}</div>
            <h1>{b.title}</h1>
          </div>
          <div className="actions">
            <a className="control pill" href={filmLink(b.part, chapter.at)} aria-label={tr('이 설명 영상 보기 {0}', clock(chapter.at))}>
              <Play fill="currentColor" />{tr('{0}편 ', b.part)}<time>{clock(chapter.at)}</time>
            </a>
            <a className="control pill" href={editURL(b)} target="_blank" rel="noopener">{tr('완성본 편집')}<ArrowUpRight /></a>
            <a className="control pill primary" href={editURL(b, true)} target="_blank" rel="noopener">{tr('백지에서 그리기')}<ArrowUpRight /></a>
          </div>
        </div>
        <div className="book-switch" ref={section} role="group" aria-label={tr('실습 방법')}>
          {(Object.keys(tabs) as Page[]).map(tab => (
            <button key={tab} aria-pressed={page === tab} onClick={() => go(tab)}>{tabs[tab]}</button>
          ))}
        </div>
        <div className="board-nav pair">
          <a href={galleryLink(b.part)}><ArrowLeft />{tr('{0}편 실습 자료', b.part)}</a>
          <div className="actions">
            {previous && <a href={boardLink(previous.id)} title={previous.title}><ChevronLeft />{tr('이전 도판')}</a>}
            {next && <a href={boardLink(next.id)} title={next.title}>{tr('다음 도판')}<ChevronRight /></a>}
          </div>
        </div>
      </div>
      {page === 'steps' && <Walkthrough b={b} lesson={lesson} step={step} chapter={chapter}
        change={i => go('steps', i)} done={() => go('compare')} />}
      {page === 'compare' && <Compare b={b} lesson={lesson} />}
      {page === 'data' && <Inputs b={b} lesson={lesson} at={i => go('steps', i)} ai={() => go('ai')} />}
      {page === 'ai' && <Prompt b={b} lesson={lesson} data={() => go('data')} />}
      <section className="lesson-downloads">
        <h2>{tr('이 도판 내려받기')}</h2>
        <div className="actions">
          <DownloadLink href={original(b)} name={b.id + '.png'}>{tr('원문 PNG')}</DownloadLink>
          <DownloadLink href={'/library/' + b.ref + '.json'} name={b.id + '.figure.json'}>{tr('편집용 Figure JSON')}</DownloadLink>
          <DownloadLink href={assets + 'svg/' + b.id + '.svg'}>{tr('완성본 SVG')}</DownloadLink>
          <DownloadLink href={result(b)} name={tr('{0}-완성본.png', b.id)}>{tr('완성본 PNG')}</DownloadLink>
          {!!lesson.images && <DownloadLink href={assets + 'rock.png'}>{tr('암석 사진')}</DownloadLink>}
        </div>
        <p>{tr('편집용 파일은 Figure Studio에서 열 수 있습니다. 글자 간격까지 맞추려면 ')}<a href={sources[2][1]} target="_blank" rel="noreferrer">{tr('KoPubWorld돋움체 Light')}</a>{tr('를 설치하세요. 한글 고딕의 직접 입력란에는 KoPubWorldDotumLight를 씁니다.')}</p>
      </section>
      {next && <a className="next-board pair" href={boardLink(next.id)}>
        <span>{tr('다음 도판')}<span>{next.label}</span></span>
        <b>{next.title}<ArrowRight /></b>
      </a>}
    </>
  )
}
