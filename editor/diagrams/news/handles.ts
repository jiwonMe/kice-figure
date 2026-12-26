import { t } from '../../../src/i18n/index'
import type { NewsClipMark } from '../../../src/diagrams/news/types'
import { newsLayout } from '../../../src/diagrams/news/layout'
import { round, type Path } from '../../model'
import type { Handle } from '../../canvas/gizmo'

export type NewsGripShape = {
  kind: 'newsGrip'
  part: 'margin' | 'type' | 'strip' | 'gap' | 'line' | 'blank' | 'depth' | 'period'
  w: number
  h: number
  tip: string
  value: string
}
const px = (v: number) => round(v) + ' px'
export function newsClipHandles(m: NewsClipMark, base: Path): Handle[] {
  const g = newsLayout(m)
  const { width: w, height: h, fs, bandBottom, pad } = g
  const list: Handle[] = [
    {
      x: w / 2,
      y: h / 2,
      focus: 'body',
      cursor: 'move',
      label: t('스크랩 테두리 이동'),
      visual: {
        kind: 'paperGrip',
        part: 'body',
        w,
        h,
        value: px(w) + ' × ' + px(h),
        tip: t('테두리를 끌어 스크랩 이동'),
      },
      drag: (dx, dy, shift) => {
        if (shift) {
          if (Math.abs(dx) > Math.abs(dy)) dy = 0
          else dx = 0
        }
        return [
          [[...base, 'x'], round(m.x + dx)],
          [[...base, 'y'], round(m.y + dy)],
        ]
      },
    },
  ]
  for (const right of [false, true]) {
    const dir = right ? 1 : -1
    list.push({
      x: right ? w : 0,
      y: h / 2,
      focus: 'body',
      cursor: 'ew-resize',
      label: right ? t('스크랩 오른쪽 너비') : t('스크랩 왼쪽 너비'),
      visual: { kind: 'deviceEdge', angle: right ? 0 : 180, value: w },
      handlesAlt: true,
      drag: (dx, _dy, shift, _free, alt) => {
        const v = w + dx * dir * (alt ? 2 : 1)
        const width = round(Math.max(g.minimum, shift ? Math.round(v / fs) * fs : v))
        const actual = newsLayout({ ...m, width }).width
        return [[base, { ...m, width, x: round(m.x + (w - actual) * (alt ? 0.5 : right ? 0 : 1)) }]]
      },
    })
  }
  function adjust(
    part: NewsGripShape['part'],
    key: keyof NewsClipMark,
    label: string,
    x: number,
    y: number,
    value: number,
    width: number,
    height: number,
    min = 0,
    max = 500,
    factor = 1,
  ) {
    const horizontal = part === 'margin' || part === 'blank' || part === 'period'
    list.push({
      x,
      y,
      label,
      focus: 'body',
      cursor: horizontal ? 'ew-resize' : 'ns-resize',
      visual: {
        kind: 'newsGrip',
        part,
        w: width,
        h: height,
        value: px(value),
        tip: t('{0} · Shift 4px씩 · Alt 기본값', label),
      },
      handlesAlt: true,
      drag: (dx, dy, shift, _free, alt) => {
        if (alt) {
          const next = { ...m }
          delete next[key]
          return [[base, next]]
        }
        const v = value + (horizontal ? dx : dy) * factor
        const snap = shift ? 4 : 0
        return [[[...base, key], round(Math.min(max, Math.max(min, snap ? Math.round(v / snap) * snap : v)))]]
      },
    })
  }
  adjust('margin', 'paddingX', t('신문 좌우 여백'), pad, 0, pad, w - 2 * pad, h, 0, (w - fs * 3) / 2)
  if (g.strip) {
    const title = g.labels.length > 0
    adjust(
      'type',
      title ? 'headlineSize' : 'mastheadSize',
      title ? t('기사 제목 크기') : t('제호 크기'),
      w,
      g.bandTop + g.bandHeight * 0.5,
      title ? g.titleSize : g.labelSize,
      w,
      g.bandHeight,
      1,
      220,
    )
    adjust(
      'strip',
      'bandPadding',
      t('제목 띠 여백'),
      w * 0.57,
      bandBottom,
      g.stripPad,
      w - 2 * pad,
      g.stripPad,
      0,
      300,
      0.5,
    )
    adjust('gap', 'bodyGap', t('기사 본문 위 간격'), 0, g.start, g.gap, w, g.gap)
  }
  if (g.lines.length > 1) {
    const row = g.lines.at(-1)!
    adjust(
      'line',
      'leading',
      t('기사 줄 간격'),
      w,
      row.y,
      g.leading,
      w,
      g.leading,
      fs * 1.06,
      500,
      1 / (g.lines.length - 1),
    )
  }
  for (const row of g.lines) {
    let x = row.x
    const blank = row.runs.find((r) => {
      x += r.gap + r.width
      return r.blank
    })
    if (blank) {
      adjust('blank', 'blankWidth', t('기사 답란 너비'), x, row.y, blank.width, blank.width, fs * 1.31, 1, 2000)
      break
    }
  }
  if (g.edge !== 'straight') {
    adjust('depth', 'waveDepth', t('절취선 물결 깊이'), w * 0.4, h, g.depth, w, 2 * g.depth, 0, 200, 0.5)
    adjust(
      'period',
      'waveLength',
      t('절취선 물결 간격'),
      w * 0.75,
      h,
      m.waveLength ?? g.waveLength,
      g.waveLength,
      2 * g.depth,
      w / 128,
      w,
    )
  }
  return list
}
