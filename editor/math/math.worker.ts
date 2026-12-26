import { setLocale, t, type Locale } from '../../src/i18n/index'
import { chooseIntersection, type IntersectionAttempt } from '../../src/math/branches/probe'
import { verifiedLinks } from '../../src/math/snapping/verify-links'
import type { LinkQuery, Attachment } from '../../src/math/snapping/link'
import { verifyBranches } from '../../src/math/branches/verify'
import { nearbyPointEdit, type PointAttempt } from '../../src/math/motion/nearby'
import { studyPoint, type StudyRequest } from '../../src/math/motion/study'
import { solveMotion, type MotionRequest } from '../../src/math/motion/solve'
import { arrangeLabels } from '../../src/math/arrange'
import { inspectMath } from '../../src/math/inspect'
import { renderMath, renderMathSync, ConstructionError } from '../../src/math/render'
import type { MathDiagramMark, Diagnostic, MathInspection } from '../../src/math/types'
import type { MathResult } from '../../src/math/render'

export type Output = MathResult & {
  dsl: string
  inspection: MathInspection
  motion?: { detail: string; distance: number; error: number; choose?: true }
}
export type Request = {
  id: number
  mark: MathDiagramMark
  local?: boolean
  transient?: boolean
  arrange?: boolean | string[]
  motion?: MotionRequest
  nearby?: PointAttempt
  meeting?: IntersectionAttempt
  links?: LinkQuery
  study?: { id: string; frame: MotionRequest['frame']; trace?: StudyRequest; alternatives?: boolean | 'verified' }
}
export type Reply =
  | { id: number; links: Attachment[] }
  | { id: number; studied: ReturnType<typeof studyPoint> }
  | { id: number; value: Output }
  | { id: number; error: string; issues?: Diagnostic[]; proposed?: string }

// A worker has its own module state, so the page sends it the language first.
let translated: Promise<void> | undefined

self.onmessage = async ({ data }: MessageEvent<Request | { locale: Locale }>) => {
  if ('locale' in data) {
    translated = import('../i18n/dictionary').then(({ dictionary }) => setLocale(data.locale, dictionary))
    return
  }
  if (translated) await translated
  const { id, mark: source, local, arrange, motion, study, nearby, meeting, links, transient } = data
  let mark = source
  let reply: Reply
  try {
    if (links) {
      self.postMessage({ id, links: verifiedLinks(mark.dsl, links) } satisfies Reply)
      return
    }
    if (study) {
      const studied = studyPoint(mark, study.id, study.frame, study.trace, !!study.alternatives)
      if (studied?.branches && study.alternatives === 'verified') {
        studied.branches = verifyBranches(mark, study.id, studied.branches)
      }
      self.postMessage({ id, studied } satisfies Reply)
      return
    }
    if (meeting) mark = { ...mark, dsl: chooseIntersection(mark.dsl, meeting) }
    if (nearby) {
      const dsl = nearbyPointEdit(mark.dsl, nearby)
      if (!dsl) throw Error(t('작도 가능한 위치를 찾지 못했습니다.'))
      mark = { ...mark, dsl }
    }
    const moved = motion && solveMotion(mark, motion)
    if (moved) mark = { ...mark, dsl: moved.dsl }
    const draft = local || transient || moved?.choose ? renderMathSync(mark, !!local) : await renderMath(mark)
    if (draft.solvedDsl) mark = { ...mark, dsl: draft.solvedDsl }
    const { result, dsl } = arrange
      ? arrangeLabels(mark, draft, Array.isArray(arrange) ? arrange : undefined)
      : { result: draft, dsl: mark.dsl }
    reply = {
      id,
      value: {
        ...result,
        dsl,
        ...(moved && {
          motion: { detail: moved.detail, distance: moved.distance, error: moved.error, choose: moved.choose },
        }),
        inspection: inspectMath({ ...mark, dsl }, result),
      },
    }
  } catch (e) {
    reply = {
      id,
      error: e instanceof Error ? e.message.slice(0, 1200) : t('작도 오류가 발생했습니다.'),
      issues: e instanceof ConstructionError ? e.errors : undefined,
      proposed: motion && !nearby ? mark.dsl : undefined,
    }
  }
  self.postMessage(reply)
}
