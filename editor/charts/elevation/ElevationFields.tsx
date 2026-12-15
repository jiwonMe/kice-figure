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
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { ElevationDialog, elevationModes, type ProfileInput } from './ElevationDialog'

export function ElevationFields(props: ScienceProps<SignalPlotMark>) {
  const { mark: m, selectPart } = props
  const { set, change } = controls(props)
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
          단면 자료 편집
        </button>
        <button onClick={() => change(fitElevation(m, i))} title="그래프 크기를 유지하면서 눈금을 다시 만듭니다">
          <Expand />축 맞춤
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
        label="단면 채우기"
        value={profileInk(s)}
        options={elevationModes.map(([v, label]) => [v, label])}
        change={(v) => set(['series', i], tintProfile(s, v as ElevationInk, m.yAxis.min ?? 0))}
      />
      <div className="science-row">
        <button onClick={() => selectPart('knots:' + s.id + ':' + high)}>최고 {elevationValue(maximum)} m</button>
        <button onClick={() => selectPart('knots:' + s.id + ':' + low)}>최저 {elevationValue(minimum)} m</button>
      </div>
    </>
  )
}
