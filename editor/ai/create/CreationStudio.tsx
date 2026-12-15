import { useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Copy,
  FlaskConical,
  Globe2,
  Layers,
  LoaderCircle,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Shapes,
  Sparkles,
  SquareArrowOutUpRight,
  Trash2,
  TriangleRight,
  Undo2,
  X,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../../components/ui/dialog'
import { authorTool, catalog } from '../../../src/authoring/catalog'
import { maxPanels, type RecordOfWork } from '../../../src/authoring/compose'
import { subjects, type Plan, type Tool, type Subject } from '../../../src/authoring/model'
import type { Assistant } from '../useAssistant'
import { ConditionFields } from './ConditionFields'
import { useComposition } from './useComposition'
import './create.css'

const icons = { math: TriangleRight, science: FlaskConical, social: Globe2 }
export function CreativeButton({ ai }: { ai: Assistant }) {
  return (
    <button className="creation-open" onClick={() => ai.openStudio(true)} aria-label="창작 도구 열기">
      <span>
        <Shapes />
      </span>
      <span>
        <b>창작 도구</b>
        <small>조건을 넣고 직접 그리기</small>
      </span>
      <ChevronRight />
    </button>
  )
}
export function CreativeTag({ ai }: { ai: Assistant }) {
  if (!ai.creation && !ai.design) return null
  const titles = ai.creation?.tools.map((id) => authorTool(id)?.title).filter(Boolean) ?? []
  return (
    <div className="creation-tag">
      <button onClick={() => ai.openStudio(true)} title="조건을 먼저 확인하거나 조정하세요">
        <Shapes />
        <span>
          {titles.length
            ? '창작 · ' + titles[0] + (titles.length > 1 ? ' 외 ' + (titles.length - 1) + '개' : '')
            : '창작 · 기출 양식만 참고'}
        </span>
        <ChevronRight />
      </button>
      {ai.design && (
        <button
          aria-label="창작 도구 고정 해제"
          title="창작 도구 고정 해제"
          onClick={() => ai.chooseDesign(undefined)}
        >
          <X />
        </button>
      )}
    </div>
  )
}
export function CreationResult({ ai, work }: { ai: Assistant; work: RecordOfWork }) {
  return (
    <div className="creation-result">
      <button onClick={() => ai.openStudio(true)} disabled={ai.busy || ai.stale}>
        <Shapes />
        <span>조건 수정 · 그림 {work.plan.panels.length}개</span>
        <ChevronRight />
      </button>
      {work.checks.slice(0, 5).map((s, i) => (
        <small key={i}>
          <Check />
          {s}
        </small>
      ))}
    </div>
  )
}
function brief(plan: Plan) {
  const lines = plan.panels.map(({ tool, args, caption }, i) => {
    const t = authorTool(tool)!
    const values = Object.entries(args).flatMap(([k, v]) => {
      const f = t.fields[k]
      if (v === '' || (Array.isArray(v) && !v.length)) return []
      const raw =
        typeof v === 'boolean'
          ? v
            ? '켬'
            : '끔'
          : f.options
            ? f.options[String(v)]
            : Array.isArray(v)
              ? v.map((s) => (Array.isArray(s) ? '(' + s.join(', ') + ')' : s === '' ? '빈칸' : s)).join(', ')
              : String(v)
      return [f.label + ' = ' + raw]
    })
    return [caption || '그림 ' + (i + 1), t.title, ...values].join(' · ')
  })
  return [
    '창작 문항에 쓸 도판을 ' + plan.columns + '열로 구성해 줘. 별도로 지정하지 않은 기호는 생략해 줘.',
    ...lines,
  ].join('\n')
}
function Library({
  current,
  onPick,
  onAdd,
  full,
}: {
  current: Tool
  onPick: (t: Tool) => void
  onAdd: (t: Tool) => void
  full: boolean
}) {
  const [subject, filter] = useState<Subject>()
  const [text, type] = useState('')
  const query = text.replace(/\s/g, '').toLowerCase()
  const visible = catalog.filter(
    (t) =>
      (!subject || t.subject === subject) &&
      [t.title, t.topic, t.id, t.example, t.description, subjects[t.subject]]
        .join('')
        .replace(/\s/g, '')
        .toLowerCase()
        .includes(query),
  )
  return (
    <aside className="creation-library">
      <div className="creation-search">
        <Search />
        <input
          aria-label="창작 도구 검색"
          value={text}
          placeholder="도구 또는 문항 검색"
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && visible.length) onPick(visible[0])
          }}
        />
        {text && (
          <button aria-label="검색어 지우기" onClick={() => type('')}>
            <X />
          </button>
        )}
      </div>
      <div className="creation-filter" role="group" aria-label="창작 도구 영역">
        <button aria-pressed={!subject} onClick={() => filter(undefined)}>
          전체
        </button>
        {(Object.keys(subjects) as Subject[]).map((k) => (
          <button key={k} aria-pressed={k === subject} onClick={() => filter(k)}>
            {subjects[k].replace('과학탐구', '과탐').replace('사회탐구', '사탐')}
          </button>
        ))}
      </div>
      <div className="creation-list">
        {!visible.length && <p>다른 검색어를 입력해 보세요.</p>}
        {(Object.keys(subjects) as Subject[]).map((k) => {
          const rows = visible.filter((t) => t.subject === k)
          const Icon = icons[k]
          return (
            !!rows.length && (
              <section key={k}>
                <h4>
                  <Icon />
                  {subjects[k]}
                  <span>{rows.length}</span>
                </h4>
                {rows.map((t) => (
                  <div key={t.id} className="creation-tool" data-active={current.id === t.id}>
                    <button aria-pressed={current.id === t.id} onClick={() => onPick(t)} title={t.example}>
                      <b>{t.title}</b>
                      <small>{t.topic}</small>
                    </button>
                    <button
                      aria-label={t.title + ' 추가'}
                      title="옆에 새 그림으로 추가"
                      disabled={full}
                      onClick={() => onAdd(t)}
                    >
                      <Plus />
                    </button>
                  </div>
                ))}
              </section>
            )
          )
        })}
      </div>
    </aside>
  )
}
export function CreationStudio({ ai }: { ai: Assistant }) {
  const s = useComposition(ai)
  const { entry, panels, index, tool, ready, preview } = s
  const [err, warn] = useState('')
  const [busy, setBusy] = useState(false)
  const [mobile, setMobile] = useState<'list' | 'form'>('form')
  const [zoom, setZoom] = useState(false)
  const dialog = useRef<HTMLDivElement>(null)
  const full = panels.length >= maxPanels
  const canPrompt = ai.empty && !ai.job
  function close() {
    s.remember()
    ai.openStudio(false)
  }
  function useTool() {
    if (!ready?.work || !canPrompt) return
    const plan = ready.work.plan
    const generated = brief(plan)
    const previous = ai.creationDraft.current?.brief
    const extra = (
      previous && ai.prompt.startsWith(previous) ? ai.prompt.slice(previous.length) : ai.prompt
    ).trim()
    const text = extra ? generated + '\n\n' + extra : generated
    if (text.length > 10000) {
      warn('입력한 조건이 10,000자를 넘습니다. 도판에 바로 적용할 수 있습니다.')
      return
    }
    ai.chooseDesign({ tools: [...new Set(plan.panels.map((p) => p.tool))], exclusive: true })
    ai.type(text)
    s.remember(generated)
    ai.openStudio(false)
    requestAnimationFrame(() => ai.textRef.current?.focus())
  }
  async function usePreview(tab: boolean) {
    if (!ready || busy) return
    setBusy(true)
    try {
      await ai.acceptDesign(ready, tab)
      s.remember()
    } catch (e) {
      warn(e instanceof Error ? e.message : '도판을 열 수 없습니다.')
      setBusy(false)
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(on) => {
        if (!on && !busy) close()
      }}
    >
      <DialogContent
        ref={dialog}
        showCloseButton={false}
        className="creation-dialog"
        aria-label="창작 도구"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          dialog.current?.focus()
        }}
        onKeyDown={(e) => {
          if (
            e.key.toLowerCase() === 'z' &&
            (e.metaKey || e.ctrlKey) &&
            !(e.target as HTMLElement).matches('input,textarea')
          ) {
            e.preventDefault()
            if (e.shiftKey) s.redo()
            else s.undo()
          }
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
            e.preventDefault()
            void usePreview(!ai.empty)
          }
        }}
      >
        <DialogDescription className="sr-only">
          문항 조건을 입력해 새 도판을 만듭니다. 미리보기와 적용은 브라우저에서 처리합니다.
        </DialogDescription>
        <header>
          <DialogTitle>
            <Shapes />
            창작 도구
          </DialogTitle>
          <button aria-label="조건 변경 취소" title="실행 취소" disabled={!s.canUndo} onClick={s.undo}>
            <Undo2 />
          </button>
          <button aria-label="조건 변경 다시 실행" title="다시 실행" disabled={!s.canRedo} onClick={s.redo}>
            <Redo2 />
          </button>
          <span className="creation-local">
            <CheckCircle2 />
            기기에서 미리보기
          </span>
          <button aria-label="창작 도구 닫기" onClick={close}>
            <X />
          </button>
        </header>
        <div className="creation-body" data-mobile={mobile}>
          <Library
            current={tool}
            onPick={(t) => {
              if (tool.id !== t.id) s.replace(t)
              setMobile('form')
            }}
            onAdd={(t) => {
              s.append(t)
              setMobile('form')
            }}
            full={full}
          />
          <section className="creation-paper" aria-label="인쇄 미리보기">
            <div className="creation-ribbon">
              <button
                className="creation-switch"
                aria-pressed={mobile === 'list'}
                onClick={() => setMobile(mobile === 'list' ? 'form' : 'list')}
              >
                <Layers />
                {mobile === 'list' ? '조건' : '도구'}
              </button>
              <div>
                {panels.map((p, i) => (
                  <button
                    key={i}
                    aria-pressed={index === i}
                    title={authorTool(p.tool)?.title}
                    onClick={() => {
                      s.pick(i)
                      setMobile('form')
                    }}
                  >
                    {p.caption || '그림 ' + (i + 1)}
                  </button>
                ))}
                <button
                  disabled={full}
                  onClick={() => s.append()}
                  title="같은 조건으로 그림 추가"
                  aria-label="그림 복제"
                >
                  <Copy />
                </button>
              </div>
              {panels.length > 1 && (
                <div role="group" aria-label="그림 배치">
                  <Layers />
                  {[1, 2, 3].slice(0, panels.length).map((n) => (
                    <button key={n} aria-pressed={n === s.columns} onClick={() => s.layout(n)}>
                      {n}열
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="creation-view" aria-busy={!ready && !s.error} data-stale={!ready} data-zoom={zoom}>
              {preview && (
                <button onClick={() => setZoom(!zoom)} title={zoom ? '화면 맞춤' : '확대해서 보기'}>
                  <img alt="창작 도판 인쇄 미리보기" src={preview.image} />
                </button>
              )}
              {!ready && !s.error && <LoaderCircle className="animate-spin" />}
              {s.error && (
                <p role="alert">
                  <CircleAlert />
                  {s.error}
                </p>
              )}
            </div>
            <div className="creation-proof">
              {ready?.work && (
                <>
                  <span>
                    {ready.drawing.width} × {ready.drawing.height}
                  </span>
                  <div>
                    {ready.notes.length ? (
                      <>
                        <CircleAlert />
                        {ready.notes[0]}
                      </>
                    ) : (
                      <>
                        <Check />
                        {ready.work.checks[0] ?? '도판 형식 확인'}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
          <aside className="creation-settings">
            <div className="creation-order">
              <b>그림 {index + 1}</b>
              <button disabled={!index} title="앞으로" aria-label="그림 앞으로" onClick={() => s.move(-1)}>
                <ArrowLeft />
              </button>
              <button
                disabled={index === panels.length - 1}
                title="뒤로"
                aria-label="그림 뒤로"
                onClick={() => s.move(1)}
              >
                <ArrowRight />
              </button>
              <button title="기본값으로" aria-label="예시 조건으로 초기화" onClick={() => s.replace(tool)}>
                <RotateCcw />
              </button>
              <button disabled={panels.length === 1} title="그림 삭제" aria-label="그림 삭제" onClick={s.remove}>
                <Trash2 />
              </button>
            </div>
            <div className="creation-conditions" key={tool.id + index}>
              <h3>{tool.title}</h3>
              <p>{tool.description}</p>
              <ConditionFields tool={tool} entry={entry} set={s.fill} />
              {!!ready?.work?.checks.length && (
                <div className="creation-checks">
                  {ready.work.checks.map((m, i) => (
                    <small key={i}>
                      <Check />
                      {m}
                    </small>
                  ))}
                </div>
              )}
              {ready?.notes.map((n, i) => (
                <small key={i}>
                  <CircleAlert />
                  {n}
                </small>
              ))}
            </div>
          </aside>
        </div>
        <footer>
          {err && <p role="alert">{err}</p>}
          {canPrompt && (
            <button
              disabled={busy || !ready}
              onClick={useTool}
              title="편집한 조건을 요청 칸으로 옮깁니다. 아직 전송하지 않습니다."
            >
              <Sparkles />
              AI에 조건 넣기
            </button>
          )}
          <span />
          <button
            disabled={!ready || busy}
            onClick={() => void usePreview(true)}
            className={!ai.empty ? 'creation-apply' : ''}
          >
            <SquareArrowOutUpRight />새 탭으로
          </button>
          {ai.empty && (
            <button className="creation-apply" disabled={!ready || busy} onClick={() => void usePreview(false)}>
              도판에 적용
              <ArrowUpRight />
            </button>
          )}
        </footer>
      </DialogContent>
    </Dialog>
  )
}
