import { CheckBox } from '@/components/ui/check'
import { MathDials } from './MathDials'
import { useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  CodeXml,
  DraftingCompass,
  FileDown,
  FolderOpen,
  LayoutGrid,
  Undo2,
  Redo2,
  X,
  Sparkles,
  Expand,
  Shrink,
  AlertTriangle,
  Settings2,
  Plus,
  Minus,
  Maximize,
  LoaderCircle,
  Grid2X2,
  Scan,
  MousePointer2,
  Trash,
  PenLine,
} from 'lucide-react'
import { PointSnapSwitch } from '../canvas/snapping/PointSnapSwitch'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import type { CommitResult } from '../canvas/useDropPreview'
import type { MathDiagramMark as Sheet } from '../../src/math/types'
import { pointKinds, tidy } from '../../src/math/source'
import { setAxes, expandFrame } from '../../src/math/edit'
import { marginHint } from './frame-recovery'
import { tools, instruction, type Tool } from '../../src/math/construction'
import { construct } from '../../src/math/construction'
import { useMathActions, useDriveChoices, type Session } from './MathProvider'
import { useMathDraft } from './useMathDraft'
import { useStudio, usePaperView } from './useStudio'
import { readMathFile, exportSource, exportPng, exportSvg } from './files'
import { MathPaper } from './MathPaper'
import { MathTools } from './MathTools'
import { ScenePanel, ElementList, SelectionPanel, FunctionForm } from './MathProperties'
import { MathExamples } from './MathExamples'
import './studio.css'

type Props = {
  session: Session
  page: { width: number; height: number }
  apply: (m: Sheet) => CommitResult
  close: () => void
  assistant: (ids?: string[]) => void
}
export default function MathStudio({ session, page, apply, close, assistant }: Props) {
  const d = useMathDraft(session.initial, session.target),
    s = useStudio(d, session, close),
    v = usePaperView()
  const { result: o, source, mark, busy, selected: ids } = d
  const stage = v.ref
  const { choices } = useMathActions()
  const fresh = useDriveChoices()
  const [saving, wait] = useState(false)
  const [roomy, expand] = useState(false)
  const [grid, display] = useState(false)
  const [snap, magnet] = useState(false)
  const [download, list] = useState(false)
  const [details, detail] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const scene = o?.scene
  const { w, h } = v.size
  const z = scene ? Math.min(Math.max(100, w - 58) / scene.width, Math.max(60, h - 60) / scene.height) * v.zoom : 1
  const hand = s.space || s.hand
  const hasAxes = !!source.meta.get('axes')
  const frame = o?.inspection.frame
  const spacing = frame ? 10 ** Math.floor(Math.log10(frame.width / 5)) : 1
  const painted = !!scene?.items.length
  const warnings = scene?.warnings ?? []
  function axes() {
    s.discard(() => {
      s.reset()
      void d.edit(() => ({ dsl: setAxes(mark.dsl, !hasAxes), ids }), { origin: true })
    })
  }
  async function commit(ai = false) {
    if (saving || busy) return
    wait(true)
    try {
      const ready = s.changed ? await s.editCode() : o
      if (!ready || !ready.scene.items.length) {
        if (ai && !s.changed && !session.path && !d.dirty) {
          close()
          assistant()
        } else if (ready) d.report('먼저 점, 선 또는 함수를 추가하세요.')
        return
      }
      const next = { ...mark, dsl: ready.dsl }
      if (session.at) {
        const ratio = ready.scene.height / ready.scene.width
        const unit = Math.min(page.width / 660, page.height / 353)
        next.width = tidy(Math.min(378, 278 / ratio) * unit)
        next.x = tidy(session.at.x - next.width / 2)
        next.y = tidy(session.at.y - (next.width * ratio) / 2)
      }
      if ((session.path && next.dsl === session.initial.dsl) || (await apply(next))) {
        close()
        if (ai) requestAnimationFrame(() => assistant(ids))
      } else d.report('도판에 적용하지 못했습니다. 작도와 배치를 확인하세요.')
    } catch (e) {
      d.report(e)
    } finally {
      wait(false)
    }
  }
  const dismiss = () => {
    s.context(undefined)
    list(false)
  }
  const hint = hand ? '드래그로 작도판 이동 · 두 번 클릭해 화면에 맞추기' : instruction(s.tool, s.hits.length)
  const menu = s.menu
  const target = source.byId.get(ids[0])
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !saving) s.requestClose()
      }}
    >
      <DialogContent
        ref={s.root}
        showCloseButton={false}
        className="ms-dialog"
        data-roomy={roomy}
        data-side={s.side}
        tabIndex={-1}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          s.root.current?.focus()
        }}
        onInteractOutside={(e) => e.preventDefault()}
        onKeyDown={s.key}
        onBlurCapture={(e) => {
          if (!e.relatedTarget)
            queueMicrotask(() => {
              if (document.activeElement === document.body) s.root.current?.focus({ preventScroll: true })
            })
        }}
        onEscapeKeyDown={(e) => {
          e.preventDefault()
          if (e.isComposing) return
          const el = e.target as HTMLElement
          if (el.closest('.mc-inline')) {
            d.rename(undefined)
            return
          }
          if (el.closest('input,select,[role=combobox],textarea')) {
            el.blur()
            return
          }
          if (download) list(false)
          else if (!saving) s.escape()
        }}
      >
        <DialogDescription className="sr-only">
          점을 놓고 선, 함수와 도형을 연결합니다. 출력할 때는 보조 격자와 손잡이가 제외됩니다.
        </DialogDescription>
        <header className="km-head">
          <DialogTitle>
            <DraftingCompass />
            수학 작도
          </DialogTitle>
          <button
            aria-label="작도 실행 취소"
            data-ui-hint="실행 취소 · ⌘Z"
            disabled={!d.canUndo || busy || s.changed}
            onClick={() => {
              s.reset()
              void d.undo()
            }}
          >
            <Undo2 />
          </button>
          <button
            aria-label="작도 다시 실행"
            data-ui-hint="다시 실행 · ⇧⌘Z"
            disabled={!d.canRedo || busy || s.changed}
            onClick={() => {
              s.reset()
              void d.redo()
            }}
          >
            <Redo2 />
          </button>
          <i />
          <button data-ui-hint="작도 예제" aria-pressed={s.panel === 'examples'} onClick={() => s.tab('examples')}>
            <LayoutGrid />
            <span>예제</span>
          </button>
          <input
            hidden
            ref={file}
            type="file"
            accept=".dsl,.kicedraw,text/plain"
            aria-label="작도 파일 열기"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void readMathFile(f).then(s.load, d.report)
            }}
          />
          <button data-ui-hint="작도 파일 가져오기" onClick={() => file.current?.click()}>
            <FolderOpen />
            <span>가져오기</span>
          </button>
          <button data-ui-hint="작도 내보내기" disabled={s.changed || busy} onClick={() => list(!download)}>
            <FileDown />
            <span>내보내기</span>
            <ChevronDown />
          </button>
          <span className="ms-space" />
          <button
            className="ms-ai"
            disabled={busy || saving}
            onClick={() => void commit(true)}
            data-ui-hint="변경을 적용하고 도판 AI로 이동"
          >
            <Sparkles />
            <span>도판 AI</span>
          </button>
          <button aria-label="작도 창 크기 전환" className="ms-room" onClick={() => expand(!roomy)}>
            {roomy ? <Shrink /> : <Expand />}
          </button>
          <button
            className="km-primary"
            disabled={busy || saving || (!painted && !s.changed)}
            onClick={() => void commit()}
          >
            {saving ? <LoaderCircle className="animate-spin" /> : <Check />}
            {session.path ? '적용' : '도판에 넣기'}
          </button>
          <button aria-label="작도 닫기" onClick={s.requestClose}>
            <X />
          </button>
        </header>
        <div className="ms-main">
          <MathTools
            tool={s.tool}
            choose={s.activate}
            graph={s.openGraph}
            isGraph={s.graph}
            examples={() => s.tab('examples')}
            axes={axes}
            hasAxes={hasAxes}
            hand={hand}
            pan={() => {
              s.reset()
              s.palm(!s.hand)
            }}
          />
          <section className="ms-work" aria-label="수학 작업 영역">
            <div className="ms-options">
              <b>{hand ? '이동' : s.graph ? '함수' : tools[s.tool]}</b>
              <i />
              <PointSnapSwitch />
              <button
                aria-label="작도 격자"
                data-ui-hint="작도 격자 · 인쇄되지 않음"
                aria-pressed={grid}
                onClick={() => {
                  if (grid) magnet(false)
                  display(!grid)
                }}
              >
                <Grid2X2 />
                <span>격자</span>
              </button>
              <label>
                <CheckBox
                  aria-label="격자에 맞추기"
                  checked={snap}
                  onCheckedChange={(checked) => {
                    magnet(checked)
                    if (checked) display(true)
                  }}
                />
                맞춤
              </label>
              <label>
                <CheckBox checked={s.labels} onCheckedChange={s.label} />점 이름
              </label>
              <label>
                <CheckBox checked={s.repeat} onCheckedChange={s.keep} />
                연속
              </label>
              <span className="ms-space" />
              <button className="ms-mobile" aria-label="작도 속성 패널" onClick={() => s.show(!s.side)}>
                <Settings2 />
              </button>
              <button
                aria-label="여백 늘리기"
                data-ui-hint={marginHint}
                disabled={!frame || busy || s.changed || !!s.hits.length}
                onClick={() => {
                  if (frame) void d.edit(() => ({ dsl: expandFrame(mark.dsl, frame), ids }))
                }}
              >
                <Scan />
                <span>여백</span>
              </button>
              <button aria-label="작도 축소" onClick={() => v.scale(v.zoom / 1.2)}>
                <Minus />
              </button>
              <button data-ui-hint="화면에 맞추기" className="km-fit" onClick={v.fit}>
                {Math.round(100 * v.zoom)}%<Maximize />
              </button>
              <button aria-label="작도 확대" onClick={() => v.scale(v.zoom * 1.2)}>
                <Plus />
              </button>
            </div>
            <div
              ref={stage}
              className="km-area"
              data-hand={hand}
              onPointerDownCapture={(e) => {
                if (hand || e.button === 1) {
                  e.preventDefault()
                  e.stopPropagation()
                  e.currentTarget.setPointerCapture(e.pointerId)
                  v.drag.current = { x: e.clientX - v.offset.x, y: e.clientY - v.offset.y }
                } else if (e.target === e.currentTarget) s.select([])
              }}
              onPointerMove={(e) => {
                const a = v.drag.current
                if (a) v.pan({ x: e.clientX - a.x, y: e.clientY - a.y })
              }}
              onPointerUp={() => {
                v.drag.current = undefined
              }}
              onPointerCancel={() => {
                v.drag.current = undefined
              }}
              onDoubleClick={() => {
                if (hand) v.fit()
              }}
              onWheel={(e) => {
                if ((e.target as Element).closest('.ms-notice')) return
                if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > Math.abs(e.deltaX))
                  v.scale(v.zoom * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0025))
                else v.pan({ x: v.offset.x - e.deltaX, y: v.offset.y - e.deltaY })
              }}
            >
              {o && (
                <div
                  className="ms-scale"
                  style={{ transform: 'translate(' + v.offset.x + 'px,' + v.offset.y + 'px)' }}
                >
                  <small>
                    {source.mm} × {Number(o.scene.heightMm.toFixed(1))} mm
                  </small>
                  <MathPaper
                    choices={session.path ? choices : fresh}
                    mark={mark}
                    output={o}
                    z={z}
                    selected={ids}
                    select={s.select}
                    tool={s.tool}
                    pick={s.pick}
                    hits={s.hits}
                    context={s.context}
                    commit={d.edit}
                    warn={d.report}
                    grid={grid}
                    step={snap ? spacing : 0}
                    escape={s.epoch}
                    labels={s.labels}
                    rename={d.rename}
                    renaming={d.renaming}
                    disabled={s.changed || busy || hand}
                  />
                  {!painted && s.tool === 'select' && !s.graph && (
                    <div className="km-empty">
                      <DraftingCompass />
                      <strong>무엇을 그릴까요?</strong>
                      <div>
                        <button onClick={() => s.activate('point')}>점 놓기</button>
                        <button onClick={s.openGraph}>함수 그리기</button>
                        <button onClick={() => s.tab('examples')}>예제 열기</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {!o && busy && (
                <span className="ms-loading">
                  <LoaderCircle className="animate-spin" />
                  작도를 준비하고 있습니다…
                </span>
              )}
              {s.changed && (
                <div className="km-note">마지막 적용본 · 원문을 적용하면 새 작도를 확인할 수 있습니다.</div>
              )}
              {d.error && (
                <div className="ms-notice" role="alert">
                  <AlertTriangle />
                  <span>{d.error.message}</span>
                  {d.error.issues?.length ? (
                    <button onClick={() => s.source(Math.max(0, d.error!.issues![0].line - 1))}>해당 줄</button>
                  ) : null}
                  <button aria-label="메시지 닫기" onClick={() => d.warn(undefined)}>
                    <X />
                  </button>
                </div>
              )}
            </div>
            <div className="km-hint">
              <MathDials
                key={ids.join(':')}
                draft={d}
                enabled={!!painted && s.tool === 'select' && !hand && !d.renaming && !s.graph && !s.changed}
              >
                <MousePointer2 />
                <span>{hint}</span>
              </MathDials>
              {s.hits.length > 0 && (
                <>
                  {s.tool === 'polygon' && s.hits.length > 2 && (
                    <button onClick={() => s.finish(s.tool, s.hits)}>닫기</button>
                  )}
                  <button onClick={s.reset}>취소</button>
                </>
              )}
            </div>
            <footer className="km-foot">
              {busy ? (
                <span className="ms-load">
                  <LoaderCircle className="animate-spin" />
                  계산 중
                </span>
              ) : scene?.fallback ? (
                <button
                  data-ui-hint="Upmath 다시 시도"
                  onClick={() => void d.edit({ dsl: mark.dsl, ids }, { refresh: true })}
                >
                  MathJax 대체 · 재시도
                </button>
              ) : (
                <span data-ui-hint="기본 설정은 캐시에 없는 수식만 i.upmath.me로 보냅니다.">
                  {scene?.renderer === 'mathjax' ? 'MathJax · 기기에서 조판' : 'Upmath · 인쇄 조판'}
                </span>
              )}
              <span className="ms-space" />
              {warnings.length > 0 ? (
                <button className="km-warn" onClick={() => detail(!details)}>
                  <AlertTriangle />
                  점검 {warnings.length}건
                </button>
              ) : (
                <span>{s.rows.length}개 요소</span>
              )}
            </footer>
            {details && warnings.length > 0 && (
              <div className="ms-problems km-pop">
                <button onClick={() => detail(false)}>
                  인쇄 시 확인할 부분
                  <span className="ms-space" />
                  <X />
                </button>
                {warnings.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      s.source(q.line - 1)
                      detail(false)
                    }}
                  >
                    {q.line}행 {q.objectId} · {q.message}
                  </button>
                ))}
              </div>
            )}
          </section>
          {s.side && (
            <button aria-label="작도 속성 숨기기" className="ms-side-mask" onClick={() => s.show(false)} />
          )}
          <aside className="ms-side">
            <div className="km-tabs">
              {(['design', 'source', 'examples'] as const).map((k, i) => (
                <button key={k} aria-pressed={s.panel === k} onClick={() => s.tab(k)}>
                  {i === 1 && <CodeXml />}
                  {['디자인', '원문', '예제'][i]}
                </button>
              ))}
              <span className="ms-space" />
              <button className="ms-mobile" onClick={() => s.show(false)}>
                <X />
              </button>
            </div>
            {s.panel === 'source' ? (
              <div className="ms-editor">
                <div className="km-actions">
                  <button
                    disabled={!s.changed}
                    onClick={() => {
                      s.write(undefined)
                      d.cancel()
                    }}
                  >
                    되돌리기
                  </button>
                  <button
                    className="km-primary"
                    disabled={busy || !s.changed}
                    data-ui-hint="⌘/Ctrl + Enter"
                    onClick={() => void s.editCode()}
                  >
                    원문 적용
                  </button>
                </div>
                <textarea
                  ref={s.textarea}
                  wrap="off"
                  aria-label="KICEDraw 원문"
                  autoCorrect="off"
                  spellCheck={false}
                  value={s.code ?? d.mark.dsl}
                  onChange={(e) => {
                    d.cancel()
                    s.write(e.target.value)
                  }}
                />
                <span>KICEDraw · {(s.code ?? mark.dsl).split('\n').length}행 · Ctrl / ⌘ + Enter</span>
              </div>
            ) : s.panel === 'examples' ? (
              <MathExamples draft={d} load={s.load} />
            ) : (
              <div className="ms-scroll">
                {s.graph && <FunctionForm draft={d} close={s.reset} />}
                {ids.length > 0 && (
                  <SelectionPanel
                    key={ids[0]}
                    draft={d}
                    remove={s.remove}
                    choose={s.selectPanel}
                    source={s.source}
                  />
                )}
                <ElementList draft={d} choose={s.selectPanel} source={s.source} />
                <ScenePanel draft={d} source={s.source} />
              </div>
            )}
          </aside>
        </div>
        {(menu || download) && (
          <div
            className="ms-scrim"
            onPointerDown={dismiss}
            onContextMenu={(e) => {
              e.preventDefault()
              dismiss()
            }}
          />
        )}
        {download && (
          <div className="km-pop ms-download" role="menu" onClick={dismiss}>
            <button onClick={() => exportSource(mark)}>원본 저장 · .kicedraw</button>
            {o && (
              <>
                <button onClick={() => exportSvg(mark, o)}>벡터 이미지 · SVG</button>
                <button onClick={() => void exportPng(mark, o).catch(d.report)}>인쇄 이미지 · PNG 300dpi</button>
              </>
            )}
          </div>
        )}
        {menu && (
          <div
            className="km-pop ms-context"
            role="menu"
            onClick={dismiss}
            style={{
              left: Math.max(
                4,
                Math.min(
                  (s.root.current?.offsetWidth ?? 800) - 214,
                  menu.x - (s.root.current?.getBoundingClientRect().left ?? 0),
                ),
              ),
              top: Math.max(
                4,
                Math.min(
                  (s.root.current?.offsetHeight ?? 600) - 312,
                  menu.y - (s.root.current?.getBoundingClientRect().top ?? 0),
                ),
              ),
            }}
          >
            {menu.hit.id && target && (
              <button onClick={() => s.selectPanel(ids)}>
                <Settings2 />
                선택한 요소 편집
              </button>
            )}
            {ids.length === 1 && target && (pointKinds.has(target.kind) || target.kind === 'Text') && (
              <button onClick={() => d.rename(ids[0])}>
                <PenLine />
                라벨 편집<kbd>F2</kbd>
              </button>
            )}
            {(
              [
                'segment',
                'line',
                'circle',
                'midpoint',
                'foot',
                'intersect',
                'perpendicular',
                'angle',
                'triangle',
                'circumcircle',
                'centroid',
                'projectX',
                'projectY',
              ] as Tool[]
            ).map((t) => {
              const prior = s.fromSelection(t)
              if (!prior.length || (!hasAxes && t.startsWith('project'))) return null
              return (
                <button key={t} onClick={() => s.finish(t, prior)}>
                  <Plus />
                  {tools[t]} 만들기
                </button>
              )
            })}
            {!menu.hit.id &&
              (['point', 'text', 'formula'] as const).map((t) => (
                <button key={t} onClick={() => void d.edit(() => construct(mark.dsl, t, [menu.hit]))}>
                  <Plus />
                  여기에 {tools[t]} 추가
                </button>
              ))}
            {ids.length > 0 && (
              <button className="ms-red" onClick={s.remove}>
                <Trash />
                삭제<kbd>Del</kbd>
              </button>
            )}
          </div>
        )}
        {s.question && (
          <div className="ms-confirm">
            <div role="alertdialog">
              <strong>{s.question.title}</strong>
              <p>{s.question.body}</p>
              <div className="km-actions">
                <button autoFocus onClick={() => s.ask(undefined)}>
                  취소
                </button>
                <button
                  className="km-danger"
                  onClick={() => {
                    const ok = s.question!.ok
                    s.ask(undefined)
                    ok()
                  }}
                >
                  {s.question.accept}
                </button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
