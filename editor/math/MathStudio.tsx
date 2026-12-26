import { t as tr } from '../../src/i18n/index'
import { AidBar } from './inspector/StudioSwitch'
import { AxisRegistration } from './AxisRegistration'
import { Eye, EyeOff, Axis3D } from 'lucide-react'
import { MathDials } from './MathDials'
import { useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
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
  Scan,
  MousePointer2,
  Trash,
  PenLine,
} from 'lucide-react'
import { PointSnapSwitch } from '../canvas/snapping/PointSnapSwitch'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import type { CommitResult } from '../canvas/useDropPreview'
import type { MathDiagramMark as Sheet } from '../../src/math/types'
import { tidy } from '../../src/math/source'
import { canEditLabel } from './labelEditing'
import { setAxes, expandFrame } from '../../src/math/edit'
import { marginHint } from './frame-recovery'
import { tools, instruction, type Tool } from '../../src/math/construction'
import { construct } from '../../src/math/construction'
import { useMathActions, useDriveChoices, type Session } from './MathProvider'
import { useMathDraft } from './useMathDraft'
import { useStudio, usePaperView } from './useStudio'
import { readMathFile, exportSource, exportPng, exportSvg } from './files'
import { MathPaper } from './MathPaper'
import { usePointView } from './PointView'
import { MathTools } from './MathTools'
import { SelectionPanel } from './MathProperties'
import './studio.css'
import { StudioPanel } from './inspector/StudioPanel'
import { StudioBody, useNumberEdits } from './inspector/StudioNumber'

type Props = {
  session: Session
  page: { width: number; height: number }
  apply: (m: Sheet) => CommitResult
  close: () => void
  assistant: (ids?: string[]) => void
}
export default function MathStudio({ session, page, apply, close, assistant }: Props) {
  const d = useMathDraft(session.initial, session.target, !!session.reference),
    s = useStudio(d, session, close),
    v = usePaperView()
  const { control, preview } = useNumberEdits(d)
  const { source, mark, busy, selected: ids } = d
  const o = preview ?? s.formula.preview ?? d.result
  const stage = v.ref
  const { choices } = useMathActions()
  const fresh = useDriveChoices()
  const pointView = usePointView()
  const [saving, wait] = useState(false)
  const [roomy, expand] = useState(false)
  const [tracing, trace] = useState(true)
  const [ruler, measure] = useState<number>()
  const registering = ruler === s.epoch && !s.rows.length && !s.changed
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
      const ready = s.formula.dirty ? await s.formula.commit() : s.sourceChanged ? await s.editCode() : d.result
      if (!ready || !ready.scene.items.length) {
        if (ai && !s.changed && !session.path && !d.dirty) {
          close()
          assistant()
        } else if (ready) d.report(tr('먼저 점, 선 또는 함수를 추가하세요.'))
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
      } else d.report(tr('도판에 적용하지 못했습니다. 작도와 배치를 확인하세요.'))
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
  const hint = hand ? tr('드래그로 작도판 이동 · 두 번 클릭해 화면에 맞추기')
    : s.boundaries ? tr('선택한 선으로 둘러싸인 영역 안쪽을 클릭하세요 · Esc 취소')
    : instruction(s.tool, s.hits.length)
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
        data-studio-panel={s.panel}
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
          if (el.closest('.property-finder, .numeric-field, [data-escape-local]')) return
          if (el.closest('.mc-inline')) {
            d.rename(undefined)
            return
          }
          if (el.closest('input,select,[role=combobox],textarea')) {
            el.blur()
            return
          }
          if (registering) measure(undefined)
          else if (download) list(false)
          else if (!saving) s.escape()
        }}
      >
        <DialogDescription className="sr-only">
          {tr('점을 놓고 선, 함수와 도형을 연결합니다. 출력할 때는 보조 격자와 손잡이가 제외됩니다.')}
        </DialogDescription>
        <header className="km-head">
          <DialogTitle>
            <DraftingCompass />
            {tr('수학 작도')}
          </DialogTitle>
          <button
            aria-label={tr('작도 실행 취소')}
            data-ui-hint={tr('실행 취소 · ⌘Z')}
            disabled={!d.canUndo || busy || s.changed}
            onClick={() => {
              s.root.current?.focus({ preventScroll: true })
              s.reset()
              void d.undo()
            }}
          >
            <Undo2 />
          </button>
          <button
            aria-label={tr('작도 다시 실행')}
            data-ui-hint={tr('다시 실행 · ⇧⌘Z')}
            disabled={!d.canRedo || busy || s.changed}
            onClick={() => {
              s.root.current?.focus({ preventScroll: true })
              s.reset()
              void d.redo()
            }}
          >
            <Redo2 />
          </button>
          <i />
          <button data-ui-hint={tr('작도 예제')} aria-pressed={s.panel === 'examples'} onClick={() => s.tab('examples')}>
            <LayoutGrid />
            <span>{tr('예제')}</span>
          </button>
          <input
            hidden
            ref={file}
            type="file"
            accept=".dsl,.kicedraw,text/plain"
            aria-label={tr('작도 파일 열기')}
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void readMathFile(f).then(s.load, d.report)
            }}
          />
          <button data-ui-hint={tr('작도 파일 가져오기')} onClick={() => file.current?.click()}>
            <FolderOpen />
            <span>{tr('가져오기')}</span>
          </button>
          <button data-ui-hint={tr('작도 내보내기')} disabled={s.changed || busy} onClick={() => list(!download)}>
            <FileDown />
            <span>{tr('내보내기')}</span>
            <ChevronDown />
          </button>
          <span className="ms-space" />
          <button
            className="ms-ai"
            disabled={busy || saving || (s.formula.dirty && !s.formula.submit)}
            onClick={() => void commit(true)}
            data-ui-hint={tr('변경을 적용하고 도판 AI로 이동')}
          >
            <Sparkles />
            <span>{tr('도판 AI')}</span>
          </button>
          <button aria-label={tr('작도 창 크기 전환')} className="ms-room" onClick={() => expand(!roomy)}>
            {roomy ? <Shrink /> : <Expand />}
          </button>
          <button
            className="km-primary"
            disabled={busy || saving || (s.formula.dirty && !s.formula.submit) || (!painted && !s.changed)}
            onClick={() => void commit()}
          >
            {saving ? <LoaderCircle className="animate-spin" /> : <Check />}
            {session.path ? tr('적용') : tr('도판에 넣기')}
          </button>
          <button aria-label={tr('작도 닫기')} onClick={s.requestClose}>
            <X />
          </button>
        </header>
        <StudioBody draft={d} control={control}>
          <MathTools state={s} selected={ids} axes={axes} hasAxes={hasAxes} hand={hand} />
          <section className="ms-work" aria-label={tr('수학 작업 영역')}>
            <div className="ms-options">
              <b>{hand ? tr('이동') : s.graph ? tr('함수') : tools[s.tool]}</b>
              <i />
              {session.reference && (
                <>
                  <button aria-label={tr('작도 원본')} title={tr('참고용 원본 보이기 · 저장 및 인쇄에서 제외')} aria-pressed={tracing} onClick={() => trace(!tracing)}>
                    {tracing ? <Eye /> : <EyeOff />}<span>{tr('원본')}</span>
                  </button>
                  {!s.rows.length && (
                    <button aria-label={tr('축 맞추기')} title={tr('원점과 한 단위 길이로 좌표축 맞추기')} aria-pressed={registering}
                      disabled={busy || s.changed}
                      onClick={() => {
                        if (registering) measure(undefined)
                        else {
                          s.activate('select')
                          trace(true)
                          measure(s.epoch + 1)
                        }
                      }}>
                      <Axis3D /><span>{tr('축 맞추기')}</span>
                    </button>
                  )}
                </>
              )}
              <PointSnapSwitch />
              <AidBar state={s} />
              <span className="ms-space" />
              <button className="ms-mobile" aria-label={tr('작도 속성 패널')} aria-expanded={s.side} onClick={() => s.show(!s.side)}>
                <Settings2 />
              </button>
              <button
                aria-label={tr('여백 늘리기')}
                data-ui-hint={marginHint}
                disabled={!frame || busy || s.changed || !!s.hits.length}
                onClick={() => {
                  if (frame) void d.edit(() => ({ dsl: expandFrame(mark.dsl, frame), ids }))
                }}
              >
                <Scan />
                <span>{tr('여백')}</span>
              </button>
              <button aria-label={tr('작도 축소')} onClick={() => v.scale(v.zoom / 1.2)}>
                <Minus />
              </button>
              <button data-ui-hint={tr('화면에 맞추기')} className="km-fit" onClick={v.fit}>
                {Math.round(100 * v.zoom)}%<Maximize />
              </button>
              <button aria-label={tr('작도 확대')} onClick={() => v.scale(v.zoom * 1.2)}>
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
                } else if (!s.changed && e.target === e.currentTarget) s.select([])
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
                    pointView={pointView}
                    z={z}
                    selected={ids}
                    select={s.select}
                    tool={s.tool}
                    pick={s.pick}
                    hits={s.hits}
                    context={s.context}
                    commit={d.edit}
                    warn={d.report}
                    underlay={tracing ? session.reference : undefined}
                    grid={s.grid ? spacing : 0}
                    step={s.gridSnap ? spacing : 0}
                    escape={s.epoch}
                    labels={s.labels}
                    rename={d.rename}
                    renaming={d.renaming}
                    disabled={s.changed || busy || hand}
                  />
                  {registering && <AxisRegistration draft={d} done={() => measure(undefined)} />}
                  {!painted && !registering && !(session.reference && tracing) && s.tool === 'select' && !s.graph && (
                    <div className="km-empty">
                      <DraftingCompass />
                      <strong>{tr('무엇을 그릴까요?')}</strong>
                      <div>
                        <button onClick={() => s.activate('point')}>{tr('점 놓기')}</button>
                        <button onClick={s.openGraph}>{tr('함수 그리기')}</button>
                        <button onClick={() => s.tab('examples')}>{tr('예제 열기')}</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {!o && busy && (
                <span className="ms-loading">
                  <LoaderCircle className="animate-spin" />
                  {tr('작도를 준비하고 있습니다…')}
                </span>
              )}
              {s.formula.dirty && (
                <div className="ms-trial" data-preview={!!s.formula.preview} role="status">
                  {s.formula.preview ? tr('함수 미리보기') : s.formula.waiting ? tr('함수 계산 중') : tr('마지막 적용본')}
                </div>
              )}
              {s.sourceChanged && (
                <div className="km-note">{tr('마지막 적용본 · 원문을 적용하면 새 작도를 확인할 수 있습니다.')}</div>
              )}
              {d.error && s.panel !== 'source' && (
                <div className="ms-notice" role="alert">
                  <AlertTriangle />
                  <span>{d.error.message}</span>
                  {d.error.issues?.length ? (
                    <button onClick={() => s.source(Math.max(0, d.error!.issues![0].line - 1))}>{tr('해당 줄')}</button>
                  ) : null}
                  <button aria-label={tr('메시지 닫기')} onClick={() => d.warn(undefined)}>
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
                    <button onClick={() => s.finish(s.tool, s.hits)}>{tr('닫기')}</button>
                  )}
                  <button onClick={s.reset}>{tr('취소')}</button>
                </>
              )}
            </div>
            <footer className="km-foot">
              {busy ? (
                <span className="ms-load">
                  <LoaderCircle className="animate-spin" />
                  {tr('계산 중')}
                </span>
              ) : scene?.fallback ? (
                <button
                  data-ui-hint={tr('Upmath 다시 시도')}
                  onClick={() => void d.edit({ dsl: mark.dsl, ids }, { refresh: true })}
                >
                  {tr('MathJax 대체 · 재시도')}
                </button>
              ) : (
                <span data-ui-hint={tr('기본 설정은 캐시에 없는 수식만 i.upmath.me로 보냅니다.')}>
                  {scene?.renderer === 'mathjax' ? tr('MathJax · 기기에서 조판') : tr('Upmath · 인쇄 조판')}
                </span>
              )}
              <span className="ms-space" />
              {warnings.length > 0 ? (
                <button className="km-warn" onClick={() => detail(!details)}>
                  <AlertTriangle />
                  {tr('점검 {0}건', warnings.length)}
                </button>
              ) : (
                <span>{tr('{0}개 요소', s.rows.length)}</span>
              )}
            </footer>
            {details && warnings.length > 0 && (
              <div className="ms-problems km-pop">
                <button onClick={() => detail(false)}>
                  {tr('인쇄 시 확인할 부분')}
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
                    {tr('{0}행 ', q.line)}{q.objectId} · {q.message}
                  </button>
                ))}
              </div>
            )}
          </section>
          {s.side && (
            <button aria-label={tr('작도 속성 숨기기')} className="ms-side-mask" onClick={() => s.show(false)} />
          )}
          <StudioPanel draft={d} state={s}>
            {ids.length > 0 && (
              <SelectionPanel
                formula={s.formula}
                key={ids[0]}
                fill={s.boundaries ? undefined : s.fillSelection}
                draft={d}
                choose={s.selectPanel}
                construct={s.candidates.length ? () => s.browse('selection') : undefined}
                source={s.source}
              />
            )}
          </StudioPanel>
        </StudioBody>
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
            <button onClick={() => exportSource(mark)}>{tr('원본 저장 · .kicedraw')}</button>
            {o && (
              <>
                <button onClick={() => exportSvg(mark, o)}>{tr('벡터 이미지 · SVG')}</button>
                <button onClick={() => void exportPng(mark, o).catch(d.report)}>{tr('인쇄 이미지 · PNG 300dpi')}</button>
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
                {tr('선택한 요소 편집')}
              </button>
            )}
            {ids.length === 1 && canEditLabel(target) && (
              <button disabled={busy} onClick={() => d.rename(ids[0])}>
                <PenLine />
                {tr('라벨 편집')}<kbd>F2</kbd>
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
                  {tr('{0} 만들기', tools[t])}
                </button>
              )
            })}
            {!menu.hit.id &&
              (['point', 'text', 'formula'] as const).map((t) => (
                <button key={t} onClick={() => void d.edit(() => construct(mark.dsl, t, [menu.hit]))}>
                  <Plus />
                  {tr('여기에 {0} 추가', tools[t])}
                </button>
              ))}
            {ids.length > 0 && (
              <button className="ms-red" onClick={s.remove}>
                <Trash />
                {tr('삭제')}<kbd>Del</kbd>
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
                  {tr('취소')}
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
