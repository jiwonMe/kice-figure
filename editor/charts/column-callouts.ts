import { t } from '../../src/i18n/index'
import { captionElbow, labelBox, labelLines, type OffsetLabel } from '../../src/graphics/diagram-label'
import type { DiagramPoint } from '../../src/graphics/diagram-types'
import type { Handle } from '../canvas/gizmo'
import { round, type Path } from '../model'

type Placement = { anchor: DiagramPoint; size: number; offset: DiagramPoint }

export function calloutEnds(
  label: OffsetLabel,
  { anchor, size, offset }: Placement,
  path: Path,
  focus: string,
  name: string,
): Handle[] {
  if (!label.leader || !label.leaderPath) return []
  const box = labelBox(label, anchor, size, offset.x, offset.y)
  const [a, b, end] = captionElbow(label, anchor, box)
  if (!a || !b) return []
  const vertical = a.x === b.x
  const sign = Math.sign(vertical ? b.y - a.y : b.x - a.x)
  const length = label.leaderGap ?? 0
  const max = Math.max(0, length + Math.abs(vertical ? b.y - a.y : b.x - a.x) - 1)
  const common = { focus, showFor: [focus] }
  const result: Handle[] = [
    {
      ...a,
      ...common,
      label: t('{0} 지시선 시작', name),
      cursor: vertical ? 'ns-resize' : 'ew-resize',
      visual: { kind: 'calloutEnd', vertical, length },
      drag: (x, y, shift) => [
        [
          [...path, 'leaderGap'],
          shift ? 0 : Math.min(max, Math.max(0, round(length + sign * (vertical ? y : x)))),
        ],
      ],
    },
  ]
  if (label.leaderPath !== 'yFirst' || label.box || label.circle || label.knockout || !label.text.includes('\n'))
    return result
  const { lines, offsets } = labelLines(label, size)
  const rows = offsets.slice(0, 256).flatMap((dy, i) => (lines[i].trim() ? [{ y: box.y + dy, row: i + 1 }] : []))
  if (rows.length < 2) return result
  const closest = (y: number) => rows.reduce((p, q) => (Math.abs(p.y - y) <= Math.abs(q.y - y) ? p : q))
  const tip = end ?? b
  const row = closest(tip.y).row
  result.push({
    ...tip,
    ...common,
    label: t('{0} 지시선 연결 줄', name),
    cursor: 'ns-resize',
    visual: { kind: 'calloutEnd', vertical: true, length: 0, row },
    drag: (_, dy, shift) => {
      const { leaderLine, ...base } = label
      return [[path, shift ? base : { ...base, leaderLine: closest(tip.y + dy).row }]]
    },
  })
  return result
}
