import { t as tr } from '../../src/i18n/index'
import {memo, useEffect, useMemo, useRef, useState, type PointerEvent} from 'react'
import type {Panel} from '../../src/authoring/model'
import {assemble} from '../../src/integrated/assembly'
import {definition, type LabState} from '../../src/integrated/catalog'
import {boundControl, fineStep, positionLabel, valueLabel} from './controls'
import {atFraction, formatted, fractionAt, type Run} from '../../src/integrated/model'
import {sceneWidth, sceneHeight, type Target} from '../../src/integrated/picture'
import {chartFrame, graphs} from '../../src/integrated/results'
import {draw} from '../render'

export function drawPanel({width, height, marks}: Panel, transparent = false) {
  return draw({figureVersion: 1, page: {width, height}, typography: 'kice-print', background: transparent ? 'transparent' : 'white', marks})
}

// Use the editor's own sanitized print rendering for equipment, plots and
// sheets. A slow frame may finish after seeking or switching experiments.
export const Paper = memo(function Paper({panel, title, overlay}: {panel: Panel; title: string; overlay?: boolean}) {
  const [source, show] = useState<{svg: string; error?: string}>()
  useEffect(() => {
    let current = true
    drawPanel(panel, overlay).then(d => { if (current) show({svg: d.svg}) },
      (e: Error) => { if (current) show({svg: '', error: e.message}) })
    return () => { current = false }
  }, [panel, overlay])
  return source?.error ? <p role="alert">{source.error}</p> :
    <div className="science-paper" data-overlay={overlay} role="img" aria-label={title} aria-busy={!source}
      style={{aspectRatio: panel.width + ' / ' + panel.height}}
      dangerouslySetInnerHTML={{__html: source?.svg ?? ''}} />
})

export type Tune = (key: string, value: number, gesture?: string) => void

type Props = {state: LabState; run: Run; seek: (position: number) => void}
type Drag = {id: number; value: number; origin: number; moved: boolean; gesture: string}
function Hotspot({target: t, state, seek, tune, focus}: Omit<Props, 'run'> & {
  target: Target; tune: Tune; focus: (key: string) => void
}) {
  const drag = useRef<Drag | undefined>(undefined)
  const id = state.experiment, {controls, axis} = definition(id)
  const c = controls.find(c => c.key === t.key), horizontal = t.direction === 'x'
  const value = c ? state.settings[t.key] : state.position
  const title = tr(c?.label ?? axis.label)
  const hint = c ? valueLabel(c, value) : positionLabel(id, value)
  const min = c?.min ?? axis.from, max = c?.max ?? axis.to, step = c?.step ?? (max - min) / axis.intervals
  function set(value: number, gesture?: string) {
    if (c) tune(t.key, boundControl(c, value), gesture)
    else seek(value)
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const g = drag.current
    if (!g || g.id !== e.pointerId) return
    const delta = (horizontal ? e.clientX : e.clientY) - g.origin
    if (!g.moved && Math.abs(delta) < 3) return
    g.moved = true
    const scale = sceneWidth / e.currentTarget.parentElement!.getBoundingClientRect().width
    const distance = (horizontal ? 1 : -1) * delta * scale * (max - min) / t.span
    const tick = c && e.altKey ? fineStep(c) : step
    const moveBy = c ? Math.round(distance * (e.altKey ? 0.1 : 1) / tick) * tick : distance
    set(g.value + moveBy, g.gesture)
  }
  function cancel(element: HTMLButtonElement) {
    const g = drag.current
    drag.current = undefined
    delete element.dataset.labDragging
    if (g?.moved) {
      if (c) tune(t.key, g.value, g.gesture)
      else seek(g.value)
    }
  }
  function activate() {
    if (t.select !== undefined) set(t.select)
    else if (c?.options) set((value + 1) % c.options.length)
    else if (c) focus(t.key)
  }
  const choice = t.select === undefined ? undefined : title + ' ' + t.select + tr(c?.unit ?? '')
  return <button className="science-hit" data-hit={t.key} aria-label={choice ?? tr('{0} 직접 조절', title)}
    aria-pressed={choice ? t.select === value : undefined} data-ui-hint={choice ?? title + ' · ' + hint}
    aria-description={choice ? tr('클릭해서 선택합니다.') : c?.options ? tr('클릭하면 다음 항목으로 바뀝니다.') : tr('{0}로 끌어 조절합니다.', (horizontal ? tr('좌우') : tr('상하')))}
    style={{left: t.x / sceneWidth * 100 + '%', top: t.y / sceneHeight * 100 + '%',
      width: t.w / sceneWidth * 100 + '%', height: t.h / sceneHeight * 100 + '%',
      cursor: choice || c?.options ? 'pointer' : horizontal ? 'ew-resize' : 'ns-resize'}}
    onPointerDown={e => {
      if (e.button || !e.isPrimary) return
      e.preventDefault()
      e.currentTarget.focus({preventScroll:true})
      e.currentTarget.dataset.labDragging = ''
      e.currentTarget.setPointerCapture(e.pointerId)
      seek(state.position)
      drag.current = {id: e.pointerId, origin: horizontal ? e.clientX : e.clientY,
        value, moved: false, gesture: 'drag:part:' + performance.now()}
    }}
    onPointerMove={move}
    onLostPointerCapture={e => cancel(e.currentTarget)}
    onPointerUp={e => {
      if (drag.current?.id !== e.pointerId) return
      move(e)
      if (!drag.current.moved) {
        if (c) activate()
        else {
          const box = e.currentTarget.getBoundingClientRect()
          let fraction = horizontal ? (e.clientX - box.left) / box.width : (box.bottom - e.clientY) / box.height
          if (t.span < 0) fraction = 1 - fraction
          seek(atFraction(id, fraction))
        }
      }
      drag.current = undefined
      delete e.currentTarget.dataset.labDragging
    }}
    onClick={e => { if (e.detail === 0) activate() }}
    onKeyDown={e => {
      if (e.key === 'Escape' && drag.current) {
        e.preventDefault()
        cancel(e.currentTarget)
        return
      }
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
      e.preventDefault()
      const sign = ['ArrowRight', 'ArrowUp'].includes(e.key) ? 1 : -1
      const increment = e.shiftKey ? 10 * step : c && e.altKey ? fineStep(c) : step
      set(e.key === 'Home' ? min : e.key === 'End' ? max : value + sign * increment, 'key:' + t.key)
    }} />
}

const Background = memo(function Background({panel}: {panel: Panel; identity: string}) {
  return <Paper panel={panel} title={tr('실험 배경')} />
}, (a, b) => a.identity === b.identity)

export function Apparatus({state, run, seek, tune, focus}: Props & {tune: Tune; focus: (key: string) => void}) {
  const panel = useMemo(() => assemble(state, run), [state, run])
  const {backdrop, width, height, marks} = panel
  const foreground = useMemo(() => backdrop ? {width, height, marks: marks.slice(backdrop.count)} : panel,
    [panel, backdrop, width, height, marks])
  return <div className="science-scene">
    {backdrop && <Background panel={{width, height, marks: marks.slice(0, backdrop.count)}}
      identity={state.experiment + ':' + backdrop.key} />}
    <Paper panel={foreground} title={tr('실험 장치')} overlay={!!backdrop} />
    {panel.targets.map((t, i) => <Hotspot key={t.key + i} state={state} target={t} seek={seek} tune={tune} focus={focus} />)}
  </div>
}

// A pair of independent print objects can share a row on the desk and
// stack on a phone, while keeping a common cursor and physical domain.
export function Plots({state, run, baseline, seek}: Props & {baseline?: Run}) {
  const id = state.experiment, position = state.position
  const {x, y, stride, w, h} = chartFrame
  const charts = useMemo(() => {
    const panel = graphs(id, run, baseline)
    return panel.marks.map((m, i) => ({
      width: stride, height: panel.height, factor: panel.factors[i],
      marks: [{...m, x: m.x - i * stride}],
    }))
  }, [id, run, baseline, stride])
  const [hover, inspect] = useState<number>()
  const at = hover ?? position
  const values = run.read(at), q = run.quantities, {axis} = definition(id)
  const col = x + fractionAt(id, at) * w
  const point = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    return atFraction(id, (e.clientX - box.left) / box.width)
  }
  return <div className="science-plots">
    {charts.map((panel, i) => {
      const m = panel.marks[0]
      return <div className="science-chart" key={i}>
        <Paper panel={panel} title={tr('{0} 그래프', tr(q[i].label))} />
        <svg viewBox={'0 0 ' + panel.width + ' ' + panel.height}>
          <line x1={col} x2={col} y1={y} y2={y + h} stroke="#2688dc" strokeWidth={1.5} strokeDasharray="5 4" />
          <circle cx={col} cy={m.y - m.yAxis.unit * values[i] * panel.factor} r={5} fill="#0a80d6" stroke="white" strokeWidth={1.8} />
          <rect x={x} width={w} y={y - 8} height={h + 16} fill="transparent" role="slider" tabIndex={0}
            aria-label={tr('{0} 탐색', tr(q[i].label))} aria-valuemin={axis.from} aria-valuemax={axis.to}
            aria-valuenow={position} aria-valuetext={positionLabel(id, position)}
            style={{cursor: 'crosshair', touchAction: 'none'}}
            onPointerDown={e => {
              if (e.button || !e.isPrimary) return
              e.currentTarget.setPointerCapture(e.pointerId)
              inspect(undefined)
              seek(point(e))
            }}
            onPointerMove={e => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(point(e))
              else if (e.pointerType === 'mouse') inspect(point(e))
            }}
            onPointerLeave={() => inspect(undefined)}
            onPointerUp={() => inspect(undefined)}
            onPointerCancel={() => inspect(undefined)}
            onKeyDown={e => {
              if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
              e.preventDefault()
              inspect(undefined)
              const step = (axis.to - axis.from) / axis.intervals * (e.shiftKey ? 10 : 1)
              const delta = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : step
              seek(e.key === 'Home' ? axis.from : e.key === 'End' ? axis.to : position + delta)
            }} />
        </svg>
      </div>
    })}
    {hover !== undefined && <output className="science-readout">{positionLabel(id, at)}
      {values.slice(0, 2).map((v, i) => <span key={i}>{tr(q[i].label)} {formatted(q[i], v, at)} {tr(q[i].unit)}</span>)}
    </output>}
  </div>
}
