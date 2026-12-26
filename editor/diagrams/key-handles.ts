import { t } from '../../src/i18n/index'
import type { SymbolLegendMark } from '../../src/diagrams/key-types'
import { keyLayout, legendSymbols } from '../../src/diagrams/key-geometry'
import { moveKeyEntry } from '../../src/diagrams/key-edit'
import { round, type Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'

export function keyHandles(m: SymbolLegendMark, base: Path) {
  const { rows, box, fs, indent, spacing, separatorAt, separator } = keyLayout(m)
  const move: Drag = (x, y) => [
    [[...base, 'x'], round(m.x + x)],
    [[...base, 'y'], round(m.y + y)],
  ]
  const out: Handle[] = [],
    details: Handle[] = []
  const horizontal = m.horizontal
  for (const [i, r] of rows.entries()) {
    const { entry: e, x, y, symbol, midY, w, h } = r
    const focus = 'entries:' + e.id,
      name = e.id + ' ',
      showFor = [focus]
    const left = x - symbol * 0.5,
      span = w + symbol * 0.5
    out.push({
      x: left + span / 2,
      y: midY,
      focus,
      label: t('{0}범례 이동', name),
      cursor: 'move',
      visual: { kind: 'annotation', width: span, height: h },
      drag: move,
    })
    const coord = horizontal ? x : midY
    const reorder: Drag = (dx, dy) => {
      const target = coord + (horizontal ? dx : dy)
      const delta = (item: typeof r) => Math.abs((horizontal ? item.x : item.midY) - target)
      const to = rows.reduce((best, q, j) => (delta(q) < delta(rows[best]) ? j : best), i)
      return [[[...base, 'entries'], moveKeyEntry(m, i, to)]]
    }
    if (rows.length > 1)
      details.push({
        x,
        y,
        focus,
        label: t('{0}{1} 순서', name, t(legendSymbols[e.symbol])),
        cursor: 'grab',
        visual: { kind: 'legendSort', horizontal: !!horizontal, size: symbol, rank: i + 1 },
        drag: reorder,
        nudge: (x, y) => [
          [
            [...base, 'entries'],
            moveKeyEntry(m, i, Math.max(0, Math.min(rows.length - 1, i + Math.sign(horizontal ? x : y)))),
          ],
        ],
      })
    details.push({
      x: x - symbol / 2,
      y,
      focus,
      showFor,
      cursor: 'ew-resize',
      label: t('{0}기호 크기', name),
      visual: { kind: 'deviceEdge', angle: 180, value: symbol },
      drag: (dx) => [[[...base, 'entries', i, 'size'], Math.max(0.1, round(symbol - 2 * dx))]],
    })
    if (['swatch', 'region', 'diamond', 'choiceArrows', 'document'].includes(e.symbol))
      details.push({
        x,
        y: y + r.symbolHeight / 2,
        focus,
        showFor,
        cursor: 'ns-resize',
        label: t('{0}견본 높이', name),
        visual: { kind: 'deviceEdge', angle: 90, value: r.symbolHeight },
        drag: (_dx, dy) => [[[...base, 'entries', i, 'height'], Math.max(0.1, round(r.symbolHeight + 2 * dy))]],
      })
    details.push({
      x: x + indent,
      y: midY - h / 2,
      focus,
      showFor,
      cursor: 'ew-resize',
      label: t('{0}설명 들여쓰기', name),
      visual: { kind: 'deviceEdge', angle: 0, value: indent },
      drag: (dx) => [[[...base, 'indent'], Math.max(0.1, round(indent + dx))]],
    })
    if (separator)
      details.push({
        x: x + separatorAt,
        y,
        focus,
        showFor,
        cursor: 'ew-resize',
        label: t('{0}구분자 위치', name),
        visual: { kind: 'curveKnot', smooth: true, index: i },
        drag: (dx) => [[[...base, 'separatorAt'], round(separatorAt + dx)]],
      })
    if (i > 0)
      details.push({
        x: horizontal ? left - spacing / 2 : x + indent + w * 0.45,
        y: horizontal ? midY : y - h * 0.5 - spacing / 2 + (midY - y),
        focus,
        showFor,
        cursor: horizontal ? 'ew-resize' : 'ns-resize',
        label: t('{0}항목 간격', name),
        visual: { kind: 'deviceEdge', angle: horizontal ? 0 : 90, value: spacing },
        drag: (a, b) => [[[...base, 'spacing'], Math.max(0, round(spacing + (horizontal ? a : b) / i))]],
      })
  }
  if (m.frame) {
    const px = m.frame.paddingX ?? fs * 0.45,
      py = m.frame.paddingY ?? fs * 0.35
    details.push(
      {
        x: box.x + box.width,
        y: box.y + box.height / 2,
        focus: 'legend',
        cursor: 'ew-resize',
        label: t('범례 좌우 여백'),
        visual: { kind: 'deviceEdge', angle: 0, value: px },
        drag: (dx) => [[[...base, 'frame', 'paddingX'], Math.max(0, round(px + dx))]],
      },
      {
        x: box.x + box.width / 2,
        y: box.y,
        focus: 'legend',
        cursor: 'ns-resize',
        label: t('범례 상하 여백'),
        visual: { kind: 'deviceEdge', angle: 270, value: py },
        drag: (_dx, dy) => [[[...base, 'frame', 'paddingY'], Math.max(0, round(py - dy))]],
      },
    )
  }
  return [...out, ...details]
}
