import { t } from '../../src/i18n/index'
import type { VerticalTextMark } from '../../src/types'
import { verticalRows } from '../../src/print/vertical-text'
import type { Handle, Box } from '../canvas/gizmo'
import type { Path } from '../model'
import { round } from '../model'
import type { TypeGrip } from '../canvas/gizmo-shapes'

export function verticalHandles(m: VerticalTextMark, p: Path, box: Box, ox: number, oy: number) {
  const { size, rows, spaces, leading, wordGap, suffix, gap } = verticalRows(m)
  const list: Handle[] = []
  const x = typeof m.x === 'number' ? ox + m.x : box.x + box.w / 2
  const top = typeof m.y === 'number' ? oy + m.y - size * 0.35 : box.y + size / 2
  function add(
    mode: TypeGrip['mode'],
    label: string,
    at: number,
    value: number,
    field: Path,
    normal: number,
    count = 1,
    span?: number,
  ) {
    const left = mode === 'word' || mode === 'unit',
      horizontal = mode === 'size'
    const stem = (left ? -1 : 1) * (horizontal ? size / 2 : mode === 'unit' ? box.w / 2 : size * 0.58)
    list.push({
      x: x + stem,
      y: top + at,
      label,
      cursor: horizontal ? 'ew-resize' : 'ns-resize',
      visual: { kind: 'typeSpacing', mode, value, stem, span },
      drag: (dx, dy, reset) => [
        [
          [...p, ...field],
          round(
            reset ? normal : Math.max(mode === 'unit' || left ? 0 : 1, value + (horizontal ? dx * 2 : dy / count)),
          ),
        ],
      ],
    })
  }
  add('size', t('세로 글자 크기'), 0, size, ['fontSize'], size)
  if (rows.length >= 2)
    add('leading', t('세로 글자 간격'), rows.at(-1)!.offset, leading, ['lineHeight'], size, rows.length - 1, leading)
  if (spaces.length)
    add('word', t('단어 사이 여백'), rows[spaces[0]].offset, wordGap, ['wordGap'], size / 3, 1, leading + wordGap)
  if (suffix) add('unit', t('아래 단위 간격'), suffix.offset, gap, ['suffix', 'gap'], leading, 1, gap)
  return list
}
