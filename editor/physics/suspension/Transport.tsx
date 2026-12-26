import { t } from '../../../src/i18n/index'
import { Slider } from '../../components/ui/slider'
import { Pause, Play, Repeat, RotateCcw, SkipBack } from 'lucide-react'
import { SearchSelect } from '../../components/ui/search-select'
import { excitation, fixed, type Series } from '../../../src/physics/suspension/model'
import { duration, type RoadInput } from '../../../src/physics/suspension/types'
import type { Playback } from './usePlayback'

export function Transport({player: p, m, result}: {player: Playback; m: RoadInput; result: Series}) {
  const {start, end} = excitation(m)
  const title = p.playing ? t('일시정지') : p.time >= duration ? t('다시 재생') : t('재생')
  const percent = (n: number) => n * 100 / duration + '%'
  return (
    <div className="lab-transport" role="group" aria-label={t('실험 재생')}>
      <button aria-label={title} className="lab-play" data-ui-hint="" aria-description={title + ' (Space)'} aria-keyshortcuts="Space" onClick={p.toggle}>
        {p.playing ? <Pause fill="currentColor" /> : p.time >= duration ? <RotateCcw /> : <Play fill="currentColor" />}
      </button>
      <button aria-label={t('처음으로')} data-ui-hint="" aria-description={t('처음으로 (Home)')} onClick={() => p.seek(0)}><SkipBack /></button>
      <output aria-label={t('재생 시각')} aria-live="off">{fixed(p.time, 3)} <span>/ {duration} s</span></output>
      <div className="lab-timeline">
        {start < duration && <i className="lab-event" style={{left: percent(start), width: percent(Math.min(duration, end) - start)}} />}
        <Slider aria-label={t('재생 위치')} aria-valuetext={t('{0}초', fixed(p.time, 3))} className="lab-range"
          min={0} max={duration} step={0.001} value={p.time}
          onValueChange={p.seek}
          onPointerDownCapture={() => p.seek(p.time)}
          onKeyDown={e => {
            if (!['ArrowLeft','ArrowRight'].includes(e.key)) return
            e.preventDefault()
            p.seek(p.time + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.1 : e.altKey ? 0.001 : 0.01))
          }} />
        {result.peak > 0 && <button className="lab-peak" data-ui-hint="" aria-description={t('최대 가속도 시점 · {0} s', fixed(result.peakTime, 3))}
          aria-label={t('최대 가속도 시점')} style={{left: percent(result.peakTime)}} onClick={() => p.seek(result.peakTime)} />}
      </div>
      <button aria-label={t('반복 재생')} data-ui-hint="" aria-pressed={p.loop} onClick={() => p.repeat(!p.loop)}><Repeat /></button>
      <SearchSelect className="lab-rate" aria-label={t('재생 속도')} value={p.rate} onValueChange={v => p.setRate(+v)}>
        {[0.1, 0.25, 0.5, 1, 1.5, 2].map(value => <option key={value} value={value}>{value}×</option>)}
      </SearchSelect>
    </div>
  )
}
