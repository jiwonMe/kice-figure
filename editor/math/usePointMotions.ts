import { useEffect, useMemo, useState } from 'react'
import { coordinates } from '../../src/math/coordinates'
import { hasRelations } from '../../src/math/relations/spec'
import { canChooseDrive, pointMotions, type Motion } from '../../src/math/motion/inputs'
import type { MathDiagramMark } from '../../src/math/types'
import type { Source } from '../../src/math/source'
import { functionConstants } from '../../src/math/motion/constants'
import { studyMath, type Output } from './math-runtime'

type Studies = { output: Output; motions: Map<string, Motion>; traced?: string }

export function referencePoints(src: Source, output?: Output) {
  if (!output || !hasRelations(src)) return
  const { points, frame } = output.inspection
  if (!frame) return
  const view = coordinates(frame, output.scene)
  return new Map(Object.entries(points).map(([id, p]) => [id, view.world(p)]))
}
export function diagramMotions(src: Source, output: Output) {
  return pointMotions(src, referencePoints(src, output))
}

export function usePointMotions(
  mark: MathDiagramMark,
  output: Output,
  src: Source,
  focus?: string,
  zoom?: number,
  drive?: string,
  menuOpen = false,
) {
  const raw = useMemo(() => diagramMotions(src, output), [src, output])
  const [measured, record] = useState<Studies>()
  const motions = measured?.output === output ? measured.motions : raw
  useEffect(() => {
    const frame = output.inspection.frame
    const item = focus && raw.get(focus)
    if (!frame || !item) return
    const known = motions.get(item.id)
    const inspectConstants = !!(menuOpen && zoom && !known?.constants && functionConstants(src, item.id).length)
    if (!canChooseDrive(item) && !inspectConstants) return
    // Hover only tests mobility. Trace the selected drive after the
    // pointer settles. A zoom or a different drive changes that trace.
    const key = zoom ? JSON.stringify([focus, drive, zoom]) : undefined
    if (known !== item && (!key || measured?.traced === key) && !inspectConstants) return
    let cancel: (() => void) | undefined
    const timer = setTimeout(() => {
      const trace = zoom ? { zoom, drive, inspectConstants } : undefined
      cancel = studyMath(mark, { frame, id: item.id, trace, alternatives: !!zoom }, (result) => {
        if (!result) return
        // Probing coefficients is independent of which guide is previewed.
        const next = known?.constants && !result.constants ? { ...result, constants: known.constants } : result
        record({ output, motions: new Map(motions).set(item.id, next), traced: key ?? measured?.traced })
      })
    }, 85)
    return () => {
      clearTimeout(timer)
      cancel?.()
    }
  }, [mark.dsl, mark.width, focus, raw, output, motions, measured, zoom, drive, menuOpen, src])
  return motions
}
