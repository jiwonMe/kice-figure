type XY = { x: number; y: number }
type Box = XY & { w: number; h: number }

const gap = 7
const clamp = (n: number, high: number) => Math.round(Math.max(gap, Math.min(high - gap, n)))
function overlap(a: Box, b: Box) {
  return (
    Math.max(0, Math.min(a.x + a.w, b.x + b.w + gap) - Math.max(a.x, b.x - gap)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h + gap) - Math.max(a.y, b.y - gap))
  )
}

/** The reference controls, board title and subject-specific tools vary by
 * document and by language. Measure the actual surfaces in stage space. */
export function clearToolbar(el: HTMLElement, origin: XY, frame: Box, manual: boolean) {
  const stage = el.parentElement!
  const root = stage.getBoundingClientRect()
  const { width: w, height: h } = el.getBoundingClientRect()
  const freeW = root.width - w,
    freeH = root.height - h
  const start = { x: clamp(origin.x, freeW), y: clamp(origin.y, freeH) }
  const blocked: Box[] = []
  for (const other of (stage.closest('.canvas-space') ?? stage).querySelectorAll(
    '.board-label, .float, .reference-tools, .table-tools, .ruler-corner',
  )) {
    const r = other.getBoundingClientRect()
    if (r.width && r.height && r.bottom >= root.top && r.top <= root.bottom)
      blocked.push({ x: r.left - root.left, y: r.top - root.top, w: r.width, h: r.height })
  }
  // Some grips sit beyond the printed bounds (e.g. adding a branch
  // above an atom). Measure one SVG group, even for dense data series.
  if (!manual)
    for (const group of stage.querySelectorAll('.object-grips,.mc-gizmos')) {
      const r = group.getBoundingClientRect()
      if (!r.width || !r.height) continue
      const x = Math.min(frame.x, r.left - root.left),
        y = Math.min(frame.y, r.top - root.top)
      frame = {
        x,
        y,
        w: Math.max(frame.x + frame.w, r.right - root.left) - x,
        h: Math.max(frame.y + frame.h, r.bottom - root.top) - y,
      }
    }
  const xs = new Set([start.x]),
    ys = new Set([start.y])
  const area = (x: number, y: number) => blocked.reduce((sum, q) => sum + overlap({ x, y, w, h }, q), 0)
  if (area(start.x, start.y) === 0 && (manual || !overlap({ ...start, w, h }, frame))) return start
  for (const b of [...blocked, frame]) {
    xs.add(clamp(Math.floor(b.x - w - gap), freeW))
    xs.add(clamp(Math.ceil(b.x + b.w + gap), freeW))
    ys.add(clamp(Math.floor(b.y - h - gap), freeH))
    ys.add(clamp(Math.ceil(b.y + b.h + gap), freeH))
  }
  let best = start,
    score = Infinity
  for (const x of xs)
    for (const y of ys) {
      const covered = manual ? 0 : overlap({ x, y, w, h }, frame)
      const penalty = area(x, y) * 5000 + covered + Math.hypot(x - origin.x, y - origin.y)
      if (penalty < score) {
        best = { x, y }
        score = penalty
      }
    }
  return best
}
