import { t } from '../../src/i18n/index'
import { usePreviewQueue } from './usePreviewQueue'
import { useState } from 'react'
import type { Edit } from '../../src/math/edit'
import type { MathDiagramMark } from '../../src/math/types'
import { loadMath, previewMath, type Output } from './math-runtime'
import { possiblyClipped } from './frame-recovery'

type Trial = { edit: Edit; draft?: Edit; problem?: string; clipped?: boolean }

/** Preview the whole printable diagram and ignore stale results. An
 * out-of-frame proposal is routed to the existing margin confirmation. */
export function useMathProposal(
  mark: MathDiagramMark,
  edit: Edit | undefined,
  preview: (value?: Output) => void,
  message: string | ((error: unknown) => string),
  arrange: boolean | 'local' = false,
  allowMargin = false,
) {
  const [trial, record] = useState<Trial>()
  const same = edit?.dsl === mark.dsl
  const trialNow = trial?.edit === edit ? trial : undefined
  const pending = !!edit && !same && !trialNow
  const next = same || trialNow?.clipped ? edit : trialNow?.draft
  usePreviewQueue(
    same ? undefined : edit,
    preview,
    (edit) => ({
      // Reposition only the requested labels. A branch preview uses cached
      // glyphs without fetching new formulas or replacing the print cache.
      start: () =>
        arrange
          ? loadMath({ ...mark, dsl: edit.dsl }, false, edit.ids, undefined, arrange === 'local')
          : previewMath(mark, edit.dsl),
      finish: (result) => {
        record({ edit, draft: { dsl: result.dsl, ids: edit.ids } })
        preview(result)
      },
      fail: (err) => {
        const clipped = (arrange || allowMargin) && possiblyClipped(err)
        record({
          edit,
          clipped,
          problem: clipped
            ? t('도판 여백을 늘려 작도를 확인할 수 있습니다.')
            : typeof message === 'function'
              ? message(err)
              : message,
        })
      },
    }),
    arrange === true ? 100 : 0,
  )

  return { same, next, pending, error: trialNow?.problem, clipped: trialNow?.clipped }
}
