import type { RoadDraft } from '../../src/integrated/road'
import { definition, type ExperimentId, type LabState } from '../../src/integrated/catalog'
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
