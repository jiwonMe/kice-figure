import { t as tr } from '../../src/i18n/index'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, List, Maximize2, Minimize2, Scan } from 'lucide-react'
import { assets, frames, original, type Board, type Chapter, type Lesson, type Step } from './course'
import { clock } from './links'
import { CopyButton, DownloadLink, Sheet } from './shared'

const actions = {
  key: tr('단축키'), file: tr('파일 가져오기'), click: tr('클릭'), dbl: tr('두 번 클릭'), drag: tr('드래그'),
  free: tr('올가미로 감싸기'), point: tr('위치 클릭'), type: tr('값 입력'), write: tr('글자 입력'), paste: tr('표 붙여넣기'),
}
const views = { before: tr('조작 전'), entry: tr('입력 중'), after: tr('결과') }
type View = keyof typeof views
function viewFor(action: Step): View {
  if (action.entry) return 'entry'
  return ['key', 'file', 'paste'].includes(action.kind) ? 'after' : 'before'
}

function Guide({ action }: { action: Step }) {
  const { box, trace } = action
  const point = trace?.[0] ?? action.point
  const end = trace?.at(-1)
  const points = trace?.map(p => p.join(',')).join(' ')
  return (
    <svg className="action-guide" viewBox="0 0 1440 880" aria-hidden="true">
      {box && <rect x={box[0] - 3} y={box[1] - 3} width={box[2] + 6} height={box[3] + 6}
        rx="6" fill="#b0a6ff" fillOpacity=".12" stroke="#c0acff" strokeWidth="3" />}
      {end && <g fill="none" strokeLinejoin="round">
        <polyline points={points} stroke="white" strokeWidth="6" />
        <polyline points={points} stroke="#7952ec" strokeWidth="3" strokeDasharray="7 5" />
        <circle cx={end[0]} cy={end[1]} r="6" stroke="#7952ec" strokeWidth="3" fill="white" />
      </g>}
      {point && <g transform={'translate(' + point.join(' ') + ')'}>
        <circle r="15" fill="#8769ff" fillOpacity=".25" stroke="#8462eb" strokeWidth="2.5" />
        <circle r="5.5" stroke="white" strokeWidth="2" fill="#7047eb" />
      </g>}
    </svg>
  )
}

function Frame({ b, action, next, view, guide }: {
  b: Board; action: Step; next?: Step; view: View; guide: boolean
}) {
  const base = frames + b.id + '/'
  const src = base + action[view] + '.webp'
  const [failure, fail] = useState('')
  const [loaded, ready] = useState('')
  const [retry, reload] = useState(0)
  useEffect(() => {
    const preload = new Set([action.before, action.after, action.entry, next?.before, next?.entry])
    for (const key of preload) {
      if (!key || key === action[view]) continue
      const image = new Image()
      image.fetchPriority = 'low'
      image.src = base + key + '.webp'
    }
  }, [action, next, base, view])
  return (
    <div className="step-capture" aria-busy={loaded !== src && failure !== src}>
      {failure === src ?
        <div className="pending" role="alert">
          {tr('화면을 불러오지 못했습니다.')}
          <button className="control" onClick={() => { fail(''); reload(retry + 1) }}>{tr('다시 시도')}</button>
        </div>
        : <img key={retry} src={src} width={1728} height={1056} onLoad={e => ready(e.currentTarget.currentSrc)} onError={() => fail(src)}
            alt={action.label + ' · ' + views[view]} />}
      {loaded === src && failure !== src && view === 'before' && guide && <Guide action={action} />}
    </div>
  )
}

function Value({ action, lesson, b }: { action: Step; lesson: Lesson; b: Board }) {
  const { file, value, kind, table } = action
  if (file) {
    const photo = file.endsWith('rock.png')
    return <>
      <p>{photo ? tr('사진만 이미지 도구로 넣습니다.') : tr('겹쳐 보며 그릴 원문입니다. 백지에서 그리기로 열었다면 이미 불러온 상태입니다.')}</p>
      <DownloadLink href={photo ? assets + 'rock.png' : original(b)} name={file.split('/').pop()}>
        {photo ? tr('암석 사진') : tr('원문 PNG')}
      </DownloadLink>
    </>
  }
  const t = table != null ? lesson.tables[table] : undefined
  const content = t?.text ?? value
  if (content) {
    const multi = !t && content.includes('\n')
    return <>
      <div className="step-value">
        <div className="pair">
          <b>{t?.title ?? (multi ? tr('한 문단') : kind === 'click' ? tr('상태') : tr('입력값'))}</b>
          {kind !== 'click' && <CopyButton text={content} label={t ? tr('전체 복사') : multi ? tr('문단 복사') : tr('복사')} />}
        </div>
        <pre className={t ? 'table' : ''} tabIndex={0}>{content}</pre>
      </div>
      {multi && <p>{tr('한 상자에 문단 전체를 붙여 넣으세요. 직접 줄을 바꾸려면 Shift+Enter를 누릅니다.')}</p>}
    </>
  }
  if (kind === 'write') return <p>{tr('빈칸으로 두고 Enter를 누르세요.')}</p>
  if (kind === 'type') return <p>{tr('기존 값을 지우고 빈칸으로 둡니다.')}</p>
  if (kind === 'drag' || kind === 'free') return <p>{tr('보라색 점에서 시작해 표시된 경로를 따라 끕니다.')}</p>
  return null
}

type Props = {
  b: Board
  lesson: Lesson
  chapter: Chapter
  step: number
  change: (step: number) => void
  done: () => void
}

export function Walkthrough({ b, lesson, step, chapter, change, done }: Props) {
  const { steps, chapters } = lesson
  const action = steps[step]
  const [view, display] = useState<View>(() => viewFor(action))
  const [guide, showGuide] = useState(true)
  const [max, enlarge] = useState(false)
  const [list, showList] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const key = action.key ?? (action.modifier ? action.modifier + ' + ' + (action.kind === 'point' ? tr('클릭') : tr('드래그')) : '')
  function move(i: number) {
    if (!steps[i]) return
    change(i)
    showList(false)
    display(viewFor(steps[i]))
    if (!max && stage.current!.getBoundingClientRect().bottom < 80)
      stage.current!.scrollIntoView({ behavior: 'instant' })
  }
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (list || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return
      if (e.key === 'Escape') enlarge(false)
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if ((e.target as HTMLElement).closest('pre')) return
        e.preventDefault()
        move(step + (e.key === 'ArrowLeft' ? -1 : 1))
      }
      if (e.key === ' ' && !(e.target as Element).closest('button,a')) {
        e.preventDefault()
        if (!e.repeat) display(view === 'after' ? 'before' : 'after')
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })
  const zoom = max ? tr('원래 크기') : tr('크게 보기')
  return (
    <div className="walkthrough" onClickCapture={e => { if (e.detail > 0) (e.target as Element).closest('button')?.blur() }}>
      <div className="lesson-desk">
        <div className={'stage-wrap' + (max ? ' zoomed' : '')} ref={stage}>
          <div className="stage-top pair">
            <div className="segments" role="group" aria-label={tr('조작 화면 선택')}>
              {(Object.keys(views) as View[]).filter(k => action[k]).map(k =>
                <button key={k} aria-pressed={k === view} onClick={() => display(k)}>{views[k]}</button>)}
            </div>
            <div className="actions">
              <button className="quiet-button" aria-pressed={guide && view === 'before'} aria-label={tr('클릭 위치와 경로 표시')}
                onClick={() => {
                  if (view === 'before') showGuide(!guide)
                  else { showGuide(true); display('before') }
                }}><Scan /><span>{tr('표시')}</span></button>
              <button className="quiet-button" aria-pressed={max} aria-label={zoom} onClick={() => enlarge(!max)}>
                {max ? <Minimize2 /> : <Maximize2 />}<span>{zoom}</span>
              </button>
            </div>
          </div>
          <div className="stage-scroll" tabIndex={0} aria-label={tr('편집 화면')}>
            <Frame b={b} action={action} next={steps[step + 1]} view={view} guide={guide} />
          </div>
          <div className="transport">
            <button className="step-counter" aria-label={tr('단계 목록')} onClick={() => showList(true)}>
              <List /><strong>{step + 1}</strong>{tr(' / {0}단계', steps.length)}
            </button>
            <div className="actions">
              <button className="control" disabled={!step} onClick={() => move(step - 1)}><ArrowLeft />{tr('이전')}</button>
              {step + 1 < steps.length
                ? <button className="control primary" onClick={() => move(step + 1)}>{tr('다음')}<ArrowRight /></button>
                : <button className="control primary" onClick={done}>{tr('완성본 보기')}<ArrowRight /></button>}
            </div>
            <small>{max ? action.label : tr('← → 한 단계씩　Space 조작 전후')}</small>
          </div>
        </div>
        <aside className="step-details" aria-label={tr('현재 단계')}>
          <div className="pair">
            <button className="step-list" onClick={() => showList(true)}>
              <List /><time>{clock(chapter.at)}</time>{chapter.label}
            </button>
            <small>{chapters.indexOf(chapter) + 1} / {chapters.length}</small>
          </div>
          <div aria-live="polite" aria-atomic="true" className="instruction">
            <div className="eyebrow">{actions[action.kind]}</div>
            <h2>{action.label}</h2>
            {key && <kbd>{key}</kbd>}
            <Value action={action} lesson={lesson} b={b} />
          </div>
          <div className="step-tip">
            <h3>{chapter.tip}</h3>
            <p>{chapter.words}</p>
          </div>
        </aside>
      </div>
      <div className="sequence">
        <div className="pair">
          <h2>{tr('조작 순서')}</h2>
          <button className="quiet-button" onClick={() => showList(true)}><List />{tr('모든 단계')}</button>
        </div>
        <div className="chapter-links">
          {chapters.map(c => <button key={c.start} aria-current={chapter === c ? 'step' : undefined}
            onClick={() => move(c.start)}><time>{clock(c.at)}</time>{c.label}</button>)}
        </div>
      </div>
      {list && <Sheet title={tr('단계 목록')} close={() => showList(false)}>
        {chapters.map(c => (
          <div className="step-group" key={c.start}>
            <h3><time>{clock(c.at)}</time>{c.label}</h3>
            {steps.slice(c.start, c.end).map((e, j) => {
              const i = c.start + j
              return <button key={i} aria-current={step === i ? 'step' : undefined} onClick={() => move(i)}>
                <span>{i + 1}</span><b>{e.label}</b><small>{actions[e.kind]}</small>
              </button>
            })}
          </div>
        ))}
      </Sheet>}
    </div>
  )
}
