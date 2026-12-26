import { t } from '../../src/i18n/index'
import { coordinates, length } from '../../src/math/coordinates'
import { expandFrame } from '../../src/math/edit'
import type { Frame, MathDiagramMark as Sheet } from '../../src/math/types'
import { DiagramError, loadMath, type Output } from './math-runtime'

export const marginHint = t('여백 늘리기 · 인쇄 크기를 유지하고 작도 범위를 20% 넓힙니다')
export type EditOption = { result: Output; ids: string[] } & (
  | { kind: 'frame'; percent: number }
  | { kind: 'nearby'; cause: string; label: string }
)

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
): Promise<EditOption | undefined> {
  for (const percent of [20, 50, 100]) {
    if (!current()) return
    try {
      const dsl = expandFrame(mark.dsl, frame, 1 + percent / 100)
      const result = await loadMath({ ...mark, dsl })
      if (current()) return { kind: 'frame', result, ids, percent }
    } catch (error) {
      if (!possiblyClipped(error)) return
    }
  }
}

/** Preserve the original until the author chooses the nearby position. */
export async function nearbyOption(
  mark: Sheet,
  output: Output,
  proposed: string,
  ids: string[],
  anchor: string,
  zoom: number,
  error: DiagramError,
  current: () => boolean,
): Promise<EditOption | undefined> {
  try {
    const result = await loadMath(mark, false, false, { ids, proposed })
    const frame = result.inspection.frame
    const p = result.inspection.points[anchor]
    const before = output.inspection.points[anchor]
    if (!current() || !frame || !p || !before || length(p, before) * zoom < 0.5) return
    const at = coordinates(frame, result.scene).world(p)
    const issue = error.issues?.[0]
    const cause =
      issue?.code === 'SNG-E03'
        ? t('음영 경계가 열려요')
        : issue?.code === 'SNG-E06'
          ? t('인쇄 영역을 벗어났어요')
          : issue?.code === 'SNG-E02' && issue.objectId
            ? t('{0}의 작도 조건을 벗어났어요', issue.objectId)
            : t('이 위치에서는 작도할 수 없어요')
    const label = anchor + ' (' + Number(at.x.toFixed(3)) + ', ' + Number(at.y.toFixed(3)) + ')'
    return { kind: 'nearby', result, ids, cause, label }
  } catch {
    // Retain the original construction error if no alternative is printable.
  }
}
