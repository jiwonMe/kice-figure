import { t } from '../../src/i18n/index'
import {useCallback, useMemo, useRef, useState, type KeyboardEvent} from 'react'
import {
  Check, ChevronDown, Download, FileImage, FileSpreadsheet, FileType, FlaskConical, Frame, Maximize2,
  Minimize2, PanelLeft, Redo2, SlidersHorizontal, Undo2, X, ZoomIn, ZoomOut,
} from 'lucide-react'
import {Dialog, DialogContent, DialogDescription, DialogTitle} from '../components/ui/dialog'
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from '../components/ui/dropdown-menu'
import type {CommitResult} from '../canvas/useDropPreview'
import {download} from '../model'
import {type ScienceSession} from '../physics/suspension/LabProvider'
import {useLabDraft} from '../lab/useLabDraft'
import {experimentChanged, type ExperimentView} from '../lab/drafts'
import {useLabAutosave} from '../lab/autosave'
import {propertyPage} from '../panel-memory'
import {usePlayback} from '../physics/suspension/usePlayback'
import {saveDrawing} from '../physics/suspension/files'
import {duration} from '../../src/physics/suspension/types'
import {course, definition, initialLab, outputs, topic, type ExperimentId, type LabState} from '../../src/integrated/catalog'
import {atFraction, fractionAt, positionAt, simulate, toCsv} from '../../src/integrated/model'
import {laboratoryPanel} from '../../src/integrated/assembly'
import {updateLaboratory} from '../../src/integrated/linked'
import {Conditions} from './Conditions'
import {Navigator, type LabNavigation} from './Navigator'
import {findLabField, focusLabField} from '../lab/ControlPanel'
import {useLabLinks} from '../lab/linkedFields'
import {Notebook, Transport} from './Notebook'
import {Apparatus, drawPanel, type Tune} from './Paper'
import '../physics/suspension/studio.css'
import './studio.css'

type Props = {session: ScienceSession; apply: (state: LabState) => CommitResult; close: (inserted?: boolean) => void}

function openExperiment(state: LabState): ExperimentView {
  return {state, page: propertyPage()}
}

export default function ScienceStudio(props: Props) {
  const {initial, drafts} = props.session
  const [store] = useState(() => new Map(drafts?.experiments))
  const [active, set] = useState(() => store.get(initial.experiment) ?? openExperiment(initial))
  const [nav, remember] = useState<LabNavigation>(() => ({
    edited: new Set(store.keys()), collapsed: new Set(), editedOnly: false, keyboard: false,
  }))
  const [full, expand] = useState(false)
  function collect(view: ExperimentView, inserted: boolean) {
    const experiments = new Map([...store].filter(([, item]) => experimentChanged(item.state)))
    experiments.delete(view.state.experiment)
    if (!inserted && experimentChanged(view.state)) experiments.set(view.state.experiment, view)
    return experiments
  }
  return <Experiment key={active.state.experiment} {...props} collect={collect}
    view={active} nav={nav} full={full} expand={expand}
    switchTo={(view, next, selection) => {
      if (next === view.state.experiment) return
      store.set(view.state.experiment, view)
      remember(selection)
      set(store.get(next) ?? openExperiment(initialLab(next)))
    }} />
}

function Experiment({session, view, nav, apply, close, collect, full, expand, switchTo}: Props & {
  view: ExperimentView; nav: LabNavigation; full: boolean; expand: (next: boolean) => void
  collect: (view: ExperimentView, inserted: boolean) => Map<ExperimentId, ExperimentView>
  switchTo: (view: ExperimentView, next: ExperimentId, selection: LabNavigation) => void
}) {
  const links = useLabLinks()
  const {existing} = session
  const root = useRef<HTMLDivElement>(null)
  const {state: initial, page} = view
  const {m, change, history, undo, redo, canUndo, canRedo} = useLabDraft(initial, view.history)
  const {experiment: id, settings, baseline, output} = m
  const {title, axis, question} = definition(id)
  const edited = experimentChanged(m)
  const run = useMemo(() => simulate(id, settings), [id, settings])
  const refRun = useMemo(() => baseline && simulate(id, baseline), [id, baseline])
  const player = usePlayback(fractionAt(id, initial.position) * duration)
  const position = atFraction(id, player.time / duration)
  const state = useMemo(() => ({...m, position}), [m, position])
  const [busy, saveBusy] = useState(false)
  const [error, report] = useState('')
  const [list, showList] = useState(false)
  const [conditions, showConditions] = useState(false)
  const [zoom, magnify] = useState(false)

  function seek(value: number) {
    player.seek(fractionAt(id, positionAt(id, value)) * duration)
  }
  // Playback changes position on every frame. Keep the browser and dials
  // independent of the clock while retaining the latest frame when switching.
  const latest = useRef<ExperimentView>(view)
  latest.current = {state, history, page}
  useLabAutosave(session.drafts, m, inserted => ({experiments: collect(latest.current, inserted)}))
  const choose = useCallback((next: ExperimentId, selection: LabNavigation) => {
    showList(false)
    switchTo(latest.current, next, selection)
  }, [switchTo])
  const tune = useCallback<Tune>((key, value, gesture) => {
    change({settings: {...settings, [key]: value}}, gesture)
  }, [settings, change])
  function focus(key: string) {
    showConditions(window.matchMedia('(max-width: 890px)').matches)
    focusLabField(root.current, key)
  }
  const preview = useCallback((state: LabState) => {
    const panel = laboratoryPanel(state)
    if (!existing) return panel
    // Use the actual merge for print previews and downloads, including any
    // direct edits already made on child layers in the editor.
    const group = updateLaboratory(existing.mark, state)
    const scale = group.parameters.scale
    return {width: Math.ceil(panel.width * scale), height: Math.ceil(panel.height * scale), marks: group.marks}
  }, [existing])

  async function save(kind: 'insert' | 'csv' | 'png' | 'svg') {
    if (busy) return
    report('')
    saveBusy(true)
    try {
      player.seek(player.time)
      if (kind === 'insert') {
        if (await apply(state) === false) throw Error(t('도판에 적용할 수 없습니다. 조건을 확인해 주세요.'))
        close(true)
      } else if (kind === 'csv') {
        download(t(title) + '.csv', toCsv(id, settings, baseline), 'text/csv;charset=utf-8')
      } else {
        await saveDrawing(t(title), await drawPanel(preview(state)), kind)
      }
    } catch (e) {
      report(e instanceof Error ? e.message : t('실험 결과를 저장하지 못했습니다.'))
    } finally { saveBusy(false) }
  }

  function key(e: KeyboardEvent<HTMLDivElement>) {
    const el = e.target as Element
    if (e.defaultPrevented || e.nativeEvent.isComposing || !root.current?.contains(el)) return
    if (findLabField(e, () => { showList(false); showConditions(window.matchMedia('(max-width: 890px)').matches) })) return
    if (!existing && (e.metaKey || e.ctrlKey) && e.code === 'KeyF') {
      e.preventDefault()
      showConditions(false)
      showList(window.matchMedia('(max-width: 1090px)').matches)
      requestAnimationFrame(() => {
        const input = root.current?.querySelector<HTMLInputElement>('.science-search input')
        input?.focus()
        input?.select()
      })
      return
    }
    if (el.closest('input,textarea,.property-finder')) return
    if (e.ctrlKey || e.metaKey) {
      if (e.code === 'KeyZ' || e.code === 'KeyY') {
        e.preventDefault()
        if (e.shiftKey || e.code === 'KeyY') redo()
        else undo()
      }
    } else if (e.code === 'Space' && !el.closest('button')) {
      e.preventDefault()
      if (!e.repeat) player.toggle()
    } else if (['Home','End','ArrowLeft','ArrowRight'].includes(e.key) && !el.closest('[role=slider]')) {
      e.preventDefault()
      const step = (axis.to - axis.from) / axis.intervals * (e.shiftKey ? 10 : 1)
      seek(e.key === 'Home' ? axis.from : e.key === 'End' ? axis.to : position + (e.key === 'ArrowLeft' ? -step : step))
    }
  }
  const sidebar = existing ? 'editing' : list ? 'shown' : 'auto'
  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent ref={root} className="lab-studio science-studio" data-full={full} data-sidebar={sidebar}
      data-conditions={conditions} showCloseButton={false} tabIndex={-1}
      onOpenAutoFocus={e => {
        e.preventDefault()
        const item = nav.keyboard && root.current?.querySelector<HTMLElement>('.science-nav [aria-current=true]')
        const target = item && item.getClientRects().length ? item : root.current
        target?.focus({preventScroll: true})
      }}
      onInteractOutside={e => e.preventDefault()} onKeyDown={key}
      onEscapeKeyDown={e => {
        if (e.isComposing || (e.target as Element).closest('input,.property-finder,[data-lab-dragging]')) e.preventDefault()
        else if (list || conditions) {
          e.preventDefault()
          showList(false)
          showConditions(false)
        }
      }}>
      <DialogDescription className="sr-only">{t('실험 도구를 끌거나 조건을 바꾸고 측정값과 그래프, 표를 도판에 넣을 수 있습니다.')}</DialogDescription>
      <header className="lab-header">
        {!existing && <button className="science-open-list" aria-label={t('실험 목록')} aria-expanded={list}
          onClick={() => {showList(!list); showConditions(false)}}><PanelLeft /></button>}
        <DialogTitle><FlaskConical />{t('통합과학 실험실')}</DialogTitle>
        <div className="lab-history">
          <button aria-label={t('실험 실행 취소')} disabled={!canUndo} onClick={undo} data-ui-hint={t('실행 취소 (⌘ Z)')}><Undo2 /></button>
          <button aria-label={t('실험 다시 실행')} disabled={!canRedo} onClick={redo} data-ui-hint={t('다시 실행 (⇧ ⌘ Z)')}><Redo2 /></button>
        </div>
        <div className="lab-spacer" />
        <DropdownMenu>
          <DropdownMenuTrigger className="lab-output" aria-label={t('도판 구성')} data-ui-hint={t('도판 구성 · {0}', t(outputs[output]))}>
            <Frame /><span>{t(outputs[output])}</span><ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="lab-menu">
            {(Object.keys(outputs) as LabState['output'][]).map(k =>
              <DropdownMenuItem key={k} onSelect={() => change({output: k})}>
                {t(outputs[k])}{output === k && <Check className="ml-auto" />}
              </DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger disabled={busy} aria-label={t('실험 결과 내보내기')} data-ui-hint={t('결과 내보내기')}><Download /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="lab-menu">
            <DropdownMenuItem onSelect={() => void save('png')}><FileImage />{t('도판 PNG')}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void save('svg')}><FileType />{t('도판 SVG')}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void save('csv')}><FileSpreadsheet />{t('전체 측정값 CSV')}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <button className="lab-expand" aria-label={full ? t('창 크기 복원') : t('창 최대화')} onClick={() => expand(!full)}>
          {full ? <Minimize2 /> : <Maximize2 />}</button>
        <button className="lab-primary" disabled={busy} onClick={() => void save('insert')}>
          <Check /><span>{t('도판에 ')}</span>{existing ? t('적용') : t('넣기')}
        </button>
        <button aria-label={t('실험실 닫기')} data-ui-hint={t('닫기 (Esc)')} disabled={busy} onClick={() => close()}><X /></button>
      </header>
      <div className="science-bench" {...links}>
        {!existing && <Navigator id={id} choose={choose} memory={nav} edited={edited} />}
        <div className="science-work">
          <div className="science-intro">
            <div><span>{t('통합과학 {0}', course(id))}</span><span>{t(topic(id))}</span></div>
            <h3>{t(title)}
              <button className="science-zoom" aria-label={zoom ? t('장치 전체 보기') : t('장치 확대')} aria-pressed={zoom}
                data-ui-hint={zoom ? t('장치 전체 보기') : t('장치 확대')} onClick={() => magnify(!zoom)}>
                {zoom ? <ZoomOut /> : <ZoomIn />}
              </button>
            </h3>
            <p>{t(question)}</p>
            <button aria-label={t('실험 조건 열기')} className="science-open-controls" aria-expanded={conditions}
              onClick={() => {showConditions(!conditions); showList(false)}}><SlidersHorizontal />{t('조건')}</button>
          </div>
          <div className="science-scroll" data-zoom={zoom} tabIndex={zoom ? 0 : undefined}
            aria-label={zoom ? t('확대한 실험 장치') : undefined}>
            <Apparatus state={state} run={run} seek={seek} tune={tune} focus={focus} />
          </div>
          <Transport id={id} run={run} player={player} position={position} seek={seek} />
          <Notebook state={state} run={run} baseline={refRun} change={change} seek={seek} preview={preview} />
        </div>
        {(list || conditions) && <button className="science-shade" aria-label={t('패널 닫기')}
          onClick={() => {showList(false); showConditions(false)}} />}
        <Conditions lab={m} page={page} change={change} tune={tune} />
      </div>
      {error && <div role="alert" className="lab-error">{error}<button aria-label={t('오류 닫기')} onClick={() => report('')}><X /></button></div>}
    </DialogContent>
  </Dialog>
}
