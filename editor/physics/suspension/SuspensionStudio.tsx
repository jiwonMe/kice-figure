import { t } from '../../../src/i18n/index'
import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Popover } from 'radix-ui'
import {
  CarFront, Check, ChevronDown, Download, Eye, FileImage, FileSpreadsheet, FileType, Frame, Info,
  LocateFixed, Maximize2, Minimize2, Redo2, Undo2, X,
} from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu'
import type { CommitResult } from '../../canvas/useDropPreview'
import { duration } from '../../../src/physics/suspension/types'
import { roadOutputs, type RoadDraft as Lab, type RoadLayout } from '../../../src/integrated/road'
import { experiment, fixed, type Experiment } from '../../../src/physics/suspension/model'
import { Conditions } from './Conditions'
import { findLabField, focusLabField } from '../../lab/ControlPanel'
import { useLabLinks } from '../../lab/linkedFields'
import { ResponseCharts } from './ResponseCharts'
import { RoadPaper } from './VehicleScene'
import { Transport } from './Transport'
import { measurements } from './measurements'
import { roadPrintPanel, saveCSV, saveFigure } from './files'
import { Paper } from '../../integrated/Paper'
import { sameInput, useLabDraft } from '../../lab/useLabDraft'
import { propertyPage } from '../../panel-memory'
import { useLabAutosave } from '../../lab/autosave'
import { usePlayback } from './usePlayback'
import type { LabSession } from './LabProvider'
import './studio.css'

function ModelHelp() {
  return (
    <Popover.Root>
      <Popover.Trigger aria-label={t('실험 모형과 조작법')} data-ui-hint=""><Info /></Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={8} collisionPadding={12} className="lab-info" aria-label={t('실험 모형과 조작법')}>
          <h3>{t('한 바퀴에 실리는 차체의 상하 운동')}</h3>
          <p>{t('앞바퀴가 노면을 따라 움직일 때, 용수철과 감쇠기로 연결된 차체가 어떻게 반응하는지 계산합니다. 차량 설정은 실험용 예시입니다.')}</p>
          <p>{t('그림의 차체, 용수철, 감쇠기, 속도 화살표를 가로로 끌어 값을 조절합니다. 클릭하면 수치를 직접 입력할 수 있습니다.')}</p>
          <p>{t('감쇠비 ζ를 고정하고 질량 m이나 강성 k를 바꾸면 감쇠 계수 c = 2ζ√(mk)가 함께 바뀝니다. ζ가 1이면 임계 감쇠입니다.')}</p>
          <p>{t('상대 변위는 차체와 노면의 높이 차입니다. RMS는 요철을 모두 지난 뒤 3초간의 가속도 실효값입니다. 연속 요철과 평지는 8초 전체를 사용합니다.')}</p>
          <p>{t('주파수 응답은 정현파 노면에 대한 진폭비입니다. 20을 넘는 공진은 그래프 위쪽에서 잘립니다. 무감쇠 공진에서는 진폭비가 무한대로 발산합니다.')}</p>
          <div><kbd>Space</kbd>{t(' 재생·정지 ')}<kbd>←</kbd><kbd>→</kbd>{t(' 0.01초 이동')}</div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function PrintChoice({m, change}: {m: Lab; change: (patch: Partial<Lab>) => void}) {
  const output = m.layout ?? m.output ?? 'both'
  const options: RoadLayout[] = m.layout ? Object.keys(roadOutputs) as RoadLayout[] : ['both', 'scene', 'graphs']
  function set(key: RoadLayout) {
    if (m.layout) change({layout: key})
    else if (key === 'both' || key === 'scene' || key === 'graphs') change({output: key})
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="lab-output" aria-label={t('도판 구성')} data-ui-hint="" aria-description={t('도판 구성 · {0}', t(roadOutputs[output]))}>
        <Frame /><span>{t(roadOutputs[output])}</span><ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="lab-menu" align="end">
        {options.map(key =>
          <DropdownMenuItem key={key} onSelect={() => set(key)}>
            {t(roadOutputs[key])}{key === output && <Check className="ml-auto" />}
          </DropdownMenuItem>,
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Summary({m, result, seekPeak}: {m: Lab; result: Experiment; seekPeak: () => void}) {
  return (
    <div className="lab-summary" role="group" aria-label={t('실험 결과')}>
      {measurements(m, result).map(({key, label, unit, value, reference}) => {
        const peak = key === 'peak' && result.current.peak > 0
        const title = key === 'rms' && value === '—' ? t('요철 통과 후 3초가 확보되면 표시됩니다.') :
          key === 'damping' ? t('감쇠비, 차체 질량, 스프링 강성으로 계산한 값') : undefined
        const content = <>
          <span>{t(label)}{peak && <LocateFixed />}</span>
          <strong>{value}{value !== '—' && <small>{unit}</small>}</strong>
          {reference && <span>{t('기준 {0}', reference)}</span>}
        </>
        return peak ? <button key={key} onClick={seekPeak} data-ui-hint="" aria-description={t('최대 가속도 시점으로 이동 · {0} s', fixed(result.current.peakTime, 3))}>
          {content}
        </button> : <div key={key} data-ui-hint={title}>{content}</div>
      })}
    </div>
  )
}

export default function SuspensionStudio({session, apply, close}: {
  session: LabSession; apply: (m: Lab) => CommitResult; close: (inserted?: boolean) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const links = useLabLinks()
  const saved = session.drafts?.road
  const [page] = useState(() => saved?.page ?? propertyPage())
  const {m, change, history, undo, redo, canUndo, canRedo} = useLabDraft(saved?.state ?? session.initial, saved?.history)
  const result = useMemo(() => experiment(m), [m])
  const player = usePlayback(saved?.state.time ?? session.initial.time)
  const [full, expand] = useState(false)
  const [conditions, showConditions] = useState(true)
  const modeTabs = useMemo(() => (
    <div className="lab-switcher">
      <button aria-pressed={conditions} onClick={() => showConditions(true)}>{t('실험 조건')}</button>
      <button aria-pressed={!conditions} onClick={() => showConditions(false)}>{t('응답 분석')}</button>
    </div>
  ), [conditions])
  const [preview, setPreview] = useState(false)
  const proof = useMemo(() => preview ? roadPrintPanel({...m, time: +fixed(player.time, 3)}, session.group) : undefined,
    [preview, m, player.time, session.group])
  const [busy, saving] = useState(false)
  const [error, report] = useState('')
  const editing = !!session.path
  function snapshot() {
    return {...m, time: +fixed(player.time, 3)}
  }
  useLabAutosave(session.drafts, m, inserted => {
    const edited = (Object.keys(m) as (keyof Lab)[]).some(
      key => key !== 'time' && !sameInput(m[key], session.initial[key]),
    )
    return {road: !inserted && edited ? {state: snapshot(), page, history} : undefined}
  })
  async function save(kind: 'png' | 'svg' | 'csv' | 'insert') {
    if (busy) return
    report('')
    saving(true)
    try {
      const figure = snapshot()
      if (kind === 'insert') {
        player.seek(figure.time)
        if (await apply(figure) === false) throw Error(t('도판에 적용하지 못했습니다. 입력값을 확인해 주세요.'))
        close(true)
      } else if (kind === 'csv') saveCSV(figure, result)
      else await saveFigure(figure, kind, session.group)
    } catch (reason) {
      report(reason instanceof Error ? reason.message : t('실험 결과를 저장하지 못했습니다.'))
    } finally {
      saving(false)
    }
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    const target = e.target as Element
    if (e.defaultPrevented || e.nativeEvent.isComposing || !root.current?.contains(target)) return
    if (findLabField(e, () => {showConditions(true); setPreview(false)})) return
    if (target.closest('input[type=text],.property-finder')) return
    if (e.metaKey || e.ctrlKey) {
      if (['KeyZ','KeyY'].includes(e.code)) {
        e.preventDefault()
        if (e.code === 'KeyY' || e.shiftKey) redo()
        else undo()
      }
      return
    }
    if (preview) return
    if (e.code === 'Space' && !target.closest('button')) {
      e.preventDefault()
      if (!e.repeat) player.toggle()
    } else if (!target.closest('input,[role=slider]') && ['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) {
      e.preventDefault()
      player.seek(e.key === 'Home' ? 0 : e.key === 'End' ? duration : player.time +
        (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.1 : e.altKey ? 0.001 : 0.01))
    }
  }
  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
      <DialogContent ref={root} className="lab-studio" data-full={full} showCloseButton={false} tabIndex={-1}
        onOpenAutoFocus={e => { e.preventDefault(); root.current?.focus() }}
        onInteractOutside={e => e.preventDefault()} onEscapeKeyDown={e => {
          if (e.isComposing || (e.target as Element).closest('input,.property-finder,[data-lab-dragging]')) e.preventDefault()
          else if (preview) { e.preventDefault(); setPreview(false) }
        }} onKeyDown={key}>
        <DialogDescription className="sr-only">{t('차량과 노면 조건을 조절하고 주행 장면과 응답 그래프, 결과표를 도판에 넣을 수 있습니다.')}</DialogDescription>
        <header className="lab-header">
          <DialogTitle><CarFront />{t('노면 응답 실험실')}</DialogTitle>
          <ModelHelp />
          <div className="lab-history">
            <button disabled={!canUndo} onClick={undo} aria-label={t('실험 실행 취소')} data-ui-hint="" aria-description={t('실행 취소 (⌘ Z)')}><Undo2 /></button>
            <button disabled={!canRedo} onClick={redo} aria-label={t('실험 다시 실행')} data-ui-hint="" aria-description={t('다시 실행 (⇧ ⌘ Z)')}><Redo2 /></button>
          </div>
          <div className="lab-spacer" />
          <PrintChoice m={m} change={change} />
          {m.layout && <button className="lab-preview-toggle" aria-label={t('도판 미리보기')} aria-pressed={preview}
            data-ui-hint={preview ? t('실험으로 돌아가기 (Esc)') : t('도판 미리보기')}
            onClick={() => { player.seek(player.time); setPreview(!preview) }}><Eye /></button>}
          <DropdownMenu>
            <DropdownMenuTrigger aria-label={t('실험 결과 내보내기')} data-ui-hint="" disabled={busy}><Download /></DropdownMenuTrigger>
            <DropdownMenuContent className="lab-menu" align="end">
              <DropdownMenuItem onSelect={() => void save('png')}><FileImage />{t('도판 PNG')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void save('svg')}><FileType />{t('도판 SVG')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void save('csv')}><FileSpreadsheet />{t('{0} 응답 CSV', m.view === 'time' ? t('시간') : t('주파수'))}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button className="lab-expand" data-ui-hint=""
            aria-label={full ? t('창 크기 복원') : t('창 최대화')} onClick={() => expand(!full)}>
            {full ? <Minimize2 /> : <Maximize2 />}
          </button>
          <button className="lab-primary" onClick={() => void save('insert')} disabled={busy}>
            <Check /><span>{t('도판에 ')}</span>{editing ? t('적용') : t('넣기')}
          </button>
          <button data-ui-hint="" aria-description={t('닫기 (Esc)')} aria-label={t('실험실 닫기')} disabled={busy} onClick={() => close()}><X /></button>
        </header>
        <div className="lab-board" data-conditions={conditions} data-preview={preview} {...links}>
          {proof && <div className="lab-proof">
            <div className="lab-proof-bar">
              <span>{t(roadOutputs[m.layout!])}</span>
              <button onClick={() => setPreview(false)}>{t('실험으로 돌아가기')}</button>
            </div>
            <div className="lab-proof-scroll">
              <Paper panel={proof} title={t('노면 응답 인쇄 도판')} />
            </div>
          </div>}
          <div className="lab-monitor">
            <RoadPaper m={m} time={player.time} result={result.current} change={change} focus={field => {
              showConditions(true)
              focusLabField(root.current, field)
            }} />
            <Transport player={player} m={m} result={result.current} />
          </div>
          {!conditions && modeTabs}
          <Conditions m={m} page={page} initial={session.initial} change={change} tabs={modeTabs} />
          <div className="lab-results">
            <Summary m={m} result={result} seekPeak={() => player.seek(result.current.peakTime)} />
            <ResponseCharts m={m} result={result} player={player} switchView={view => change({view})} />
          </div>
        </div>
        {error && <div role="alert" className="lab-error">{error}<button aria-label={t('오류 닫기')} onClick={() => report('')}><X /></button></div>}
      </DialogContent>
    </Dialog>
  )
}
