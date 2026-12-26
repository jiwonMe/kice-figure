import { t } from '../../src/i18n/index'
import { initialRoad, roadOutputs, type RoadDraft } from '../../src/integrated/road'
import {
  assetFor,
  definition,
  outputs,
  type ExperimentId,
  type LabAsset,
  type LabState,
} from '../../src/integrated/catalog'
import { fieldLabel, fields, type Parameter } from '../../src/physics/suspension/measurements'
import { roads } from '../../src/physics/suspension/types'
import { valueLabel } from '../integrated/controls'
import type { PropertyPage } from '../panel-memory'
import type { LabHistory } from './useLabDraft'

export type LabView<T> = { state: T; page: PropertyPage; history?: LabHistory<T> }
export type ExperimentView = LabView<LabState>

// One per open file tab. Edits to a linked object are deliberately isolated
// from unfinished experiments and still require an explicit Apply.
export type LabDrafts = {
  road?: LabView<RoadDraft>
  experiments: Map<ExperimentId, ExperimentView>
}

export function experimentChanged({ experiment, settings, baseline, readings, output }: LabState) {
  return (
    !!baseline ||
    !!readings?.length ||
    output !== 'all' ||
    definition(experiment).controls.some((c) => settings[c.key] !== c.initial)
  )
}
function describeExperiment({ experiment, settings, baseline, readings, output }: LabState) {
  const details = definition(experiment)
    .controls.filter((control) => settings[control.key] !== control.initial)
    .map((control) => t(control.label) + ' ' + valueLabel(control, settings[control.key]))
  if (baseline) details.push(t('기준과 비교'))
  if (readings?.length) details.push(t('측정 지점 {0}개', readings.length))
  if (output !== 'all') details.push(t(outputs[output]))
  return details.join(' · ')
}

function describeRoad(m: RoadDraft) {
  const initial = initialRoad()
  const details: string[] = []
  if (m.road !== initial.road) details.push(t(roads[m.road]))
  for (const key of Object.keys(fields) as Parameter[]) {
    if (m[key] !== initial[key])
      details.push([t(fieldLabel(key, m)), m[key], t(fields[key][1])].filter((v) => v !== '').join(' '))
  }
  if (m.view !== initial.view) details.push(t('주파수 응답'))
  if (m.layout && m.layout !== initial.layout) details.push(t(roadOutputs[m.layout]))
  if (!details.length) details.push(m.compare ? t('기준 차량 변경') : t('비교 해제'))
  return details.join(' · ')
}

export function pendingLabs({ experiments, road }: LabDrafts) {
  const summaries = new Map<LabAsset | 'suspensionLab', string>()
  const unfinished = Array.from(experiments.values()).reverse()
  for (const { state } of unfinished) summaries.set(assetFor(state.experiment), describeExperiment(state))
  if (road) summaries.set('suspensionLab', describeRoad(road.state))
  return { summaries, last: unfinished[0]?.state.experiment }
}
