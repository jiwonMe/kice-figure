import { expandFrame } from '../../src/math/edit'
import type { Frame, MathDiagramMark as Sheet } from '../../src/math/types'
import { DiagramError, loadMath, type Output } from './math-runtime'

export const marginHint = '여백 늘리기 · 인쇄 크기를 유지하고 작도 범위를 20% 넓힙니다'
export type FrameOption = { result: Output; ids: string[]; percent: number }

export function possiblyClipped(error: unknown): error is DiagramError {
  return (
    error instanceof DiagramError &&
    !!error.issues?.length &&
    error.issues.every((i) => i.code === 'SNG-E06' || i.code === 'SNG-E03')
  )
}

/** An open fill may have a broken boundary or an invalid seed. Only offer
 * extra margin if the very same edit succeeds with just @frame changed.
 * This runs once on release. No retries during pointer moves. */
export async function frameOption(
  mark: Sheet,
  frame: Frame,
  ids: string[],
  current: () => boolean,
): Promise<FrameOption | undefined> {
  for (const percent of [20, 50, 100]) {
    if (!current()) return
    try {
      const dsl = expandFrame(mark.dsl, frame, 1 + percent / 100)
      const result = await loadMath({ ...mark, dsl })
      if (current()) return { result, ids, percent }
    } catch (error) {
      if (!possiblyClipped(error)) return
    }
  }
}
