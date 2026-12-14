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

type View = {
  w: number
  h: number
  left: number
  top: number
  right: number
  bottom: number
  avoid: Sample[]
}

/** The board can be panned independently of its clipped viewport.
 * Measure the unscaled controls, not the figure's print coordinates. */
export function useMotionPosition(p: Vec | undefined, source: Source, output: Output, z: number, span: number) {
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
        avoid,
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
    () => (x == null || y == null ? undefined : motionPosition({ x, y }, source, output, z, span, view)),
    [x, y, source, output, z, span, view],
  )
  return { bar, placement }
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// Score the surrounding spaces in screen pixels, independent of print scale.
function motionPosition(p: Vec, source: Source, output: Output, z: number, preferredSpan: number, view?: View) {
  const span = view?.w || preferredSpan
  const ins = output.inspection
  const width = output.scene.width * z,
    height = output.scene.height * z
  const x = p.x * z,
    y = p.y * z,
    h = view?.h || 26
  const points = Object.values(ins.points).map((q) => ({ x: q.x * z - 16, y: q.y * z - 16, w: 32, h: 32 }))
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
  // The editor opens from the 28-pixel button at the far end of the
  // toolbar. Prefer a clear area even if part of the panel sits outside
  // the sheet. Radix still constrains the panel to the actual viewport.
  const preferred = best.top + h / 2 < y ? 'top' : 'bottom'
  const options = (['top', 'bottom'] as const).flatMap((side) =>
    (['center', 'start', 'end'] as const).map((align, i) => {
      const right = best.left + span
      const left = right - [143, 28, 258][i]
      const top = best.top + (side === 'top' ? -159 : h + 7)
      const border = Math.max(0, -left, left + 258 - width, -top, top + 152 - height)
      const near = left < x + 19 && left + 258 > x - 19 && top < y + 19 && top + 152 > y - 19
      const cost =
        overlap(left, top, 258, 152) + border * 2 + (near ? 1e6 : 0) + (side === preferred ? 0 : 100) + i * 16
      return { side, align, cost }
    }),
  )
  const { side, align } = options.sort((a, b) => a.cost - b.cost)[0]
  return { ...best, side, align }
}
