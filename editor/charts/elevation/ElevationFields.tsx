import { t } from '../../../src/i18n/index'
import { useState } from 'react'
import { Expand, TableProperties } from 'lucide-react'
import { describeProfile } from '../../../src/charts/elevation/data'
import {
  elevationValue,
  fitElevation,
  replaceProfile,
  profileInk,
  tintProfile,
  type ElevationInk,
} from '../../../src/charts/elevation/profile'
import type { SignalPlotMark } from '../../../src/charts/signal-types'
import { Numeric } from '../../properties/PropertyControls'
import { Toggle } from '../../properties/DialFields'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { ElevationDialog, elevationModes, type ProfileInput } from './ElevationDialog'

export function ElevationFields(props: ScienceProps<SignalPlotMark>) {
  const { mark: m, selectPart } = props
  const { set, change, num, text, toggle } = controls(props)
  const [open, show] = useState(false)
  const i = m.series.findIndex((s) => s.kind === 'curve' && !s.xScale && !s.yScale && s.knots.length >= 2)
  const s = m.series[i]
  if (s?.kind !== 'curve') return null
  const { low, high, maximum, minimum, distance } = describeProfile(s.knots)
  const fs = m.fontSize ?? 26
  const prepare = ({ points, mode, filledStart }: ProfileInput) => {
    const plot = replaceProfile(m, i, points, mode, filledStart)
    const { xAxis: x, yAxis: y } = plot
    const width = x.max * x.unit + 6.7 * fs,
      height = (y.max - (y.min ?? 0)) * y.unit + 5.3 * fs
    return { width, height, group: { marks: [{ ...plot, x: 4.7 * fs, y: y.max * y.unit + 2.2 * fs }] }, plot }
  }
  return (
    <>
      <div className="science-row">
        <button onClick={() => show(true)}>
          <TableProperties />
          {t('단면 자료 편집')}
        </button>
        <button onClick={() => change(fitElevation(m, i))} data-ui-hint="" aria-description={t('그래프 크기를 유지하면서 눈금을 다시 만듭니다')}>
          <Expand />{t('축 맞춤')}
        </button>
      </div>
      {open && (
        <ElevationDialog
          source={s.knots}
          distance={distance}
          initialMode={profileInk(s)}
          start={s.knots[0].dotFill === 'black'}
          prepare={prepare}
          close={() => show(false)}
          apply={({ plot }) => {
            show(false)
            selectPart('origin', plot)
          }}
        />
      )}
      <Pick
        label={t('단면 채우기')}
        value={profileInk(s)}
        options={elevationModes.map(([v, label]) => [v, label])}
        change={(v) => set(['series', i], tintProfile(s, v as ElevationInk, m.yAxis.min ?? 0))}
      />
      <div className="science-row">
        <button onClick={() => selectPart('knots:' + s.id + ':' + high)}>{t('최고 {0} m', elevationValue(maximum))}</button>
        <button onClick={() => selectPart('knots:' + s.id + ':' + low)}>{t('최저 {0} m', elevationValue(minimum))}</button>
      </div>
      {m.transect && (
        <details>
          <summary>{t('지도 연결선')}</summary>
          <Toggle
            label={t('양 끝 연결선')}
            checked={!m.transect.hidden}
            onChange={(v) => set(['transect', 'hidden'], !v)}
          />
          {!m.transect.hidden && (
            <>
              {text(['transect', 'stroke'], t('연결선 색'), 'black')}
              {num(['transect', 'strokeWidth'], t('연결선 굵기'), fs * 0.045, 0.1, 30)}
              {toggle(['transect', 'solid'], t('실선'))}
              {!m.transect.solid && (
                <>
                  {[t('연결선 길이'), t('연결선 간격')].map((name, j) => {
                    const dash = m.transect?.dash
                    const lengths = [dash?.[0] ?? fs * 0.23, dash?.[1] ?? fs * 0.13]
                    return (
                      <Numeric
                        key={name}
                        name={name}
                        value={lengths[j]}
                        bounds={[0.1, 100, 0.1]}
                        change={(v) => {
                          const next = dash?.slice() ?? lengths
                          next[j] = v
                          set(['transect', 'dash'], next, true)
                        }}
                      />
                    )
                  })}
                </>
              )}
              <div className="science-row">
                <button
                  onClick={() => {
                    const r = m.transect!
                    set(['transect'], { ...r, from: r.to, to: r.from })
                  }}
                >
                  {t('연결 방향 바꾸기')}
                </button>
              </div>
            </>
          )}
        </details>
      )}
    </>
  )
}
