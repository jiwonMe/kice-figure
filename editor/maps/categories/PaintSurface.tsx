import {
  memo,
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type CSSProperties,
} from 'react'
import { insidePaintOutline } from '../../../src/maps/categories/shapes'
import { koreaPaths } from '../../../src/maps/korea-geography'
import { worldPaths } from '../../../src/maps/world-map'
import { districtMap } from '../../../src/maps/district-view'
import { lensMap } from '../../../src/maps/lens/geometry'
import { detailMap } from '../../../src/maps/world-enlargement'
import { onGlobe } from '../../../src/maps/world-projection'
import { cornerOf } from '../../../src/maps/enlargement-frame'
import type { MapPoint } from '../../../src/maps/map-edit'
import type { MapObject } from '../../../src/maps/map-places'
import type { Studio } from '../useMapStudio'
import type { PaintShape, RegionHit } from './useMapPaint'

type Region = MapPoint & { id: string; d: string }
type Plane = MapPoint & { width: number; height: number; paths: Region[]; radius?: number; district?: boolean }
type Stroke = {
  kind: PaintShape
  erase: boolean
  hover: boolean
  pointer?: number
  last: MapPoint
  points: MapPoint[]
  cursor: MapPoint
  hits: Map<string, RegionHit>
  group: string
}
function planes(m: MapObject, paths: Region[]): Plane[] {
  const result: Plane[] = [{ x: 0, y: 0, width: m.width, height: m.height, paths }]
  if (m.type === 'koreaMap') {
    if (m.districtView) {
      const view = districtMap(m, m.districtView)
      result.push({ ...view, district: true, paths: koreaPaths(view) })
    }
    for (const q of m.lenses ?? []) {
      const view = lensMap(m, q)
      result.push({ ...view, x: q.x - q.radius, y: q.y - q.radius, radius: q.radius, paths: koreaPaths(view) })
    }
  } else
    for (const q of m.enlargements ?? []) {
      if (!onGlobe(m, q.lon, q.lat)) continue
      const view = detailMap(m, q)
      result.push({
        x: q.x,
        y: q.y,
        width: q.width,
        height: q.height,
        radius: cornerOf(q),
        paths: worldPaths(view),
      })
    }
  return result
}
const uid = (id: string, district = false) => (district ? 'district:' : '') + id
function at(hit: Element | null, root: SVGGElement): RegionHit | undefined {
  const el = hit?.closest<SVGElement>('[data-paint-id]')
  if (!el?.dataset.paintId || !root.contains(el)) return
  return { id: el.dataset.paintId, district: el.dataset.ms === 'district' }
}
function outline(g: Stroke, end = false) {
  if (g.kind === 'polygon') return end ? g.points : [...g.points, g.cursor]
  return [g.points[0], g.cursor]
}
function maskContains(f: Plane, p: MapPoint) {
  const r = f.radius ?? 0
  const x = Math.max(0, Math.abs(p.x - f.x - f.width / 2) - f.width / 2 + r)
  const y = Math.max(0, Math.abs(p.y - f.y - f.height / 2) - f.height / 2 + r)
  return x * x + y * y <= r * r
}
function shapeHits(layers: Plane[], g: Stroke, end = false) {
  const hits = new Map<string, RegionHit>()
  if (g.kind === 'free') return g.hits
  const poly = outline(g, end)
  for (const [i, layer] of layers.entries())
    for (const p of layer.paths) {
      const pos = { x: p.x + layer.x, y: p.y + layer.y }
      if (!maskContains(layer, pos) || !insidePaintOutline(g.kind, poly, pos)) continue
      if (layers.some((s, j) => j > i && maskContains(s, pos))) continue
      hits.set(uid(p.id, layer.district), { id: p.id, district: layer.district })
    }
  return hits
}

const Target = memo(function Target({
  d,
  id,
  district,
  selected,
  locked,
  hit,
}: {
  d: string
  id: string
  district?: boolean
  locked: boolean
  selected: boolean
  hit: boolean
}) {
  return (
    <path
      className="ms-zone"
      data-ms={district ? 'district' : 'region'}
      data-key={id}
      data-region-id={district ? undefined : id}
      data-paint-id={id}
      data-protected={locked || undefined}
      data-active={selected || undefined}
      data-stroke={hit || undefined}
      d={d}
      vectorEffect="non-scaling-stroke"
    />
  )
})

function Outline({ g, u }: { g: Stroke; u: number }) {
  const a = g.points[0],
    b = g.cursor
  const x = Math.min(a.x, b.x),
    y = Math.min(a.y, b.y),
    w = Math.abs(b.x - a.x),
    h = Math.abs(b.y - a.y)
  const attrs = { className: 'ms-marquee', vectorEffect: 'non-scaling-stroke' }
  if (g.kind === 'rect') return <rect x={x} y={y} width={w} height={h} {...attrs} />
  if (g.kind === 'ellipse') return <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} {...attrs} />
  if (g.kind === 'polygon')
    return (
      <>
        <polygon
          points={outline(g)
            .map((q) => q.x + ',' + q.y)
            .join(' ')}
          {...attrs}
        />
        {g.points.map((q, i) => (
          <circle data-vertex={i ? 'node' : 'first'} key={i} cx={q.x} cy={q.y} r={(i ? 3.6 : 5) * u} />
        ))}
      </>
    )
  return null
}
const pos = (e: PointerEvent<SVGGElement>) => ({ x: e.clientX, y: e.clientY })
function point(e: PointerEvent<SVGGElement>) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse())
  return { x: p.x, y: p.y }
}

export function PaintSurface({ s, u }: { s: Studio; u: number }) {
  const p = s.paint,
    root = useRef<SVGGElement>(null),
    prefix = useId()
  const layers = useMemo(() => planes(s.m, s.paths), [s.m, s.paths])
  const gesture = useRef<Stroke | undefined>(undefined)
  const [, refresh] = useState(0)
  const selected = new Set(s.ids)
  const g = gesture.current
  const erase = g?.erase ?? p.action === 'erase'
  function clear() {
    const el = root.current,
      id = gesture.current?.pointer
    if (el && id != null && el.hasPointerCapture(id)) el.releasePointerCapture(id)
    gesture.current = undefined
    s.cancelDrag.current = null
    refresh((x) => x + 1)
  }
  function finish() {
    const q = gesture.current
    if (!q) return
    if (q.kind === 'polygon' && q.points.length < 3) {
      s.notify('세 점 이상 찍어 주세요.')
      return
    }
    const hits = shapeHits(layers, q, true)
    clear()
    if (hits.size) p.assign([...hits.values()], q.erase, q.group)
    else if (q.kind !== 'free') s.notify('선택 범위 안에 지역 중심점이 없습니다.')
  }
  const key = useEffectEvent((e: KeyboardEvent) => {
    const q = gesture.current
    if (!q) return
    if (e.type === 'keyup') {
      if (q.hover && !(e.metaKey || e.ctrlKey)) finish()
      return
    }
    if (e.key === 'Escape' || (q.kind === 'polygon' && ['Enter', 'Backspace', 'Delete'].includes(e.key))) {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Enter') finish()
      else if (e.key === 'Escape' || q.points.length === 1) clear()
      else {
        q.points.pop()
        q.hits = shapeHits(layers, q)
        refresh((n) => n + 1)
      }
    }
  })
  useEffect(() => {
    const run = (e: KeyboardEvent) => key(e)
    window.addEventListener('keydown', run, true)
    window.addEventListener('keyup', run, true)
    return () => {
      window.removeEventListener('keydown', run, true)
      window.removeEventListener('keyup', run, true)
      if (gesture.current) s.cancelDrag.current = null
    }
  }, [s.cancelDrag])
  useEffect(() => {
    if (gesture.current) clear()
  }, [p.shape, p.action, p.active.id, s.m])
  function collect(q: Stroke, a: MapPoint, el: SVGGElement) {
    const n = Math.max(1, Math.min(160, Math.ceil(Math.hypot(a.x - q.last.x, a.y - q.last.y) / 3)))
    const count = q.hits.size
    for (let j = 1; j <= n; j++) {
      const x = q.last.x + ((a.x - q.last.x) * j) / n,
        y = q.last.y + ((a.y - q.last.y) * j) / n
      const hit = at(document.elementFromPoint(x, y), el)
      if (hit) q.hits.set(uid(hit.id, hit.district), hit)
    }
    q.last = a
    if (count !== q.hits.size) refresh((x) => x + 1)
  }
  function start(e: PointerEvent<SVGGElement>, hover = false) {
    const a = point(e)
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.ownerSVGElement?.focus({ preventScroll: true })
    const hit = at(e.target as Element, e.currentTarget)
    if (p.action === 'sample') {
      if (hit) p.sample(hit)
      return
    }
    const last = gesture.current
    if (last?.kind === 'polygon') {
      if (last.points.length >= 3 && Math.hypot(a.x - last.points[0].x, a.y - last.points[0].y) < 8 * u) finish()
      else {
        last.points.push(a)
        last.cursor = a
        last.hits = shapeHits(layers, last)
        refresh((n) => n + 1)
      }
      return
    }
    if (last) return
    const q: Stroke = {
      kind: p.shape,
      group: p.active.id,
      hover,
      erase: e.shiftKey || p.action === 'erase',
      points: [a],
      cursor: a,
      last: pos(e),
      hits: new Map(),
    }
    gesture.current = q
    s.cancelDrag.current = clear
    if (!hover && q.kind !== 'polygon') {
      q.pointer = e.pointerId
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (q.kind === 'free') collect(q, pos(e), e.currentTarget)
    refresh((n) => n + 1)
  }
  function move(e: PointerEvent<SVGGElement>) {
    const q = gesture.current
    if (!q) {
      if (!e.buttons && (e.ctrlKey || e.metaKey) && p.action !== 'sample' && p.shape === 'free') start(e, true)
      return
    }
    if (q.pointer != null && q.pointer !== e.pointerId) return
    e.stopPropagation()
    if (q.kind === 'free') collect(q, pos(e), e.currentTarget)
    else {
      q.cursor = point(e)
      q.hits = shapeHits(layers, q)
      refresh((n) => n + 1)
    }
  }
  return (
    <g
      ref={root}
      className="mp-surface"
      data-mode={erase ? 'erase' : p.action}
      style={{ '--mp-color': p.active.fill } as CSSProperties}
      onPointerDown={(e) => {
        if (e.button === 0 && e.isPrimary) start(e)
      }}
      onPointerMove={move}
      onPointerUp={(e) => {
        if (gesture.current?.pointer === e.pointerId) {
          move(e)
          finish()
        }
      }}
      onPointerCancel={() => {
        if (gesture.current) clear()
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        if (gesture.current?.kind === 'polygon') {
          e.preventDefault()
          e.stopPropagation()
          finish()
        }
      }}
    >
      {layers.map(({ x, y, width, height, radius, district, paths }, i) => {
        const id = prefix + '-map-' + i
        const box = <rect width={width} height={height} rx={radius} />
        return (
          <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
            <defs>
              <clipPath id={id}>{box}</clipPath>
            </defs>
            <g clipPath={'url(#' + id + ')'}>
              <rect width={width} height={height} rx={radius} fill="transparent" />
              {paths.map((a) => (
                <Target
                  key={a.id}
                  id={a.id}
                  d={a.d}
                  district={district}
                  hit={!!g?.hits.has(uid(a.id, district))}
                  locked={p.protectedArea({ id: a.id, district })}
                  selected={district ? s.districts.includes(a.id) : selected.has(a.id)}
                />
              ))}
            </g>
          </g>
        )
      })}
      {g && (
        <g pointerEvents="none">
          <Outline g={g} u={u} />
        </g>
      )}
    </g>
  )
}
