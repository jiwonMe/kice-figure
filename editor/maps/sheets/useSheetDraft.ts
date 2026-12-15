import { useState } from 'react'
import { sheetDefaults, type MapSheet, type SheetKind } from '../../../src/maps/sheets/data'
import type { MapObject } from '../../../src/maps/map-places'

type History = { before: MapSheet[]; now: MapSheet; after: MapSheet[] }
export function useSheetDraft(map: MapObject, ids: string[], wide: boolean) {
  const [kind, choose] = useState<SheetKind>('compare')
  const [store, write] = useState(() => {
    const start = (key: SheetKind): History => ({ now: sheetDefaults(map, ids, key, wide), before: [], after: [] })
    return { compare: start('compare'), matrix: start('matrix'), trip: start('trip') }
  })
  const active = store[kind]
  function update(fn: (q: History) => History) {
    write((all) => ({ ...all, [kind]: fn(all[kind]) }))
  }
  return {
    ...active,
    choose,
    change: (sheet: MapSheet) =>
      update((q) => (q.now === sheet ? q : { before: [...q.before.slice(-59), q.now], now: sheet, after: [] })),
    undo: () =>
      update(({ now, before, after }) =>
        before.length
          ? { now: before.at(-1)!, before: before.slice(0, -1), after: [now, ...after] }
          : { now, before, after },
      ),
    redo: () =>
      update(({ now, before, after }) =>
        after.length ? { now: after[0], before: [...before, now], after: after.slice(1) } : { now, before, after },
      ),
  }
}
