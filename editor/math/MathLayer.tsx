import type { Boundary } from '../../src/graphics/snap/pick'
import { useMemo, useState } from 'react'
import type { MathDiagramMark as Sheet, Vec } from '../../src/math/types'
import { markPath } from '../model'
import type { CommitChanges } from '../canvas/useDropPreview'
import { peekMath, loadMath } from './math-runtime'
import { useMathActions } from './MathProvider'
import { usePointView } from './PointView'
import { MathPaper } from './MathPaper'

export function MathLayer({
  svg,
  mark,
  origin,
  external,
  z,
  id,
  update,
  warn,
}: {
  svg: SVGSVGElement
  mark: Sheet
  origin: Vec
  external: () => Boundary[]
  z: number
  id: string
  update: CommitChanges
  warn: (s: string) => void
}) {
  const ink = useMemo(
    () => svg.querySelector<SVGGElement>(`[data-layer="${id}"]`),
    [svg, id],
  )
  const output = peekMath(mark)
  const [renaming, rename] = useState<string>()
  const math = useMathActions()
  const view = usePointView()
  const { selected, select } = math
  if (!output) return null
  return (
    <div className="mc-board-overlay" data-slot="math-layer" style={{ left: origin.x * z, top: origin.y * z }}>
      <MathPaper
        choices={math.choices}
        pointView={view}
        direct
        ink={ink}
        external={external}
        mark={mark}
        output={output}
        z={z}
        tool="select"
        hits={[]}
        step={0}
        selected={selected}
        select={select}
        pick={() => {}}
        rename={rename}
        renaming={renaming}
        context={(m) => math.edit(mark, markPath(id), m.hit.id ?? m.ids[0])}
        commit={async ({ dsl }) => {
          const ready = await loadMath({ ...mark, dsl })
          return update([[[...markPath(id), 'dsl'], ready.dsl]])
        }}
        warn={(e) => warn(e instanceof Error ? e.message : String(e))}
      />
    </div>
  )
}
