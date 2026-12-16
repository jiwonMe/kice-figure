import type { RefObject, SVGProps } from 'react'
import { labelTypesetter, printLabelWidth } from '../../src/print/typography'
import { verticalRows } from '../../src/print/vertical-text'
import type { VerticalTextMark } from '../../src/types'
import { at, node, type Document } from '../model'
import type { TextHit } from './InlineText'
import type { Alignment } from './LabelAlignment'

function origin(text: SVGTextElement, matrix: DOMMatrix) {
  const x = (text.x.baseVal[0]?.value ?? 0) + (text.dx.baseVal[0]?.value ?? 0)
  const y = (text.y.baseVal[0]?.value ?? 0) + (text.dy.baseVal[0]?.value ?? 0)
  return new DOMPoint(x, y).matrixTransform(matrix)
}

// The preview is a sibling SVG, outside the original layer's opacity groups.
function opacity(text: SVGTextElement, source: SVGSVGElement) {
  let alpha = 1
  for (let el: Element | null = text; el && el !== source; el = el.parentElement)
    alpha *= Number(getComputedStyle(el).opacity)
  return alpha
}

// Diagram labels align their lines inside a centred box. The individual
// SVG texts still have middle anchors, even for a left-aligned paragraph.
function lineOffsets(lines: string[], size: number, inside: number, align?: Alignment) {
  if (!align || align === 'center') return lines.map(() => 0)
  const widths = lines.map(line => printLabelWidth(line, size))
  const space = inside || Math.max(size * .6, ...widths)
  return widths.map(w => (align === 'left' ? -1 : 1) * (space - w) / 2)
}

// SVG anchors lie on the baseline. Ink bounds include overhangs and shifted
// runs, so their centre is not a stable origin for a new spelling.
export function glyphLayout(hit: TextHit, doc: Document, fragments: SVGGraphicsElement[]) {
  const { binding, source } = hit
  const style = binding.textStyle
  if (!style || !fragments.length || !fragments.every((f): f is SVGTextElement => f instanceof SVGTextElement)) return
  const first = fragments[0]
  const m = first.getScreenCTM(), root = source.getScreenCTM()
  if (!m || !root) return
  const sx = Math.hypot(m.a, m.b), sy = Math.hypot(m.c, m.d)
  if (!sx || !sy || m.a * m.d - m.b * m.c <= 0) return
  const css = getComputedStyle(first)
  const start = origin(first, m)
  const box = first.getBBox()
  const size = parseFloat(css.fontSize)
  const owner = at(doc, binding.path.slice(0, -1))
  const vertical = owner?.type === 'verticalText' ? (owner as VerticalTextMark) : undefined
  const block = binding.alignment === 'block'
  if (block && (css.textAnchor !== 'middle' || owner?.text !== binding.value || owner?.mathSize)) return
  const width = block ? owner?.box?.width ?? 0 : 0
  const inside = width - Math.min(width * .24, size * .9)
  const font = binding.alignment && !owner?.font ? 'kice:gothic' : style.font
  const typeset = labelTypesetter(font, doc.typography ?? (doc.page ? 'kice-print' : undefined))
  const native = node(doc, binding.id).type === 'text'
  let leading: number = binding.alignment ? owner?.leading ?? size * 1.24 : style.lineHeight
  if (!vertical && fragments.length > 1) {
    const second = fragments[1], matrix = second.getScreenCTM()
    if (!matrix) return
    const pos = origin(second, matrix)
    leading = ((pos.x - start.x) * m.c + (pos.y - start.y) * m.d) / (sy * sy)
  }
  if (!(leading > 0)) return

  function compose(value: string, align?: Alignment) {
    const column = vertical && verticalRows({ ...vertical, text: value })
    const lines = column ? column.rows.map(row => row.text) : value.split('\n')
    const xs = lineOffsets(lines, size, inside, block ? align : undefined)
    // A native multiline item routes fonts once. Diagram lines and vertical
    // graphemes are independent Vega items (including uncompressed ㉠ etc.).
    const whole = !column && !binding.alignment ? typeset(lines) : undefined
    return lines.map((text, i) => {
      const face = whole ?? typeset([text])
      return { text, runs: face.lines[whole ? i : 0], scale: face.scale, x: xs[i], y: column ? column.rows[i].offset : i * leading }
    })
  }
  const rows = compose(binding.value, owner?.align)
  // Literal source edits must stay visible for formatted strings, wrapped
  // cells and compound labels that do not map to the printed characters.
  if (rows.length !== fragments.length || rows.some((r, i) => r.text !== fragments[i].textContent)) return
  const scale = rows[0].scale
  for (let i = 1; i < rows.length; i++) {
    const row = fragments[i], matrix = row.getScreenCTM()
    if (!matrix || row.getAttribute('text-anchor') !== first.getAttribute('text-anchor')) return
    const pos = origin(row, matrix)
    const x = (rows[i].x - rows[0].x) / scale, y = rows[i].y
    if (Math.hypot(pos.x - start.x - x * m.a - y * m.c, pos.y - start.y - x * m.b - y * m.d) > .1) return
  }

  // Keep the overlay in the board's own viewBox. Rounding a CSS box at the
  // text location can shift even an identical glyph by one device pixel.
  const local = root.inverse().multiply(m)
  const anchor = origin(first, local)
  const { a, b, c, d } = local
  const dx = rows[0].x / scale
  const frame = source.getBoundingClientRect()
  const fs = size * sy
  return {
    x: start.x - frame.left - dx * m.a,
    y: start.y - frame.top - dx * m.b,
    angle: Math.atan2(m.b, m.a),
    fs,
    stretch: sx / sy,
    ratio: css.textAnchor === 'start' ? 0 : css.textAnchor === 'end' ? 1 : .5,
    lineHeight: leading * sy,
    family: css.fontFamily,
    fontWeight: css.fontWeight,
    fontStyle: css.fontStyle,
    fill: css.fill,
    minWidth: hit.cell?.width ?? inside * sy,
    height: (rows.at(-1)!.y + box.height) * sy,
    wordGap: vertical ? (vertical.wordGap ?? size / 3) * sy : 0,
    spacing: vertical ? ((vertical.lineHeight ?? size) - size) * sy : 0,
    vertical: !!vertical,
    fragments,
    glyphs: {
      compose, size,
      rows: rows.length,
      fixedFirst: native || !!vertical,
      center: (box.y + box.height / 2 - (first.y.baseVal[0]?.value ?? 0)) * sy,
      scaleX: sx / scale,
      scaleY: sy,
      viewBox: source.getAttribute('viewBox') ?? undefined,
      matrix: `matrix(${a / scale} ${b / scale} ${c} ${d} ${anchor.x - dx * a} ${anchor.y - dx * b})`,
      paint: {
        fill: css.fill,
        fillOpacity: css.fillOpacity,
        opacity: opacity(first, source),
        stroke: css.stroke,
        strokeOpacity: css.strokeOpacity,
        strokeWidth: css.strokeWidth,
        strokeLinejoin: css.strokeLinejoin as SVGProps<SVGGElement>['strokeLinejoin'],
        paintOrder: css.paintOrder,
        fontWeight: css.fontWeight,
        fontStyle: css.fontStyle,
        fontVariant: css.fontVariant,
      },
    },
  }
}

type Glyphs = NonNullable<ReturnType<typeof glyphLayout>>['glyphs']
export function liveGlyphs(glyphs: Glyphs, value: string, align?: Alignment) {
  const rows = glyphs.compose(value, align)
  if (rows.some(row => row.runs.map(run => run.data).join('') !== row.text)) return
  // The native textarea handles selection, IME, and hit testing. Give its
  // Latin advances the same face and tracking, falling back to the body
  // face for Hangul. Scaling the total width alone shifts interior carets.
  const runs = rows.flatMap(row => row.runs)
  const tracked = runs.find(run => run.letterSpacing)
  const body = runs.find(run => !run.letterSpacing)
  const family = tracked && body
    ? tracked.fontFamily.split(',')[0] + ', ' + body.fontFamily
    : runs[0]?.fontFamily
  return { rows, family, letterSpacing: tracked?.letterSpacing }
}

export function InlineGlyphs({ glyphs, label, ratio, offset, ink }: {
  glyphs: Glyphs
  label: NonNullable<ReturnType<typeof liveGlyphs>>
  ratio: number
  offset: number
  ink: RefObject<SVGGElement | null>
}) {
  return (
    <svg className="inline-glyphs" width="100%" height="100%" viewBox={glyphs.viewBox} aria-hidden>
      <g
        ref={ink}
        transform={`${glyphs.matrix} translate(0,${offset / glyphs.scaleY})`}
        textAnchor={ratio === 0 ? 'start' : ratio === 1 ? 'end' : 'middle'}
        fontSize={glyphs.size}
        fontFamily={label.family}
        {...glyphs.paint}
      >
        {label.rows.map(({runs, x, y, scale}, i) => (
          <text key={i} transform={`translate(${x},${y}) scale(${scale},1)`}>
            {runs.map(({data, ...attrs}, j) => <tspan key={j} {...attrs}>{data}</tspan>)}
          </text>
        ))}
      </g>
    </svg>
  )
}
