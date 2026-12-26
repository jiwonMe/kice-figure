import { t } from '../../../src/i18n/index'
import { useEffect, useMemo, useState, type PointerEvent } from 'react'
import { Scan, ZoomIn } from 'lucide-react'
import { curves, curvePath, domain, fractionX, fractionY, type Curve, type Domain } from '../../../src/physics/suspension/plots'
import { excitation, fixed, sample, transfer, type Experiment } from '../../../src/physics/suspension/model'
import { duration, maxHz, type ResponseView, type SuspensionLabMark as Lab } from '../../../src/physics/suspension/types'
import type { Playback } from './usePlayback'

function Trace({curve: c, range, last, position, current, reference, axis, seek, hover}: {
  curve: Curve; range: Domain; last: boolean; position: number; current: number; reference?: number
  axis: string; seek: (value: number) => void; hover: (value?: number) => void
}) {
  const data = useMemo(() => ({
    plot: curvePath(c, range, 960, 100),
    reference: curvePath(c, range, 960, 100, true),
  }), [c, range])
  const left = (value: number) => fractionX(range, value) * 100 + '%'
  const top = (value: number) => fractionY(c, value) * 100 + '%'
  function read(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const portion = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width))
    return +(range.start + (range.end - range.start) * portion).toFixed(3)
  }
  const visible = position >= range.start && position <= range.end
  return (
    <div className="lab-trace">
      <div className="lab-trace-label">
        <span>{t(c.label)} {c.unit && <small>({c.unit})</small>}</span>
        <strong>{fixed(current, 3)}</strong>
        {reference !== undefined && <span className="lab-trace-reference">{t('기준 {0}', fixed(reference, 3))}</span>}
        {!last && <span className="lab-read-position">{fixed(position, 3)} {axis}</span>}
      </div>
      <div className="lab-plot" role="slider" tabIndex={0} aria-label={t('{0} 탐색', t(c.label))}
        aria-valuemin={range.start} aria-valuemax={range.end}
        aria-valuenow={+fixed(Math.max(range.start, Math.min(position, range.end)), 3)}
        aria-valuetext={fixed(position, 3) + ' ' + axis + ', ' + fixed(current, 3) + ' ' + c.unit}
        onPointerDown={e => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          hover()
          seek(read(e))
        }}
        onPointerMove={e => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(read(e))
          else if (e.pointerType === 'mouse') hover(read(e))
        }}
        onPointerUp={() => hover()} onPointerCancel={() => hover()} onPointerLeave={() => hover()}
        onKeyDown={e => {
          if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return
          e.preventDefault()
          e.stopPropagation()
          hover()
          const value = e.key === 'Home' ? range.start : e.key === 'End' ? range.end :
            position + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.1 : e.altKey ? 0.001 : 0.01)
          seek(+Math.min(range.end, Math.max(range.start, value)).toFixed(3))
        }}>
        {[c.hi, (c.lo + c.hi) / 2, c.lo].map(v =>
          <div key={v} className="lab-hline" style={{top: top(v)}} data-zero={v === 0 || undefined}>
            <span>{+v.toPrecision(3)}{v === c.hi && c.clipped && '↑'}</span>
          </div>,
        )}
        {range.ticks.map((v, i) =>
          <div key={v} className="lab-vline" style={{left: left(v)}}>
            {last && <span>{v}{i === range.ticks.length - 1 ? ' ' + axis : ''}</span>}
          </div>,
        )}
        <svg viewBox="0 0 960 100" preserveAspectRatio="none" aria-hidden="true">
          {data.reference && <path className="lab-ref-path" d={data.reference} strokeDasharray="5 5" />}
          <path className="lab-response-path" d={data.plot} />
        </svg>
        {visible && (
          <div className="lab-crosshair" style={{left: left(position)}}>
            {reference !== undefined && reference <= c.hi && <i className="lab-ref-dot" style={{top: top(reference)}} />}
            {current <= c.hi && <i style={{top: top(current)}} />}
          </div>
        )}
      </div>
    </div>
  )
}

export function ResponseCharts({m, result, player, switchView}: {
  m: Lab; result: Experiment; player: Playback; switchView: (v: ResponseView) => void
}) {
  const [over, hover] = useState<number>()
  const [selected, select] = useState<number>()
  const [zoom, magnify] = useState(false)
  const time = m.view === 'time', axis = time ? 's' : 'Hz'
  const canZoom = time && excitation(m).start < duration
  const detail = zoom && canZoom
  const range = useMemo(() => domain(m, detail), [m, detail])
  useEffect(() => {
    if (detail && (player.time < range.start || player.time > range.end)) magnify(false)
  }, [player.time, detail, range])
  const series = useMemo(() => curves(m, result), [m, result])
  const peakHz = Math.min(maxHz, result.current.naturalHz)
  const position = time && player.playing ? player.time : over ?? (time ? player.time : selected ?? peakHz)
  function values(base: boolean, i: number) {
    const s = base ? result.reference : result.current
    if (!s) return
    if (time) return sample(i ? s.stroke : s.acceleration, position)
    const a = transfer(base ? m.reference : m, position)
    return i ? a.relative : a.body
  }
  return (
    <section className="lab-charts" aria-label={t('응답 그래프')}>
      <div className="lab-chart-bar">
        <div className="lab-tabs" role="group" aria-label={t('응답 종류')}>
          {(['time', 'frequency'] as const).map(key =>
            <button key={key} aria-pressed={m.view === key} onClick={() => { hover(undefined); switchView(key) }}>
              {key === 'time' ? t('시간 응답') : t('주파수 응답')}
            </button>,
          )}
        </div>
        <div className="lab-legend"><span>{t('현재 설정')}</span>{m.compare && <span>{t('기준 설정')}</span>}</div>
        {canZoom && <button aria-pressed={detail} className="lab-quiet" data-ui-hint=""
          aria-label={detail ? t('전체 8초 보기') : t('요철 통과 구간 확대')}
          onClick={() => {
            if (!detail) player.seek(result.current.peakTime)
            magnify(!detail)
          }}>
          {detail ? <Scan /> : <ZoomIn />}<span>{detail ? t('전체') : t('구간 확대')}</span>
        </button>}
        {!time && <button className="lab-quiet" onClick={() => select(undefined)} data-ui-hint="" aria-label={t('고유 진동수로 이동')}>
          <Scan /><span>{t('고유 진동수')}</span>
        </button>}
      </div>
      {series.map((c, i) =>
        <Trace key={c.label} curve={c} range={range} last={i === 1} axis={axis}
          position={position} current={values(false, i)!} reference={values(true, i)}
          seek={time ? player.seek : select} hover={hover} />,
      )}
    </section>
  )
}
