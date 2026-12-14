import { arrangeLabels } from '../../src/math/arrange'
import { inspectMath } from '../../src/math/inspect'
import { renderMath, renderMathSync, ConstructionError } from '../../src/math/render'
import type { MathDiagramMark, Diagnostic, MathInspection } from '../../src/math/types'
import type { MathResult } from '../../src/math/render'

export type Output = MathResult & { dsl: string; inspection: MathInspection }
export type Request = { id: number; mark: MathDiagramMark; local?: boolean; arrange?: boolean }
export type Reply = { id: number; value: Output } | { id: number; error: string; issues?: Diagnostic[] }

self.onmessage = async ({ data: { id, mark, local, arrange } }: MessageEvent<Request>) => {
  let reply: Reply
  try {
    const draft = local ? renderMathSync(mark, true) : await renderMath(mark)
    const { result, dsl } = arrange ? arrangeLabels(mark, draft) : { result: draft, dsl: mark.dsl }
    reply = { id, value: { ...result, dsl, inspection: inspectMath({ ...mark, dsl }, result) } }
  } catch (e) {
    reply = {
      id,
      error: e instanceof Error ? e.message.slice(0, 1200) : '작도 오류가 발생했습니다.',
      issues: e instanceof ConstructionError ? e.errors : undefined,
    }
  }
  self.postMessage(reply)
}
