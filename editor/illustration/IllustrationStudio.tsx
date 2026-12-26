import { t as tr } from '../../src/i18n/index'
import { useRef, useState } from 'react'
import {
  Check,
  Expand,
  Shrink,
  Layers,
  ChevronLeft,
  ChevronRight,
  Undo2,
  Redo2,
  X,
  Sparkles,
  ImageUp,
  SlidersHorizontal,
  MousePointer2,
  LoaderCircle,
  Square,
  AlertCircle,
} from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import type { CommitResult } from '../canvas/useDropPreview'
import type { Session } from './IllustrationProvider'
import type { BitmapPlateMark as Plate } from '../../src/types'
import type { Size } from '../../src/illustration/bitmap-edit'
import { assertFigureSchema } from '../../src/validate'
import { useInk } from './useInk'
import { useArtDraft } from './useArtDraft'
import { DraftList, DraftState } from './ArtDrafts'
import { useArtKeys } from './useArtKeys'
import { useArtSource } from './useArtSource'
import { NotePlanner, useNotePlanner } from './NotePlanner'
import { InkCanvas } from './InkCanvas'
import { InkList, InkToolbar } from './InkTools'
import { InkInspector } from './InkInspector'
import { ArtSettings } from './ArtSettings'
import { EmptyArtwork, SourceForm } from './SourceForm'
import { supported } from './media'
import './illustration.css'
import './ink-canvas.css'

type Props = { session: Session; apply: (m: Plate) => CommitResult; page: Size; close: () => void }
export default function IllustrationStudio({ session, apply, close, page }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const s = useInk(session)
  const a = useArtSource(s, page, session)
  const { m } = s
  const backup = useArtDraft(s, a, page)
  const plan = useNotePlanner(s, a, page)
  const planning = !!m && s.side === 'notes'
  const reviewing = planning && !!plan.proposal
  const preview = m && reviewing && !plan.original ? { ...m, notes: [...m.notes, ...plan.selected] } : m
  const view = planning ? { ...s, view: 'print' as const, inline: undefined } : s
  const [roomy, resize] = useState(false)
  const [confirm, ask] = useState(false)
  const [placing, place] = useState(false)
  async function save() {
    if (!m || placing || a.progress || a.candidate || reviewing) return
    place(true)
    try {
      assertFigureSchema({ figureVersion: 1, page: { width: page.width, height: page.height }, marks: [m] })
      if (!(await apply(m))) throw Error(tr('도판에 반영하지 못했습니다. 삽화는 이 창에 남아 있습니다.'))
      await backup.finish().catch(() => {})
      close()
    } catch (e) {
      place(false)
      a.warn(e instanceof Error ? e.message : tr('주석을 확인하세요.'))
    }
  }
  async function exit(keep: boolean) {
    if (placing) return
    if (a.progress) a.cancel()
    place(true)
    try {
      await backup.finish(keep)
      close()
    } catch (e) {
      place(false)
      ask(false)
      a.warn(
        keep && e instanceof Error ? e.message : tr('저장된 초안을 삭제하지 못했습니다. 잠시 후 다시 시도하세요.'),
      )
    }
  }
  function leave() {
    if (placing) return
    if (a.progress || a.candidate || s.dirty || reviewing) {
      ask(true)
      return
    }
    close()
  }
  const keyboard = useArtKeys(s, a, save, confirm || planning || placing)
  function escape() {
    if (placing) return
    if (confirm) {
      ask(false)
      return
    }
    if (a.candidate) {
      a.show(undefined)
      return
    }
    if (a.progress) {
      a.cancel()
      return
    }
    if (s.inline !== undefined) {
      s.edit(undefined)
      return
    }
    if (planning) {
      plan.back()
      return
    }
    if (s.side === 'settings') {
      s.left('generate')
      return
    }
    if (s.compact !== 'canvas' && m && innerWidth <= 895) {
      s.section('canvas')
      return
    }
    if (s.view !== 'edit') {
      s.mode('edit')
      return
    }
    if (s.tool !== 'select') {
      s.activate('select')
      return
    }
    if (s.ids.length) {
      s.select([])
      return
    }
    leave()
  }
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) leave()
      }}
    >
      <DialogContent
        ref={root}
        showCloseButton={false}
        className="art-studio"
        data-has-art={!!m}
        data-planning={planning}
        data-side={s.compact}
        data-roomy={roomy}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          root.current?.focus()
        }}
        onInteractOutside={(e) => e.preventDefault()}
        onBlurCapture={(e) => {
          if (e.relatedTarget) return
          // Committing a numeric expression can leave focus on <body>. Keep
          // undo, duplicate and arrow keys scoped to this modal after blur.
          queueMicrotask(() => {
            if (document.activeElement === document.body) root.current?.focus({ preventScroll: true })
          })
        }}
        onPointerDownCapture={() => {
          if (document.activeElement === document.body) root.current?.focus({ preventScroll: true })
        }}
        onKeyDown={keyboard}
        onEscapeKeyDown={(e) => {
          e.preventDefault()
          if (e.isComposing) return
          if ((e.target as Element)?.closest('.numeric-field')) return
          if ((e.target as Element)?.closest('.ink-inline')) {
            s.edit(undefined)
            return
          }
          if ((e.target as Element)?.closest('textarea,input,select,[role=combobox]')) {
            ;(e.target as HTMLElement).blur()
            return
          }
          escape()
        }}
        onDragOver={(e) => {
          e.preventDefault()
          e.stopPropagation()
        }}
        onDrop={(e) => {
          e.preventDefault()
          e.stopPropagation()
          const f = e.dataTransfer.files[0]
          if (f && !a.candidate && !a.progress && !planning)
            void a.file(f, (e.target as Element).closest('.art-left') && s.side === 'generate' ? 'ref' : 'base')
        }}
        onPaste={(e) => {
          const f = Array.from(e.clipboardData.files).find((v) => v.type.startsWith('image/'))
          if (!f || a.candidate || a.progress || planning) return
          e.preventDefault()
          e.stopPropagation()
          void a.file(f, (e.target as Element).closest('.art-prompt') ? 'ref' : 'base')
        }}
      >
        <DialogDescription className="sr-only">
          {tr('새 삽화를 생성하거나 기존 비트맵에 편집 가능한 라벨, 눈금, 보조선을 올립니다.')}
        </DialogDescription>
        <input
          hidden
          ref={a.source}
          type="file"
          accept={supported}
          aria-label={tr('삽화 파일')}
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void a.file(f)
          }}
        />
        <header className="art-top">
          <DialogTitle>
            <ImageUp />
            {tr('삽화·주석')}
          </DialogTitle>
          <div className="art-row">
            <button
              data-ui-hint="" aria-description={tr('실행 취소')}
              aria-label={tr('삽화 실행 취소')}
              disabled={!s.canUndo || !!a.progress || planning}
              onClick={() => s.step()}
            >
              <Undo2 />
            </button>
            <button
              data-ui-hint="" aria-description={tr('다시 실행')}
              aria-label={tr('삽화 다시 실행')}
              disabled={!s.canRedo || !!a.progress || planning}
              onClick={() => s.step(false)}
            >
              <Redo2 />
            </button>
          </div>
          {m && !planning && (
            <nav className="art-segment" aria-label={tr('삽화 보기')}>
              {(
                [
                  ['edit', tr('편집')],
                  ['print', tr('인쇄 미리보기')],
                  ['original', tr('그림만')],
                ] as const
              ).map(([view, t]) => (
                <button key={view} aria-pressed={s.view === view} onClick={() => s.mode(view)}>
                  {t}
                </button>
              ))}
            </nav>
          )}
          <div className="art-done">
            <DraftState backup={backup} />
            <button
              className="art-size-toggle"
              data-ui-hint=""
              aria-label={roomy ? tr('기본 크기로') : tr('삽화 창 넓히기')}
              aria-pressed={roomy}
              onClick={() => resize((v) => !v)}
            >
              {roomy ? <Shrink /> : <Expand />}
            </button>
            <button onClick={leave} data-ui-hint="" aria-description={tr('닫기')} aria-label={tr('삽화 닫기')}>
              <X />
            </button>
            <button
              className="art-primary"
              onClick={save}
              disabled={!m || placing || !!a.progress || !!a.candidate || reviewing}
            >
              <Check />
              {session.initial ? tr('변경 적용') : tr('삽화 넣기')}
            </button>
          </div>
        </header>
        <div className="art-body">
          <aside className="art-left">
            {s.side !== 'settings' && !planning && (
              <div className="art-switcher art-segment">
                <button aria-pressed={s.side === 'generate'} onClick={() => s.left('generate')}>
                  <Sparkles />
                  {tr('이미지 생성')}
                </button>
                <button aria-pressed={s.side === 'layers'} disabled={!m} onClick={() => s.left('layers')}>
                  <Layers />
                  {tr('레이어')}
                </button>
              </div>
            )}
            {!m && !session.initial && s.side === 'generate' && <DraftList backup={backup} />}
            {planning ? (
              <NotePlanner a={a} p={plan} />
            ) : s.side === 'settings' ? (
              <ArtSettings connection={a.connection} close={() => s.left('generate')} />
            ) : s.side === 'generate' || !m ? (
              <SourceForm a={a} s={s} />
            ) : (
              <>
                <button className="plan-start" onClick={plan.open}>
                  <Sparkles />
                  {tr('AI 주석 초안')}
                  <ChevronRight />
                </button>
                <InkList s={s} />
              </>
            )}
          </aside>
          <section className="art-main" aria-label={tr('삽화 작업 공간')}>
            {preview ? <InkCanvas s={view} m={preview} page={page} /> : <EmptyArtwork a={a} />}
            {m && s.view === 'edit' && !planning && <InkToolbar s={s} />}
            {reviewing && (
              <div className="note-review">
                <button onClick={plan.back}>{tr('취소')}</button>
                <button aria-pressed={plan.original} onClick={() => plan.compare(!plan.original)}>
                  <Layers />
                  {plan.original ? tr('제안 보기') : tr('적용 전 보기')}
                </button>
                <button className="art-primary" onClick={plan.accept} disabled={!plan.selected.length}>
                  <Check />
                  {tr('{0}개 적용', plan.selected.length)}
                </button>
              </div>
            )}
          </section>
          {m && !planning && (
            <aside className="art-right">
              <InkInspector a={a} s={s} />
            </aside>
          )}
        </div>
        <nav className="art-mobile">
          <button aria-pressed={s.compact === 'left'} onClick={() => s.section('left')}>
            <Layers />
            {planning ? tr('AI 주석') : tr('이미지·레이어')}
          </button>
          <button aria-pressed={s.compact === 'canvas'} onClick={() => s.section('canvas')}>
            <MousePointer2 />
            {planning ? tr('미리보기') : m ? tr('편집') : tr('예시·불러오기')}
          </button>
          {m && !planning && (
            <button aria-pressed={s.compact === 'right'} onClick={() => s.section('right')}>
              <SlidersHorizontal />
              {tr('속성')}
            </button>
          )}
        </nav>
        {a.alert ? (
          <div className="art-notice" role="alert">
            <AlertCircle />
            {a.alert}
            <button data-ui-hint="" aria-label={tr('오류 닫기')} onClick={() => a.warn('')}>
              <X />
            </button>
          </div>
        ) : (
          a.message && (
            <div className="art-notice" role="status">
              {a.message}
            </div>
          )
        )}
        {placing && (
          <div className="art-screen" role="status">
            <div className="art-card">
              <LoaderCircle className="animate-spin" />{tr(' 도판에 반영하는 중…')}
            </div>
          </div>
        )}
        {a.progress && (
          <div className="art-screen">
            <div className="art-card art-working" role="status">
              <div className="art-orbit">
                <Sparkles />
                <LoaderCircle />
              </div>
              <b>{a.progress}</b>
              <small>{tr('{0}초 경과 · 완료되면 직접 검토하세요', a.elapsed)}</small>
              <div className="art-loading" />
              <button onClick={() => a.cancel()}>
                <Square />
                {tr('중지')}
              </button>
            </div>
          </div>
        )}
        {a.candidate && m && (
          <div className="art-screen">
            <div className="art-card art-stack">
              <div className="art-heading">
                <b>{tr('그림 교체')}</b>
                <button data-ui-hint="" aria-label={tr('교체 취소')} onClick={() => a.show(undefined)}>
                  <X />
                </button>
              </div>
              <div className="art-row">
                {[m.url, a.candidate.url].map((url, i) => (
                  <figure key={i}>
                    <img src={url} alt={i ? tr('새 그림') : tr('기존 그림')} />
                    <figcaption>{i ? tr('새 그림') : tr('기존 그림')}</figcaption>
                  </figure>
                ))}
              </div>
              <p>
                {tr('주석을 유지하면 새 그림의 같은 비율 위치에 놓입니다. 물체가 이동했다면 지시선 끝을 옮겨 주세요.')}
              </p>
              <div className="art-row">
                <button className="art-subtle" onClick={() => a.show(undefined)}>
                  {tr('취소')}
                </button>
                {m.notes.length > 0 && (
                  <button className="art-subtle" onClick={() => a.accept(false)}>
                    {tr('주석 비우기')}
                  </button>
                )}
                <button className="art-primary" onClick={() => a.accept(true)}>
                  {m.notes.length ? tr('주석 유지하고 교체') : tr('그림 교체')}
                </button>
              </div>
            </div>
          </div>
        )}
        {confirm && (
          <div className="art-screen">
            <div className="art-card art-stack" role="alertdialog" aria-label={tr('편집 종료')}>
              <b>{tr('삽화 편집을 마칠까요?')}</b>
              <p>
                {tr('버리면 이 창에서 편집한 삽화와 임시 저장한 초안이 삭제됩니다.')}
                {a.progress && tr(' 실행 중인 요청은 중지해도 요금이 발생할 수 있습니다.')}
              </p>
              {backup.dirty && !a.progress && (
                <button className="art-subtle" disabled={placing} onClick={() => void exit(true)}>
                  {tr('초안으로 남기고 닫기')}
                </button>
              )}
              {reviewing && <small>{tr('아직 넣지 않은 AI 주석 제안은 초안에 포함되지 않습니다.')}</small>}
              <div className="art-row">
                <button autoFocus className="art-primary" onClick={() => ask(false)}>
                  <ChevronLeft />
                  {tr('계속 편집')}
                </button>
                <button className="art-danger" disabled={placing} onClick={() => void exit(false)}>
                  {tr('버리고 닫기')}
                </button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
