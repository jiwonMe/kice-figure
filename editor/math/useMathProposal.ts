import { useEffect, useState } from 'react'
import type { Edit } from '../../src/math/edit'
import type { MathDiagramMark } from '../../src/math/types'
import { loadMath, type Output } from './math-runtime'
import { possiblyClipped } from './frame-recovery'

type Trial = { edit: Edit; draft?: Edit; problem?: string; clipped?: boolean }

/** Preview the whole printable diagram and ignore stale results. An
 * out-of-frame proposal is routed to the existing margin confirmation. */
export function useMathProposal(
  mark: MathDiagramMark,
  edit: Edit | undefined,
  preview: (value?: Output) => void,
  message: string,
  arrange = false,
) {
  const [trial, record] = useState<Trial>()
  const same = edit?.dsl === mark.dsl
  const trialNow = trial?.edit === edit ? trial : undefined
  const pending = !!edit && !same && !trialNow
  const next = same || trialNow?.clipped ? edit : trialNow?.draft
  useEffect(() => {
    if (!edit || same) return
    let disposed = false
    const timer = setTimeout(() => {
      // Keep existing exam labels exactly in place. Only the new point's
      // annotation is eligible for automatic collision adjustment.
      loadMath({ ...mark, dsl: edit.dsl }, false, arrange ? edit.ids : false)
        .then((result) => {
          if (disposed) return
          record({ edit, draft: { dsl: result.dsl, ids: edit.ids } })
          preview(result)
        })
        .catch((err) => {
          if (disposed) return
          const clipped = possiblyClipped(err)
          record({
            edit,
            clipped,
            problem: clipped ? '도판 여백을 늘려 작도를 확인할 수 있습니다.' : message,
          })
        })
    }, 100)
    return () => {
      disposed = true
      clearTimeout(timer)
      preview()
    }
  }, [edit, mark.width, arrange, message, preview, same])

  return { same, next, pending, error: trialNow?.problem, clipped: trialNow?.clipped }
}
