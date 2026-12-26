import { t } from '../../src/i18n/index'
import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react'
import {Check, FlaskConical, Pause, Play, SkipBack} from 'lucide-react'
import type {LinkedGroup} from '../../src/authoring/custom/object'
import {isRoadLab, laboratoryState, playbackFrames, roadSettings, updateLaboratory, updateRoad} from '../../src/integrated/linked'
import {positionLabel} from './controls'
import {atFraction, fractionAt} from '../../src/integrated/model'
import {fixed} from '../../src/physics/suspension/model'
import {duration} from '../../src/physics/suspension/types'
import {useLab} from '../physics/suspension/LabProvider'
import {usePlayback} from '../physics/suspension/usePlayback'
import {markPath, type Update} from '../model'
import {draw} from '../render'
import '../physics/suspension/canvas-lab.css'

type Props = {group: LinkedGroup; id: string; svg: SVGSVGElement; update: Update}

// Keep the source SVG mounted, including its label bindings and hit targets.
// A frame is temporary until the user explicitly picks it for the document.
function LiveScene({group, svg, id, position, fail}: Omit<Props, 'update'> & {
  position: number; fail: (reason: string) => void
}) {
  const paint = useMemo(() => playbackFrames(group), [group])
  const failRef = useRef(fail)
  useLayoutEffect(() => { failRef.current = fail })
  const show = useRef<(markup: string, skip: number) => void>(undefined)
  useLayoutEffect(() => {
    const layer = svg.querySelector<SVGGElement>('g[data-layer="' + id + '"]')
    const children = Array.from(layer?.querySelectorAll<SVGGElement>('g[data-layer]') ?? [])
      .filter(el => /^\d+$/.test(el.dataset.layer!.slice(id.length + 1)))
      .map(el => ({el, index: Number(el.dataset.layer!.slice(id.length + 1)), opacity: el.style.opacity}))
    const host = children[0]?.el.parentElement
    if (!host) return
    const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    overlay.setAttribute('pointer-events', 'none')
    overlay.setAttribute('aria-hidden', 'true')
    overlay.setAttribute('data-experiment-frame', id)
    host.appendChild(overlay)
    show.current = (markup, skip) => {
      overlay.innerHTML = markup
      for (const {el, index, opacity} of children) el.style.opacity = index < skip ? opacity : '0'
    }
    return () => {
      show.current = undefined
      overlay.remove()
      for (const {el, opacity} of children) el.style.opacity = opacity
    }
  }, [svg, id])
  useEffect(() => {
    let active = true
    async function render() {
      const {width, height, marks, skip} = paint(position)
      const drawing = await draw({figureVersion: 1, page: {width, height}, background: 'transparent',
        typography: 'kice-print', marks})
      if (active) show.current?.(drawing.svg, skip)
    }
    render().catch((e: Error) => { if (active) failRef.current(e.message) })
    return () => { active = false }
  }, [paint, svg, position])
  return null
}

export function CanvasExperiment({group, id, svg, update}: Props) {
  const lab = useLab()
  const initial = useMemo(() => isRoadLab(group) ? roadSettings(group) : laboratoryState(group), [group])
  const road = !('experiment' in initial)
  const start = road ? initial.time : fractionAt(initial.experiment, initial.position) * duration
  const player = usePlayback(start)
  const saved = road ? initial.time : initial.position
  const current = player.time === start ? saved :
    road ? +fixed(player.time, 3) : atFraction(initial.experiment, player.time / duration)
  const [error, report] = useState('')
  const visible = road ? initial.speed > 0 && initial.layout !== 'table' &&
    (initial.output !== 'graphs' || initial.view === 'time') : initial.output !== 'table' || !initial.readings?.length
  const active = visible && (player.playing || current !== saved)
  function fail(message: string) {
    player.seek(start)
    report(message)
  }
  function apply() {
    try {
      player.seek(start)
      const next = road ? updateRoad(group, {...initial, time: current}) :
        updateLaboratory(group, {...initial, position: current})
      update([[markPath(id), next]])
    } catch (e) { fail((e as Error).message) }
  }
  const toggle = player.playing ? t('캔버스 일시정지') : t('캔버스 재생')
  return <div className="lab-quick">
    {visible && <button aria-label={toggle} data-ui-hint={toggle} onClick={() => {report(''); player.toggle()}}>
      {player.playing ? <Pause /> : <Play />}
    </button>}
    {active && <>
      <LiveScene group={group} id={id} svg={svg} position={current} fail={fail} />
      <button aria-label={t('저장된 장면으로')} data-ui-hint={t('저장된 장면으로')} onClick={() => player.seek(start)}>
        <SkipBack />{road ? fixed(current, 3) + ' s' : positionLabel(initial.experiment, current)}
      </button>
      <button aria-label={t('현재 장면 적용')} data-ui-hint={t('현재 장면 적용')} onClick={apply}><Check /></button>
    </>}
    {error && <span role="alert" className="lab-quick-error" title={error}>{error}</span>}
    <button aria-label={t('실험실 열기')} data-ui-hint={road ? t('노면 응답 실험실 열기') : t('통합과학 실험실 열기')} onClick={() => {
      player.seek(player.time)
      if (road) lab.edit({...initial, time: current}, markPath(id), group)
      else lab.editScience(group, markPath(id), current)
    }}><FlaskConical />{t('실험실')}</button>
  </div>
}
