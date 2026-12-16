import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { axesInfo } from '../../src/math/axes'
import { coordinates } from '../../src/math/coordinates'
import type { Source } from '../../src/math/source'
import type { MathInspection, Vec } from '../../src/math/types'
import type { Output } from './math-runtime'

// Sample the actual curves once per selection. Keep the floating control
// clear of the drawing even when there is no label near an inclined edge.
type Sample = { x: number; y: number; w: number; h: number }
const pathCache = new WeakMap<MathInspection, { z: number; samples: Sample[] }>()
function pathSamples(ins: MathInspection, z: number) {
  const cached = pathCache.get(ins)
  if (cached?.z === z) return cached.samples
  const points: Sample[] = []
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  for (const d of Object.values(ins.paths)) {
    if (points.length >= 960) break
    if (!d) continue
    path.setAttribute('d', d)
    const length = path.getTotalLength()
    const count = Math.min(60, 960 - points.length, Math.ceil((length * z) / 12))
    for (let i = 0; i < count; i++) {
      const p = path.getPointAtLength(((i + 0.5) * length) / count)
      points.push({ x: p.x * z - 6, y: p.y * z - 6, w: 12, h: 12 })
    }
  }
  pathCache.set(ins, { z, samples: points })
  return points
}

type Panel = 'values' | 'construct' | 'compact' | 'relation' | 'relations' | 'branches' | 'links'
type View = {
  w: number
  h: number
  left: number
  top: number
  right: number
  bottom: number
  avoid: Sample[]
  split: boolean
  window: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
}

/** The board can be panned independently of its clipped viewport.
 * Measure the unscaled controls, not the figure's print coordinates. */
export function useMotionPosition(
  p: Vec | undefined,
  source: Source,
  output: Output,
  z: number,
  span: number,
  panel: Panel = 'values',
  trailing = 0,
  alternatives?: Vec[],
  linkCount = 0,
) {
  const bar = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>()
  useLayoutEffect(() => {
    const element = bar.current
    const sheet = element?.closest('.mc-paper')
    const area = sheet?.closest('.stage,.km-area')
    if (!element || !sheet || !area) return
    const obstacles = [
      ...area.querySelectorAll('.size-button,.board-label,.ms-scale > small,.float,.canvas-properties'),
    ]
    function measure() {
      if (!sheet || !area || !element?.isConnected) return
      const rect = element.getBoundingClientRect()
      const origin = sheet.getBoundingClientRect()
      const clip = area.getBoundingClientRect()
      const avoid: Sample[] = []
      for (const item of obstacles) {
        const b = item.getBoundingClientRect()
        if (b.width && b.height)
          avoid.push({ x: b.left - origin.left - 5, y: b.top - origin.top - 5, w: b.width + 10, h: b.height + 10 })
      }
      setView({
        w: rect.width,
        h: rect.height,
        left: Math.max(0, clip.left) - origin.left + 8,
        right: Math.min(innerWidth, clip.right) - origin.left - 8,
        top: Math.max(0, clip.top) - origin.top + 8,
        bottom: Math.min(innerHeight, clip.bottom) - origin.top - 8,
        window: {
          left: 12 - origin.left,
          right: innerWidth - 12 - origin.left,
          top: 12 - origin.top,
          bottom: innerHeight - 12 - origin.top,
        },
        avoid,
        split:
          area.matches('.km-area') && clip.width < 500 && parseFloat(getComputedStyle(area).paddingBottom) > 0,
      })
    }
    measure()
    const resizes = new ResizeObserver(measure)
    for (const el of [area, element, sheet, ...obstacles]) resizes.observe(el)
    const pan = new MutationObserver(measure)
    for (const el of [sheet.closest('.board,.ms-scale'), sheet.closest('.mc-board-overlay')])
      if (el) pan.observe(el, { attributes: true, attributeFilter: ['style'] })
    return () => {
      resizes.disconnect()
      pan.disconnect()
    }
  }, [!!p, output])
  const x = p?.x,
    y = p?.y
  const placement = useMemo(
    () =>
      x == null || y == null
        ? undefined
        : motionPosition({ x, y }, source, output, z, span, view, panel, trailing, alternatives, linkCount),
    [x, y, source, output, z, span, view, panel, trailing, alternatives, linkCount],
  )
  return { bar, placement }
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// Score the surrounding spaces in screen pixels, independent of print scale.
function motionPosition(
  p: Vec,
  source: Source,
  output: Output,
  z: number,
  preferredSpan: number,
  view: View | undefined,
  panel: Panel,
  trailing: number,
  alternatives?: Vec[],
  linkCount = 0,
) {
  const span = view?.w || preferredSpan
  const ins = output.inspection
  const width = output.scene.width * z,
    height = output.scene.height * z
  const x = p.x * z,
    y = p.y * z,
    h = view?.h || 26
  const points = Object.values(ins.points).map((q) => ({ x: q.x * z - 16, y: q.y * z - 16, w: 32, h: 32 }))
  if (alternatives?.length && ins.frame) {
    const chart = coordinates(ins.frame, output.scene)
    for (const p of alternatives) {
      const q = chart.canvas(p)
      points.push({ x: q.x * z - 27, y: q.y * z - 27, w: 54, h: 54 })
    }
  }
  const labels = Object.values(ins.labels).map((q) => ({
    x: q.x * z - 7,
    y: q.y * z - 7,
    w: q.width * z + 14,
    h: q.height * z + 14,
  }))
  const busy = [...points, ...labels, ...pathSamples(ins, z)]
  const axes = ins.frame && axesInfo(source, output.labels)
  if (axes && ins.frame) {
    const c = coordinates(ins.frame, output.scene)
    const { xMin, xMax, yMin, yMax } = axes.bounds
    const tl = c.canvas({ x: xMin, y: yMax })
    const br = c.canvas({ x: xMax, y: yMin })
    const o = c.canvas({ x: 0, y: 0 })
    busy.push(
      { x: tl.x * z - 9, y: o.y * z - 6, w: (br.x - tl.x) * z + 18, h: 12 },
      { x: o.x * z - 6, y: tl.y * z - 9, w: 12, h: (br.y - tl.y) * z + 18 },
      ...axes.labels.map(({ box: b }) => ({
        x: b.x * z - 7,
        y: b.y * z - 7,
        w: b.width * z + 14,
        h: b.height * z + 14,
      })),
    )
  }
  const candidates = [
    [0, 41],
    [0, -41],
    [1, 34],
    [-1, 34],
    [1, -34],
    [-1, -34],
    [1, 0],
    [-1, 0],
    [0, 66],
    [0, -66],
    [1, 66],
    [-1, 66],
    [1, -66],
    [-1, -66],
    [0, 94],
    [0, -94],
    [0, 125],
    [0, -125],
  ]
  // On a phone the paper can be narrower than three toolbars. Keep all
  // point targets usable even if the closest empty row is off the paper.
  if (view)
    for (const b of view.avoid) {
      for (const dy of [b.y - y - h / 2 - 2, b.y + b.h - y + h / 2 + 2])
        if (Math.abs(dy) < 240) candidates.push([0, dy])
    }
  const overlap = (left: number, top: number, w: number, h: number) =>
    busy.reduce(
      (n, q) =>
        n +
        Math.max(0, Math.min(left + w, q.x + q.w) - Math.max(left, q.x)) *
          Math.max(0, Math.min(top + h, q.y + q.h) - Math.max(top, q.y)),
      0,
    )
  const best = candidates
    .map(([dx, dy], index) => {
      const lx = x + dx * (span / 2 + (dy ? 15 : 44)) - span / 2
      const ty = y + dy - h / 2
      const left = view ? clamp(lx, view.left, view.right - span) : lx
      const top = view ? clamp(ty, view.top, view.bottom - h) : ty
      const border = Math.max(0, 5 - left, left + span + 5 - width, 5 - top, top + h + 5 - height)
      const near = left < x + 18 && left + span > x - 18 && top < y + 18 && top + h > y - 18
      const hits = (b: Sample) => left < b.x + b.w && left + span > b.x && top < b.y + b.h && top + h > b.y
      const score =
        overlap(left, top, span, h) +
        (near ? 1e6 : 0) +
        (view?.avoid.some(hits) ? 1e5 : 0) +
        (points.some(hits) ? 50000 : 0) +
        (labels.some(hits) ? 5000 : 0)
      return { left, top, cost: score + border * 15 + index * 3 + Math.abs(dy) * 0.4 }
    })
    .sort((a, b) => a.cost - b.cost)[0]
  // A split mobile canvas leaves a strip below the drawing. With room there,
  // keep the tools stationary as the selected points move or change.
  if (view?.split && view.bottom >= height + h + 4) {
    best.top = view.bottom - h
    best.left = (view.left + view.right - span) / 2
  }
  // Estimate the fully expanded panel, including a ratio entry. Prefer
  // the side with room to see both the original and the proposed geometry.
  const preferred = best.top + h / 2 < y ? 'top' : 'bottom'
  const main = panel === 'construct'
  const linkMenu = panel === 'links'
  const relations = linkMenu || panel === 'relation' || panel === 'relations' || panel === 'branches'
  const accessory = relations ? (panel === 'relation' || linkMenu ? 28 : 56) : h > 30 ? 36 : 28
  const buttonWidth = main ? span - accessory - trailing : accessory
  const trigger = best.left + (main ? 0 : span - accessory - trailing)
  const pw = linkMenu ? 236 : panel === 'values' ? 258 : 268
  const narrow = view && view.right - view.left < 500
  const ph = linkMenu
    ? Math.min(480, 82 + linkCount * (h > 30 ? 38 : 30))
    : panel === 'branches'
      ? (h > 30 ? 158 : 132) + Math.min(192, (h > 30 ? 41 : 37) * (alternatives?.length ?? 2))
      : relations
        ? narrow
          ? 301
          : h > 30
            ? 354
            : 304
        : panel === 'values'
          ? h > 30
            ? 259
            : 210
          : narrow
            ? 352
            : h > 30
              ? 426
              : 372
  // Conditions are edited in a portal. It can extend over a sidebar to
  // keep the opposite endpoint and the proposed drawing in view.
  const bounds = view && (relations ? { ...view, ...view.window } : view)
  const options = (['top', 'bottom', 'left', 'right'] as const).flatMap((side) => {
    const vertical = side === 'top' || side === 'bottom'
    // Popper can slide on the cross axis. There is no usable horizontal
    // side when even the larger gap cannot fit the panel.
    if (
      !vertical &&
      bounds &&
      (side === 'left' ? best.left - bounds.left : bounds.right - best.left - span) < pw + 7
    )
      return []
    const padding = vertical ? 0 : side === 'left' ? trigger - best.left : best.left + span - trigger - buttonWidth
    return (['center', 'start', 'end'] as const).flatMap((align, i) =>
      (relations ? [7, 43, 79, 115, 151, 187, 223, 259] : [7, 43, 79, 115, 151]).map((gap) => {
        const lx = vertical
          ? trigger + [(buttonWidth - pw) / 2, 0, buttonWidth - pw][i]
          : side === 'left'
            ? best.left - pw - gap
            : best.left + span + gap
        const ty = vertical
          ? best.top + (side === 'top' ? -ph - gap : h + gap)
          : best.top + [(h - ph) / 2, 0, h - ph][i]
        const left = bounds && vertical ? clamp(lx, bounds.left, bounds.right - pw) : lx
        const top = bounds && !vertical ? clamp(ty, bounds.top, bounds.bottom - ph) : ty
        const over = bounds
          ? Math.max(0, bounds.left - left, left + pw - bounds.right, bounds.top - top, top + ph - bounds.bottom)
          : 0
        const overlaps = (q: Sample) => left < q.x + q.w && left + pw > q.x && top < q.y + q.h && top + ph > q.y
        const near = overlaps({ x: x - 20, y: y - 20, w: 40, h: 40 })
        const cost =
          overlap(left, top, pw, ph) +
          over * (relations ? 70000 : 5000) +
          gap * 45 +
          (near ? 1e6 : 0) +
          points.filter(overlaps).length * 45000 +
          (bounds?.avoid.filter(overlaps).length ?? 0) * 900 +
          (side === preferred ? 0 : 100) +
          i * 16
        return { side, align, cost, offset: gap + padding }
      }),
    )
  })
  const { side, align, offset } = options.sort((a, b) => a.cost - b.cost)[0]
  return { ...best, side, align, offset }
}
