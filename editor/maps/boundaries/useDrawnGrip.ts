import { t } from '../../../src/i18n/index'
import { useRef, useState, useEffect } from 'react'
import { drawnInk } from '../../../src/maps/boundaries/drawn'
import { dragBoundary, type BoundaryHandle } from '../../../src/maps/boundaries/edit'
import { setRoute } from '../../../src/maps/routes/edit'
import type { MapBoundaryStyle, MapRoute } from '../../../src/maps/world-types'
import type { Studio } from '../useMapStudio'

type Drag = { start: MapRoute; kind: BoundaryHandle; patch?: MapBoundaryStyle }

/** The stroke sample previews from the drag origin, then records a single undo. */
export function useDrawnGrip(s: Studio) {
  const { road, m, cancelDrag } = s
  const r = s.tool === 'select' && s.mode === 'edit' && road.row?.boundary ? road.row : undefined
  const motion = useRef<Drag | undefined>(undefined)
  const [preview, show] = useState<{ start: MapRoute; patch: MapBoundaryStyle }>()
  function clear() {
    if (!motion.current) return
    motion.current = undefined
    cancelDrag.current = null
    show(undefined)
  }
  useEffect(() => {
    if (motion.current?.start !== r) clear()
  }, [r])
  if (!r) return
  const line = preview?.start === r ? { ...r, ...preview.patch } : r
  const ink = drawnInk(m, line)
  const name = t('경계선 {0}', (road.index + 1))
  return {
    preview: line === r ? undefined : setRoute(m, road.index, line),
    controls: {
      ink,
      caption: name,
      edges: [] as string[],
      start(kind: BoundaryHandle) {
        motion.current = { start: r, kind }
        cancelDrag.current = clear
        s.feature('lineGrip')
      },
      move(delta: number, snap: boolean) {
        const g = motion.current
        if (!g || r !== g.start) return
        g.patch = dragBoundary(g.kind, drawnInk(m, g.start), delta, snap)
        show({ start: r, patch: g.patch })
      },
      finish() {
        const g = motion.current
        clear()
        if (g?.patch && g.start === r) road.patch(g.patch)
      },
      clear,
      nudge(kind: BoundaryHandle, amount: number) {
        road.patch(dragBoundary(kind, ink, amount, false), 'gauge-' + kind)
      },
    },
  }
}
