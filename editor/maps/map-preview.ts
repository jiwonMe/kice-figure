import { atlasReady } from './atlas'
import { scaleMap } from '../../src/maps/map-size'
import atlas from 'world-atlas/countries-110m.json' with { type: 'json' }
import { worldMap, type WorldMapMark } from '../../src/maps/world-map'
import { koreaMap, type KoreaMapMark } from '../../src/maps/korea-map'
import type { Mark, RadialGradient } from 'vega'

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
let nextPaint = 0
export function paint(parent: SVGElement, marks: Mark[]) {
  let i = 0
  let gradients: SVGDefsElement | undefined
  function radial(fill: RadialGradient) {
    gradients ??= document.createElementNS(ns, 'defs')
    const gradient = document.createElementNS(ns, 'radialGradient')
    gradient.id = 'ms-shade-' + ++nextPaint
    for (const { color, offset } of fill.stops) {
      const stop = document.createElementNS(ns, 'stop')
      attr(stop, 'offset', offset)
      attr(stop, 'stop-color', CSS.supports('color', color) ? color : 'transparent')
      gradient.append(stop)
    }
    gradients.append(gradient)
    return 'url(#' + gradient.id + ')'
  }
  function element(tag: keyof SVGElementTagNameMap) {
    const el = parent.children[i++]
    if (el?.localName === tag) return el as SVGElement
    const next = document.createElementNS(ns, tag)
    if (el) el.replaceWith(next)
    else parent.append(next)
    return next
  }
  for (const mark of marks) {
    if (mark.type === 'group') {
      // DiagramPainter.group uses Vega's default (unclipped) for embedded
      // charts and keys. Keep those local origins in the live layer too.
      if (mark.clip === false || mark.clip == null) {
        const group = element('g')
        group.removeAttribute('clip-path')
        const at = mark.encode?.update as Record<string, { value: number }> | undefined
        const tx = at?.x?.value ?? 0,
          ty = at?.y?.value ?? 0
        if (Number.isFinite(tx + ty) && (tx || ty)) attr(group, 'transform', `translate(${tx} ${ty})`)
        else group.removeAttribute('transform')

        paint(group, mark.marks ?? [])
        continue
      }
      // Accept a literal JSON path only, never a Vega expression.
      let d: unknown
      if (mark.clip === true) {
        const bounds = mark.encode?.update as Record<string, { value: number }>
        const w = bounds?.width?.value,
          h = bounds?.height?.value
        if (!Number.isFinite(w + h)) continue
        d = 'M0,0L' + w + ',0L' + w + ',' + h + 'L0,' + h + 'Z'
      } else {
        const clip = mark.clip as { path?: { signal?: unknown } } | undefined
        const signal = clip?.path?.signal
        if (typeof signal !== 'string' || signal[0] !== '"') continue
        try {
          d = JSON.parse(signal)
        } catch {
          continue
        }
      }
      if (typeof d !== 'string' || !/^M[MLCZAHV0-9., +e-]+$/i.test(d)) continue
      gradients ??= document.createElementNS(ns, 'defs')
      const path = document.createElementNS(ns, 'path')
      attr(path, 'd', d)
      const mask = document.createElementNS(ns, 'clipPath')
      mask.id = 'ms-region-' + ++nextPaint
      mask.append(path)
      gradients.append(mask)
      const group = element('g')
      group.removeAttribute('transform')
      attr(group, 'clip-path', 'url(#' + mask.id + ')')
      paint(group, mark.marks ?? [])
      continue
    }
    const tag = mark.type === 'symbol' ? 'circle' : mark.type === 'rule' ? 'line' : mark.type
    if (tag !== 'path' && tag !== 'line' && tag !== 'text' && tag !== 'rect' && tag !== 'circle') continue
    const enc = mark.encode?.update as Record<string, { value: string | number }>
    const el = element(tag)
    attr(el, 'opacity', enc.opacity?.value ?? 1)
    attr(el, 'stroke-opacity', enc.strokeOpacity?.value ?? 1)
    attr(el, 'fill-opacity', enc.fillOpacity?.value ?? 1)
    const x = Number(enc.x?.value ?? 0),
      y = Number(enc.y?.value ?? 0)
    const color = (key: string) => {
      const value = enc[key]?.value as unknown
      if (
        key === 'fill' &&
        value &&
        typeof value === 'object' &&
        'gradient' in value &&
        value.gradient === 'radial'
      )
        return radial(value as RadialGradient)
      const v = String(value ?? 'none')
      return CSS.supports('color', v) ? v : 'none'
    }
    attr(el, 'fill', tag === 'text' && !enc.fill ? '#111111' : color('fill'))
    attr(el, 'stroke', color('stroke'))
    attr(el, 'stroke-width', enc.strokeWidth?.value ?? 1)
    attr(el, 'stroke-dasharray', enc.strokeDash?.value ?? 'none')
    attr(el, 'stroke-linejoin', enc.strokeJoin?.value ?? 'miter')
    attr(el, 'stroke-linecap', enc.strokeCap?.value ?? 'butt')
    attr(el, 'stroke-dashoffset', enc.strokeDashOffset?.value ?? 0)
    if (tag === 'path') {
      attr(el, 'd', enc.path.value)
      attr(
        el,
        'transform',
        `translate(${x} ${y}) rotate(${enc.angle?.value ?? 0}) scale(${enc.scaleX?.value ?? 1} ${enc.scaleY?.value ?? 1})`,
      )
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
        if (enc.angle?.value) attr(el, 'transform', `rotate(${enc.angle.value} ${x} ${y})`)
        else el.removeAttribute('transform')
        attr(el, 'font-size', enc.fontSize.value)
        attr(el, 'dominant-baseline', 'central')
        attr(el, 'font-family', enc.font?.value === 'kice:math' ? 'Times New Roman, serif' : 'sans-serif')
        attr(
          el,
          'text-anchor',
          enc.align?.value === 'center' ? 'middle' : enc.align?.value === 'right' ? 'end' : 'start',
        )
        const text = String(enc.text.value)
        if (el.textContent !== text) el.textContent = text
      }
    }
  }
  while (parent.children.length > i) parent.lastElementChild!.remove()
  if (gradients) parent.append(gradients)
}

// A corner drag scales all paper lengths together. Keep the factor outside
// the authoring data so it can never be serialized or confused with changing
// the viewport width or height independently from the inspector.
const factors = new WeakMap<MapMark, number>()
export function resizeMap(mark: MapMark, factor: number) {
  const next = scaleMap(mark, factor)
  factors.set(next, factor)
  return next
}

// Keep the committed layer intact: cancelling or switching documents only
// removes the temporary sibling. Moving an entire map needs no new paths.
export function mapPreview(svg: SVGSVGElement, id: string, original: MapMark) {
  const layers = Array.from(svg.querySelectorAll<SVGGElement>(`[data-layer="${id}"]`))
  const transforms = layers.map(el => el.getAttribute('transform'))
  const overlay = document.createElementNS(ns, 'svg')
  overlay.style.pointerEvents = 'none'
  const contents = document.createElementNS(ns, 'g')
  overlay.append(contents)
  const copies: SVGSVGElement[] = []
  function clear() {
    layers.forEach((el, i) => {
      el.style.removeProperty('visibility')
      const before = transforms[i]
      if (before == null) el.removeAttribute('transform')
      else attr(el, 'transform', before)
    })
    overlay.remove()
    contents.replaceChildren()
    for (const el of copies) el.remove()
    copies.length = 0
  }
  return {
    clear,
    show(m: MapMark, moveOnly: boolean) {
      const k = moveOnly ? 1 : factors.get(m)
      if (k) {
        if (overlay.parentElement) clear()
        const offset = `translate(${m.x - k * original.x} ${m.y - k * original.y}) scale(${k})`
        layers.forEach((el, i) => attr(el, 'transform', offset + (transforms[i] ?? '')))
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
      // Only a projection change needs a lower-resolution coastline. Pin and
      // style edits reuse the full-resolution cached geometry.
      const reproject =
        m.type === 'worldMap' &&
        original.type === 'worldMap' &&
        (m.projection !== original.projection ||
          m.centerLatitude !== original.centerLatitude ||
          m.offsetX !== original.offsetX ||
          m.clipAngle !== original.clipAngle ||
          m.millerFactor !== original.millerFactor ||
          m.seam !== original.seam ||
          m.parallel !== original.parallel ||
          m.centralMeridian !== original.centralMeridian ||
          m.scale !== original.scale ||
          m.stretchY !== original.stretchY ||
          m.equator !== original.equator ||
          m.enlargements !== original.enlargements ||
          m.width !== original.width ||
          m.height !== original.height)
      if (!atlasReady(m)) return clear()
      const lowered = m.type === 'worldMap' ? worldMap(m, reproject ? coarse : undefined) : koreaMap(m)
      for (const el of [overlay, ...copies]) {
        attr(el, 'x', m.x)
        attr(el, 'y', m.y)
        attr(el, 'width', m.width)
        attr(el, 'height', m.height)
        el.style.overflow = lowered.clip === true ? 'hidden' : 'visible'
        attr(el, 'viewBox', `0 0 ${m.width} ${m.height}`)
        paint(el.firstElementChild as SVGGElement, lowered.marks ?? [])
      }
    },
  }
}
