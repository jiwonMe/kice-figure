import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { divisionKey } from '../../src/maps/division-index'
import type { FigureMark } from '../../src/types'
import { loadDivisions, divisionData } from './division-store'
import { loadRivers, riversReady } from './river-store'
import type { MapMark } from './map-preview'

export const atlasReady = (m: MapMark) =>
  m.type === 'koreaMap'
    ? (!m.rivers && !m.districtView?.rivers) || riversReady()
    : !!coordinateGrid(m) || !m.divisions || !!divisionData(divisionKey(m.divisions))

// Map layers can be inside paper frames or copied groups. A document can use
// more than one atlas. Requests in the same zone share an in-flight promise.
export function prepareAtlas(marks: FigureMark[]) {
  const tasks: Promise<void>[] = []
  function collect(marks: FigureMark[]) {
    for (const m of marks) {
      if (m.type === 'group') collect(m.marks ?? [])
      if (m.type === 'koreaMap' && (m.rivers || m.districtView?.rivers)) tasks.push(loadRivers())
      if (m.type === 'worldMap' && !coordinateGrid(m) && m.divisions)
        tasks.push(loadDivisions(divisionKey(m.divisions)))
    }
  }
  collect(marks)
  return Promise.all(tasks)
}
