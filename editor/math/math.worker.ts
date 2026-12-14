import type { TraceRequest } from '../../src/math/motion/locus'
import { studyPoint } from '../../src/math/motion/study'
import { solveMotion, type MotionRequest } from '../../src/math/motion/solve'
import { arrangeLabels } from '../../src/math/arrange'
import { inspectMath } from '../../src/math/inspect'
import { renderMath, renderMathSync, ConstructionError } from '../../src/math/render'
import type { MathDiagramMark, Diagnostic, MathInspection } from '../../src/math/types'
import type { MathResult } from '../../src/math/render'

export type Output = MathResult & {
  dsl: string
  inspection: MathInspection
  motion?: { detail: string; distance: number; error: number }
}
export type Request = {
  id: number
  mark: MathDiagramMark
  local?: boolean
  arrange?: boolean
  motion?: MotionRequest
  study?: { id: string; frame: MotionRequest['frame']; trace?: TraceRequest }
}
export type Reply =
  | { id: number; studied: ReturnType<typeof studyPoint> }
  | { id: number; value: Output }
  | { id: number; error: string; issues?: Diagnostic[]; proposed?: string }

self.onmessage = async ({ data: { id, mark, local, arrange, motion, study } }: MessageEvent<Request>) => {
  let reply: Reply
  try {
    if (study) {
      self.postMessage({ id, studied: studyPoint(mark, study.id, study.frame, study.trace) } satisfies Reply)
      return
    }
    const moved = motion && solveMotion(mark, motion)
    if (moved) mark = { ...mark, dsl: moved.dsl }
    const draft = local ? renderMathSync(mark, true) : await renderMath(mark)
    const { result, dsl } = arrange ? arrangeLabels(mark, draft) : { result: draft, dsl: mark.dsl }
    reply = {
      id,
      value: {
        ...result,
        dsl,
        ...(moved && { motion: { detail: moved.detail, distance: moved.distance, error: moved.error } }),
        inspection: inspectMath({ ...mark, dsl }, result),
      },
    }
  } catch (e) {
    reply = {
      id,
      error: e instanceof Error ? e.message.slice(0, 1200) : '작도 오류가 발생했습니다.',
      issues: e instanceof ConstructionError ? e.errors : undefined,
      proposed: motion && e instanceof ConstructionError ? mark.dsl : undefined,
    }
  }
  self.postMessage(reply)
}
