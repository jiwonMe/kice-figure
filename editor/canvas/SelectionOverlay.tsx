import { t as tr } from '../../src/i18n/index'
import { node, parent, type Document } from '../model'
import { scienceKind } from '../science-catalog'
import { canUngroup, includesLayer, orderedLayers } from '../../src/workspace/layer-selection'
import { edgeDistances, insideMarquee, unionBounds, type LayerBox, type LayerBounds } from '../../src/workspace/layer-geometry'
import type { Handle } from './gizmo'
import { Badge, formatSize } from './GripPrimitives'
import { gripBox, pickHandle, resolveParts, type PartPick } from './selection'

// Browser getBBox() includes invisible texture strokes beyond a clip path.
// Use the path used for clipping while measuring the scene, never in exports.
export function measureClippedArt(svg: SVGSVGElement, measure: () => void, root: SVGElement = svg) {
  const restore: Array<() => void> = []
  try {
    for (const group of root.querySelectorAll<SVGGElement>('g.mark-group[clip-path]')) {
      const id = /^url\(#([^)]+)\)$/.exec(group.getAttribute('clip-path') ?? '')?.[1]
      const clip = id && svg.getElementById(id)
      if (
        !clip ||
        clip.localName !== 'clipPath' ||
        clip.childElementCount !== 1 ||
        group.hasAttribute('data-layer') ||
        group.querySelector('[data-layer]')
      )
        continue
      const shape = clip.firstElementChild
      if (shape?.localName !== 'path' || !group.querySelector(':scope > g > g > g.mark-path')) continue
      const copy = shape.cloneNode(false) as SVGPathElement
      const transform = group.getAttribute('transform')
      if (transform) copy.setAttribute('transform', transform)
      group.replaceWith(copy)
      restore.push(() => copy.replaceWith(group))
    }
    measure()
  } finally {
    for (const fn of restore.reverse()) fn()
  }
}

/** Read each rendered layer once, even when it lowered to several Vega marks. */
export function layerBounds(doc: Document, svg: SVGSVGElement, z: number, selected?: Set<string>): LayerBounds {
  const base = svg.getBoundingClientRect(),
    bounds: LayerBounds = new Map(),
    inverse = svg.getScreenCTM()?.inverse()
  for (const el of svg.querySelectorAll<SVGGElement>('[data-layer]')) {
    if (selected && !selected.has(el.dataset.layer!)) continue
    if (el.closest('[display="none"]') || !el.getClientRects().length) continue
    const id = el.getAttribute('data-layer')!,
      mark = node(doc, id)
    if (!mark) continue
    const group = mark.type === 'group' || scienceKind(mark.type)
    const ink = group ? el.querySelector<SVGGElement>(':scope > g > g') : undefined
    const item = ink ?? el,
      ctm = item.getScreenCTM()
    let b: LayerBox
    if (inverse && ctm) {
      // Do arithmetic in SVG units. Fractional CSS sizing makes a screen-pixel
      // conversion leave visibly aligned values slightly different in JSON.
      const t = inverse.multiply(ctm),
        r = item.getBBox()
      const x = t.a * r.x + t.c * r.y + t.e,
        y = t.b * r.x + t.d * r.y + t.f
      b = {
        x: x + Math.min(0, t.a * r.width) + Math.min(0, t.c * r.height),
        y: y + Math.min(0, t.b * r.width) + Math.min(0, t.d * r.height),
        w: Math.abs(t.a * r.width) + Math.abs(t.c * r.height),
        h: Math.abs(t.b * r.width) + Math.abs(t.d * r.height),
      }
    } else {
      const r = item.getBoundingClientRect()
      b = { x: (r.left - base.left) / z, y: (r.top - base.top) / z, w: r.width / z, h: r.height / z }
    }
    if (!Number.isFinite(b.x + b.y + b.w + b.h) || (!b.w && !b.h)) continue
    bounds.set(id, bounds.has(id) ? unionBounds([bounds.get(id)!, b]) : b)
  }
  return bounds
}

export function underPointer(svg: SVGSVGElement, x: number, y: number) {
  const keys = new Set<string>()
  for (const el of document.elementsFromPoint(x, y)) {
    if (!svg.contains(el)) continue
    let key = el.closest('[data-layer]')?.getAttribute('data-layer') ?? ''
    while (key) {
      keys.add(key)
      key = parent(key)
    }
  }
  return [...keys]
}

export function pickLayer(doc: Document, picked: string, selected: string[], deep = false) {
  if (deep || !picked.includes('.')) return picked
  for (let scope = parent(picked); scope; scope = parent(scope)) {
    if (selected.some((id) => id.startsWith(scope + '.'))) break
    if (canUngroup(node(doc, scope))) picked = scope
  }
  return picked
}

export type Marquee = {
  rect: LayerBox
  ids: string[]
  parts?: PartPick[]
  boxes?: LayerBox[]
  copy?: { dx: number; dy: number }
}

export function partMarquee(
  handles: Handle[],
  selected: PartPick[],
  add: boolean,
  contain: boolean,
  rect: LayerBox,
): Marquee | undefined {
  const kind = resolveParts(handles, selected).at(-1)?.visual?.kind
  if (!kind) return
  // A map uses the same glyph family for pins, layer outlines, and vertices.
  // A box dragged in vertex mode must stay on the active path.
  const focus = selected.at(-1)?.focus
  const scope = kind === 'mapGrip' && focus && /^(zone|zonePoint|via|road):(\d+)/.exec(focus)
  const prefix = scope && (scope[1] === 'zone' || scope[1] === 'zonePoint' ? 'zonePoint:' : 'via:') + scope[2] + ':'
  const matches = (key:string) => !prefix || key.startsWith(prefix)
  const next = new Map((add ? selected : []).filter(p=>matches(p.focus)).map((p) => [p.focus, p]))
  const seen = new Set<string>()
  for (const h of handles) {
    if (!h.focus || !matches(h.focus) || h.visual?.kind !== kind || h.linkDrop || seen.has(h.focus)) continue
    if (h.showFor && !h.showFor.some((f) => selected.some((q) => q.focus === f))) continue
    if (!insideMarquee(gripBox(h), rect, contain)) continue
    seen.add(h.focus)
    if (next.has(h.focus)) next.delete(h.focus)
    else next.set(h.focus, pickHandle(h))
  }
  const parts = [...next.values()]
  return { rect, ids: [], parts, boxes: resolveParts(handles, parts).map(gripBox) }
}
export function marquee(
  bounds: LayerBounds,
  x: number,
  y: number,
  dx: number,
  dy: number,
  prev: string[],
  deep: boolean,
  contain: boolean,
): Marquee {
  const rect = { x: Math.min(x, x + dx), y: Math.min(y, y + dy), w: Math.abs(dx), h: Math.abs(dy) }
  const branches = deep && new Set(Array.from(bounds.keys(), parent))
  const hits: string[] = []
  // Top-level layers (or leaf layers for a deep selection) are unique.
  // Toggle existing picks once instead of copying all previous hits per box.
  const remaining = prev.length ? new Set(prev) : undefined
  for (const [id, box] of bounds) {
    if (!id || (branches ? branches.has(id) : id.includes('.'))) continue
    if (insideMarquee(box, rect, contain) && !remaining?.delete(id)) hits.push(id)
  }
  return { rect, ids: remaining ? orderedLayers([...remaining, ...hits]) : deep ? orderedLayers(hits) : hits }
}

export function selectionTargets(bounds: LayerBounds, keys: string[]) {
  const boxes = keys.map((k) => bounds.get(k)).filter((b): b is LayerBox => !!b)
  const selected = new Set(keys), ancestors = new Set<string>()
  for (const key of keys) {
    for (let id = parent(key); id; id = parent(id)) ancestors.add(id)
  }
  const peers: LayerBox[] = []
  for (const [id, box] of bounds) {
    if (!ancestors.has(id) && !includesLayer(id, selected)) peers.push(box)
  }
  return { boxes, frame: unionBounds(boxes), peers }
}
function outline(box: LayerBox, z: number, inset: number, css: string) {
  return (
    <rect
      className={css}
      x={box.x * z - inset}
      y={box.y * z - inset}
      width={box.w * z + inset * 2}
      height={box.h * z + inset * 2}
    />
  )
}
// These outlines are visual only. One vector path avoids mounting and
// diffing thousands of SVG groups as the marquee crosses a row of marks.
function layerOutlines(boxes: LayerBox[], z: number, inset: number) {
  let path = ''
  for (const b of boxes) {
    const w = b.w * z + 2 * inset, h = b.h * z + 2 * inset
    path += `M${b.x * z - inset} ${b.y * z - inset}h${w}v${h}h${-w}Z`
  }
  return path ? <path className="multi-outline" d={path} /> : null
}
export function SelectionOverlay({
  bounds,
  ids,
  parts,
  handles,
  z,
  limit,
  draft,
  resize,
}: {
  resize?: React.ReactNode
  bounds: LayerBounds
  ids: string[]
  parts: PartPick[]
  handles: Handle[]
  z: number
  limit: number
  draft?: Marquee
}) {
  if (draft?.copy) {
    const { rect, copy } = draft
    return (
      <g className="copy-preview">
        {outline(rect, z, 1.5, 'multi-outline')}
        <Badge
          x={(rect.x + rect.w / 2) * z}
          y={(rect.y + rect.h) * z + 20}
          limit={limit}
          text={tr('복제   X {0}   Y {1}', formatSize(copy.dx), formatSize(copy.dy))}
        />
      </g>
    )
  }
  if (draft)
    return (
      <>
        {layerOutlines(draft.ids.map(k => bounds.get(k)).filter((b): b is LayerBox => !!b), z, 2)}
        {draft.boxes?.map((b, i) => (
          <g key={i}>
            {b.w || b.h ? (
              outline(b, z, 2, 'multi-outline')
            ) : (
              <circle className="multi-node" cx={b.x * z} cy={b.y * z} r={4} />
            )}
          </g>
        ))}
        {outline(draft.rect, z, 0, 'marquee')}
        <Badge
          x={(draft.rect.x + draft.rect.w) * z + 26}
          y={(draft.rect.y + draft.rect.h) * z + 16}
          text={tr('{0}개', (draft.parts?.length ?? draft.ids.length))}
          limit={limit}
        />
      </>
    )
  const layer = ids.length > 1
  if (!layer && parts.length < 2) return resize ?? null
  const chosen = layer ? [] : resolveParts(handles, parts)
  const boxes = layer ? ids.map((k) => bounds.get(k)).filter((q): q is LayerBox => !!q) : chosen.map(gripBox)
  if (!boxes.length) return null
  const frame = unionBounds(boxes)
  const title =
    tr('{0}개{1}', (layer ? ids.length : parts.length), (layer ? '   ' + formatSize(frame.w) + ' × ' + formatSize(frame.h) : tr(' 요소')))
  return (
    <g className={layer ? 'layer-batch' : 'part-batch'}>
      {layer && outline(frame, z, 4, 'multi-active')}
      {layerOutlines(boxes.filter(b => b.w || b.h), z, 1.5)}
      {boxes.map((b, i) => !b.w && !b.h &&
        <circle key={i} className="multi-node" cx={b.x * z} cy={b.y * z} r={3.75} />)}
      {resize ?? (
        <>
          {outline(frame, z, 4, layer ? 'multi-outline' : 'multi-detail')}
          <Badge x={(frame.x + frame.w / 2) * z} y={(frame.y + frame.h) * z + 22} text={title} limit={limit} />
        </>
      )}
    </g>
  )
}

export function HoverOverlay({
  bounds,
  ids,
  hover,
  measure,
  page,
  z,
}: {
  bounds: LayerBounds
  ids: string[]
  hover?: string
  measure: boolean
  page: LayerBox
  z: number
}) {
  const hovered = hover && !ids.includes(hover) ? bounds.get(hover) : undefined
  const boxes = ids.map((id) => bounds.get(id)).filter((v): v is LayerBox => !!v)
  if (!measure || !boxes.length) return hovered ? outline(hovered, z, 1, 'layer-hover') : null
  const target = hovered ?? page
  return (
    <g className="edge-measures">
      {outline(target, z, 0, 'layer-hover')}
      {edgeDistances(unionBounds(boxes), target).map(({ vertical, start, end, at, guide }, i) => {
        const x = (vertical ? at : start) * z,
          y = (vertical ? start : at) * z,
          x2 = (vertical ? at : end) * z,
          y2 = (vertical ? end : at) * z
        const extra = guide === undefined ? undefined : guide * z
        const gap = Math.abs(start - end)
        const tight = gap * z < 42
        return (
          <g key={i}>
            <line {...{ x1: x, y1: y, x2, y2 }} />
            {extra !== undefined && (
              <line x1={x2} y1={y2} x2={vertical ? extra : x2} y2={vertical ? y2 : extra} strokeDasharray="2 3" />
            )}
            <Badge
              x={(x + x2) / 2 + (tight && vertical ? 25 : 0)}
              y={(y + y2) / 2 - (tight && !vertical ? 15 : 0)}
              text={formatSize(gap)}
            />
          </g>
        )
      })}
    </g>
  )
}
