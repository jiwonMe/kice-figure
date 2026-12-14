import { useEffect, useMemo, useState } from 'react'
import { canChooseDrive, pointMotions, type Motion } from '../../src/math/motion/inputs'
import type { MathDiagramMark } from '../../src/math/types'
import type { Source } from '../../src/math/source'
import { studyMath, type Output } from './math-runtime'

export function usePointMotions(mark: MathDiagramMark, output: Output, src: Source, focus?: string) {
  const raw = useMemo(() => pointMotions(src), [src])
  const [measured, record] = useState<{ output: Output; motions: Map<string, Motion> }>()
  const motions = measured?.output === output ? measured.motions : raw
  useEffect(() => {
    const frame = output.inspection.frame
    const item = focus && raw.get(focus)
    if (!frame || !item || !canChooseDrive(item) || motions.get(item.id) !== item) return
    let cancel: (() => void) | undefined
    const timer = setTimeout(() => {
      cancel = studyMath(mark, { frame, id: item.id }, (result) => {
        if (result) record({ output, motions: new Map(motions).set(item.id, result) })
      })
    }, 85)
    return () => {
      clearTimeout(timer)
      cancel?.()
    }
  }, [mark.dsl, mark.width, focus, raw, output, motions])
  return motions
}
