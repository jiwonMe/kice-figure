import { inspectMath } from '../../src/math/inspect'
import { renderMath, renderMathSync, ConstructionError } from '../../src/math/render'
import type { MathDiagramMark, Diagnostic, MathInspection } from '../../src/math/types'
import type { MathResult } from '../../src/math/render'

export type Output = MathResult & { inspection: MathInspection }
export type Request = { id: number; mark: MathDiagramMark; local?: boolean }
export type Reply = { id: number; value: Output } | { id: number; error: string; issues?: Diagnostic[] }

self.onmessage = async ({ data: { id, mark, local } }: MessageEvent<Request>) => {
  let reply: Reply
  try {
    const result = local ? renderMathSync(mark, true) : await renderMath(mark)
    reply = { id, value: { ...result, inspection: inspectMath(mark, result) } }
  } catch (e) {
    reply = {
      id,
      error: e instanceof Error ? e.message.slice(0, 1200) : '작도 오류가 발생했습니다.',
      issues: e instanceof ConstructionError ? e.errors : undefined,
    }
  }
  self.postMessage(reply)
}
