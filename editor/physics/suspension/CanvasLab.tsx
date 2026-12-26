import { t } from '../../../src/i18n/index'
import { useLayoutEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Maximize, Pause, Play, SkipBack } from 'lucide-react'
import { simulate, fixed } from '../../../src/physics/suspension/model'
import { sceneWidth } from '../../../src/physics/suspension/scene'
import { sceneName } from '../../../src/physics/suspension/render'
import type { SuspensionLabMark as Lab } from '../../../src/physics/suspension/types'
import { markPath } from '../../model'
import { useLab } from './LabProvider'
import { VehicleScene } from './VehicleScene'
import { usePlayback } from './usePlayback'
import './canvas-lab.css'

/** Keep the drawing immutable. Mount a live view beside this one layer's
 * static scene so siblings, annotations, hit testing and SVG export are intact. */
export function CanvasLab({ m, svg, id }: { m: Lab; svg: SVGSVGElement; id: string }) {
  const { edit } = useLab()
  const player = usePlayback(m.time)
  const [host, setHost] = useState<SVGGElement>()
  const active = m.output !== 'graphs' && (player.playing || player.time !== m.time)
  const result = useMemo(() => active ? simulate(m, m) : undefined, [m, active])
  useLayoutEffect(() => {
    const layer = svg.querySelector('[data-layer="' + id + '"]')
    const still = layer?.querySelector<SVGGElement>('g.' + sceneName)
    if (!active || !still) return
    const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    overlay.setAttribute('pointer-events', 'none')
    overlay.setAttribute('transform', 'scale(' + m.width / sceneWidth + ')')
    still.after(overlay)
    still.style.opacity = '0'
    setHost(overlay)
    return () => {
      overlay.remove()
      still.style.removeProperty('opacity')
    }
  }, [active, svg, id, m])
  return (
    <div className="lab-quick">
      {m.output !== 'graphs' && <>
        <button onClick={player.toggle} aria-label={player.playing ? t('캔버스 일시정지') : t('캔버스 재생')}
          data-ui-hint="" aria-description={player.playing ? t('일시정지') : t('도판에서 재생')}>{player.playing ? <Pause /> : <Play />}</button>
        {active && <button aria-label={t('저장된 장면으로')} data-ui-hint="" onClick={() => player.seek(m.time)}>
          <SkipBack />{fixed(player.time)} s
        </button>}
      </>}
      <button onClick={() => { player.seek(player.time); edit({ ...m, time: +fixed(player.time, 3) }, markPath(id)) }}
        data-ui-hint="" aria-description={t('노면 응답 실험실 열기')} aria-label={t('실험실 열기')}><Maximize />{t('실험실')}</button>
      {host && active && result && createPortal(
        <VehicleScene m={m} time={player.time} result={result} paper={{
          pen: (m.strokeWidth ?? m.width / 600) * 600 / m.width,
          size: (m.fontSize ?? m.width / 50) * 50 / m.width,
        }} />, host,
      )}
    </div>
  )
}
