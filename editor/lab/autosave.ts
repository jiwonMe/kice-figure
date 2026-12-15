import { useLayoutEffect } from 'react'
import { readFields } from '../../src/authoring/fields'
import type { Call } from '../../src/authoring/model'
import { decodeLab, experimentFields } from '../../src/authoring/science/experiments'
import { decodeRoad, roadTool } from '../../src/authoring/science/road'
import { assetFor, experimentFor, experimentIds } from '../../src/integrated/catalog'
import { laboratoryInputs, roadInputs } from '../../src/integrated/linked'
import { propertyPage } from '../panel-memory'
import { experimentChanged, type LabDrafts } from './drafts'

type Capture = (inserted: boolean) => Partial<LabDrafts>
export type LabStore = LabDrafts & { changed: () => void; capture?: Capture }
export type SavedLabs = Pick<Call, 'tool' | 'args'>[]

// The workspace asks for the current frame on pagehide. A playback tick
// updates the reader but doesn't request another write to browser storage.
export function useLabAutosave(store: LabStore | undefined, inputs: object, capture: Capture) {
  useLayoutEffect(() => {
    if (!store) return
    store.capture = capture
    return () => {
      if (store.capture === capture) store.capture = undefined
    }
  }, [store, capture])
  useLayoutEffect(() => {
    store?.changed()
  }, [store, inputs])
}

export function saveLabs(store: LabStore): SavedLabs | undefined {
  const { experiments, road } = { ...store, ...store.capture?.(false) }
  if (!experiments.size && !road) return
  const result: SavedLabs = []
  for (const { state } of experiments.values()) {
    result.push({ tool: assetFor(state.experiment), args: laboratoryInputs(state) })
  }
  if (road) result.push({ tool: roadTool.id, args: roadInputs(road.state) })
  return result
}

// Store only the bounded inputs used by the figure tools. Never hydrate
// controls, history, diagram markup or arbitrary settings from the workspace.
export function restoreLabs(saved?: SavedLabs): LabDrafts {
  const drafts: LabDrafts = { experiments: new Map() }
  if (!Array.isArray(saved)) return drafts
  for (const row of saved.slice(0, experimentIds.length + 1)) {
    try {
      if (row.tool === roadTool.id) {
        const state = decodeRoad(row.args)
        // New assemblies use layout. The standalone output flag is derived.
        delete state.output
        drafts.road = { state, page: propertyPage() }
        continue
      }
      const id = experimentFor(row.tool)
      if (!id) continue
      const state = decodeLab(id, readFields(experimentFields(id), row.args))
      if (experimentChanged(state)) drafts.experiments.set(id, { state, page: propertyPage() })
    } catch {
      // A malformed or retired experiment must not cost the user other work.
    }
  }
  return drafts
}
