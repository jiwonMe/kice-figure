import atlas from 'world-atlas/countries-110m.json' with { type: 'json' }
import { worldMap, type WorldMapMark } from '../../src/maps/world-map'
import { koreaMap, type KoreaMapMark } from '../../src/maps/korea-map'
import type { Mark } from 'vega'

export type MapMark = WorldMapMark | KoreaMapMark
export const coarse = atlas as unknown as Parameters<typeof worldMap>[1]
const ns = 'http://www.w3.org/2000/svg'

// Only the literal encodings emitted by the two map compilers are drawn here.
// Never interpret author-supplied SVG/HTML. The normal Vega renderer owns the
// final typesetting, sanitization, history snapshots and exports.
function attr(el: Element, key: string, value: string | number) {
  const next = String(value)
  if (el.getAttribute(key) !== next) el.setAttribute(key, next)
}
export function paint(parent: SVGElement, marks: Mark[]) {
  let i = 0
  for (const mark of marks) {
    const tag = mark.type === 'symbol' ? 'circle' : mark.type === 'rule' ? 'line' : mark.type
    if (tag !== 'path' && tag !== 'line' && tag !== 'text' && tag !== 'rect' && tag !== 'circle') continue
    const enc = mark.encode?.update as Record<string, { value: string | number }>
    let el = parent.children[i++]
    if (!el || el.localName !== tag) {
      const next = document.createElementNS(ns, tag)
      if (el) el.replaceWith(next)
      else parent.append(next)
      el = next
    }
    const x = Number(enc.x?.value ?? 0),
      y = Number(enc.y?.value ?? 0)
    const color = (key: string) => {
      const v = String(enc[key]?.value ?? 'none')
      return CSS.supports('color', v) ? v : 'none'
    }
    attr(el, 'fill', tag === 'text' && !enc.fill ? '#111111' : color('fill'))
    attr(el, 'stroke', color('stroke'))
    attr(el, 'stroke-width', enc.strokeWidth?.value ?? 1)
    attr(el, 'stroke-dasharray', enc.strokeDash?.value ?? 'none')
    attr(el, 'stroke-linejoin', enc.strokeJoin?.value ?? 'miter')
    if (tag === 'path') {
      attr(el, 'd', enc.path.value)
      attr(el, 'transform', `translate(${x} ${y}) rotate(${enc.angle?.value ?? 0})`)
    } else if (tag === 'circle') {
      attr(el, 'cx', x)
      attr(el, 'cy', y)
      attr(el, 'r', Math.sqrt(Number(enc.size.value)) / 2)
    } else if (tag === 'line') {
      attr(el, 'x1', x)
      attr(el, 'y1', y)
      attr(el, 'x2', enc.x2.value)
      attr(el, 'y2', enc.y2.value)
    } else {
      attr(el, 'x', x)
      attr(el, 'y', y)
      if (tag === 'rect') {
        attr(el, 'width', enc.width.value)
        attr(el, 'height', enc.height.value)
      } else {
        attr(el, 'font-size', enc.fontSize.value)
        attr(el, 'dominant-baseline', 'central')
        attr(el, 'font-family', enc.font ? 'Times New Roman, serif' : 'sans-serif')
        attr(el, 'text-anchor', enc.align?.value === 'center' ? 'middle' : 'start')
        const text = String(enc.text.value)
        if (el.textContent !== text) el.textContent = text
      }
    }
  }
  while (parent.children.length > i) parent.lastElementChild!.remove()
}

// Keep the committed layer intact: cancelling or switching documents only
// removes the temporary sibling. Moving an entire map needs no new paths.
export function mapPreview(svg: SVGSVGElement, id: string, original: MapMark) {
  const layers = Array.from(svg.querySelectorAll<SVGGElement>(`[data-layer="${id}"]`))
  const overlay = document.createElementNS(ns, 'svg')
  overlay.style.pointerEvents = 'none'
  const contents = document.createElementNS(ns, 'g')
  overlay.append(contents)
  const copies: SVGSVGElement[] = []
  function clear() {
    for (const el of layers) {
      el.style.removeProperty('visibility')
      el.removeAttribute('transform')
    }
    overlay.remove()
    contents.replaceChildren()
    for (const el of copies) el.remove()
    copies.length = 0
  }
  return {
    clear,
    show(m: MapMark, moveOnly: boolean) {
      if (moveOnly) {
        for (const el of layers) attr(el, 'transform', `translate(${m.x - original.x} ${m.y - original.y})`)
        return
      }
      if (!overlay.parentElement) {
        for (const el of layers) {
          if (el.getAttribute('display') === 'none') continue
          el.style.visibility = 'hidden'
          const target = overlay.parentElement ? (overlay.cloneNode(true) as SVGSVGElement) : overlay
          if (target !== overlay) copies.push(target)
          el.after(target)
        }
      }
      if (!overlay.parentElement) return
      const resize = m.type === 'koreaMap' && (m.width !== original.width || m.height !== original.height)
      // Only a projection change needs a lower-resolution coastline. Pin and
      // style edits reuse the full-resolution cached geometry.
      const reproject =
        m.type === 'worldMap' &&
        original.type === 'worldMap' &&
        (m.parallel !== original.parallel ||
          m.centralMeridian !== original.centralMeridian ||
          m.scale !== original.scale ||
          m.stretchY !== original.stretchY ||
          m.equator !== original.equator ||
          m.width !== original.width ||
          m.height !== original.height)
      const lowered =
        resize && contents.childElementCount
          ? undefined
          : m.type === 'worldMap'
            ? worldMap(m, reproject ? coarse : undefined)
            : koreaMap(resize ? { ...m, width: original.width, height: original.height } : m)
      for (const el of [overlay, ...copies]) {
        attr(el, 'x', m.x)
        attr(el, 'y', m.y)
        attr(el, 'width', m.width)
        attr(el, 'height', m.height)
        el.style.overflow = m.type === 'worldMap' ? 'hidden' : 'visible'
        attr(el, 'viewBox', `0 0 ${resize ? original.width : m.width} ${resize ? original.height : m.height}`)
        if (lowered) paint(el.firstElementChild as SVGGElement, lowered.marks ?? [])
      }
    },
  }
}
