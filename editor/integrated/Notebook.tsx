import { t as tr } from '../../src/i18n/index'
import {useMemo, useState} from 'react'
import {ChartSpline, ClipboardPlus, Frame, Pause, Play, Repeat, RotateCcw, SkipBack, Table2, X} from 'lucide-react'
import {Slider} from '../components/ui/slider'
import {SearchSelect} from '../components/ui/search-select'
import {duration} from '../../src/physics/suspension/types'
import {maxReadings} from '../../src/authoring/science/experiments'
import {definition, type ExperimentId, type LabState} from '../../src/integrated/catalog'
import {formatted, fractionAt, type Run} from '../../src/integrated/model'
import {positionLabel} from './controls'
import {readingsTable} from '../../src/integrated/results'
import type {Playback} from '../physics/suspension/usePlayback'
import type {Change} from './Conditions'
import {Paper, Plots} from './Paper'
import type {Panel} from '../../src/authoring/model'

export function Transport({id, position, player: p, run, seek}: {
  id: ExperimentId; position: number; player: Playback; run: Run; seek: (value: number) => void
}) {
  const {axis} = definition(id)
  const title = p.playing ? tr('일시정지') : p.time >= duration ? tr('다시 재생') : tr('재생')
  return <>
    <div className="lab-transport" role="group" aria-label={tr('실험 재생')}>
      <button className="lab-play" aria-label={title} aria-keyshortcuts="Space" data-ui-hint={title + ' (Space)'} onClick={p.toggle}>
        {p.playing ? <Pause fill="currentColor" /> : p.time >= duration ? <RotateCcw /> : <Play fill="currentColor" />}
      </button>
      <button aria-label={tr('처음으로')} data-ui-hint={tr('처음으로 (Home)')} onClick={() => p.seek(0)}><SkipBack /></button>
      <output aria-live="off" aria-label={tr('현재 위치')}>{positionLabel(id, position)}</output>
      <div className="lab-timeline">
        <Slider className="lab-range" aria-label={tr('재생 위치')} aria-valuetext={positionLabel(id, position)}
          min={axis.from} max={axis.to} step={(axis.to - axis.from) / axis.intervals}
          value={position} onValueChange={seek} onPointerDownCapture={() => p.seek(p.time)} />
        {run.events.map(({at, label}, i) => <button className="lab-peak" key={i} aria-label={tr('{0} 시점', tr(label))}
          data-ui-hint={tr(label) + ' · ' + positionLabel(id, at)}
          style={{left: fractionAt(id, at) * 100 + '%'}} onClick={() => seek(at)} />)}
      </div>
      <button aria-label={tr('반복 재생')} data-ui-hint={tr('반복 재생')} aria-pressed={p.loop} onClick={() => p.repeat(!p.loop)}><Repeat /></button>
      <SearchSelect className="lab-rate" aria-label={tr('재생 속도')} value={p.rate} onValueChange={v => p.setRate(+v)}>
        {[0.1, 0.25, 0.5, 1, 1.5, 2].map(n => <option key={n} value={n}>{n}×</option>)}
      </SearchSelect>
    </div>
    {!!run.events.length && <div className="science-events" role="group" aria-label={tr('주요 시점')}>
      {run.events.map(({at, label}, i) => <button key={i} data-ui-hint={positionLabel(id, at)}
        aria-pressed={Math.abs(at - position) < 1e-7} onClick={() => seek(at)}>{tr(label)}</button>)}
    </div>}
  </>
}

function Metrics({at, run, refRun}: {at: number; run: Run; refRun?: Run}) {
  const values = run.read(at), base = refRun?.read(at)
  return <div className="lab-summary" role="group" aria-label={tr('실험 결과')}>
    {run.quantities.map((q, i) => <div key={i}>
      <span>{tr(q.label)}</span>
      <strong>{formatted(q, values[i], at)}<small>{tr(q.unit)}</small></strong>
      {base && refRun && <span>{tr('기준 {0}', formatted(refRun.quantities[i], base[i], at))}</span>}
    </div>)}
  </div>
}

type Props = {
  state: LabState; run: Run; baseline?: Run; change: Change; seek: (t: number) => void
  preview: (state: LabState) => Panel
}
export function Notebook({state, run, baseline, change, seek, preview}: Props) {
  const [tab, select] = useState<'graphs' | 'table' | 'preview'>('graphs')
  const {experiment: id, position: t, readings = []} = state
  const selected = readings.findIndex(v => Math.abs(v - t) < 1e-6)
  const full = readings.length >= maxReadings
  const remove = (i: number) => change({readings: readings.filter((_, j) => i !== j)})
  function record() {
    if (selected >= 0) remove(selected)
    else if (!full) change({readings: [...readings, +t.toFixed(6)].sort((a, b) => a - b)})
    select('table')
    seek(t)
  }
  const panel = useMemo(() => {
    if (tab === 'graphs') return
    try {
      return {paper: tab === 'table' ? readingsTable(state, run) : preview(state)}
    } catch (e) { return {error: (e as Error).message} }
  }, [tab, state, run, preview])
  return <>
    <Metrics at={t} run={run} refRun={baseline} />
    <div className="science-tabs" role="group" aria-label={tr('결과 보기')}>
      <button aria-pressed={tab === 'graphs'} onClick={() => select('graphs')}><ChartSpline />{tr('그래프')}</button>
      <button aria-pressed={tab === 'table'} onClick={() => select('table')}><Table2 />{tr('측정표')}{readings.length > 0 && <small>{readings.length}</small>}</button>
      <button aria-pressed={tab === 'preview'} onClick={() => {seek(t); select('preview')}}><Frame />{tr('도판 미리보기')}</button>
      <div className="lab-spacer" />
      <button onClick={record} className="science-record" disabled={full && selected < 0}
        data-ui-hint={full && selected < 0 ? tr('최대 {0}개까지 기록할 수 있습니다.', maxReadings) :
          tr('기록한 지점만 측정표에 표시합니다.')}>
        <ClipboardPlus />{selected >= 0 ? tr('기록 해제') : tr('지점 기록')}
      </button>
    </div>
    {tab === 'graphs' ? <Plots state={state} run={run} baseline={baseline} seek={seek} /> :
      panel?.paper ? <>
        {tab === 'table' && readings.length > 0 && <div className="science-pins">
          {readings.map((v, i) => <div key={v}>
            <button aria-pressed={i === selected} onClick={() => seek(v)}>{positionLabel(id, v)}</button>
            <button aria-label={tr('{0} 기록 삭제', positionLabel(id, v))} onClick={() => remove(i)}><X /></button>
          </div>)}
          <button onClick={() => change({readings: []})}>{tr('자동 표로 복원')}</button>
        </div>}
        <div className={'science-output ' + tab}>
          <Paper panel={panel.paper} title={tab === 'table' ? tr('측정 결과표') : tr('삽입할 도판')} />
        </div>
      </> : <p role="alert">{panel?.error}</p>}
    <p className="science-note">{tab === 'table' && !readings.length
      ? tr('현재 위치와 주요 시점을 자동으로 채웠습니다. 지점을 기록하면 선택한 값만 남습니다.')
      : run.note(t, run.read(t))}</p>
  </>
}
