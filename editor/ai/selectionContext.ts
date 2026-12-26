import { t } from '../../src/i18n/index'
import {pointSelection} from '../../src/maps/pin-selection'
import {zoneIndices} from '../../src/maps/zones/edit'
import {zonePartOf,zoneSelectionOf} from '../../src/maps/zones/parts'
import {routePartOf} from '../../src/maps/routes/parts'
import type {MapObject} from '../../src/maps/map-places'
import {routeStripPart} from '../../src/diagrams/route-strip/edit'
import type {RouteStripMark} from '../../src/diagrams/route-strip/types'
import {profileSelection} from '../../src/assistant/profile'
import {profilePart} from '../../src/earth/profile/parts'
import type {TerrainProfileMark} from '../../src/earth/profile/types'
import {sourceState} from '../../src/assistant/seismic'
import { seismicPath, type Plate as SeismicPlate } from '../../src/earth/seismic/parts'
import { gridPart } from '../../src/maps/grid/edit'
import type { GridMapMark } from '../../src/maps/grid/types'
import { isolinePart } from '../../src/earth/isoline/edit'
import type { IsolineMapMark } from '../../src/earth/isoline/types'
import type { MathGrip } from '../../src/assistant/math-controls'
import { coordinates } from '../../src/math/coordinates'
import { peekMath } from '../math/math-runtime'
import { readSource } from '../../src/math/source'
import type { MathDiagramMark } from '../../src/math/types'
import { containsLayer, layerLocks, lockOwner, hiddenLayer } from '../../src/workspace/layer-selection'
import { unionBounds, type LayerBox } from '../../src/workspace/layer-geometry'
import { partBounds } from '../../src/circuits/circuit-palette'
import { rangePoints } from '../../src/circuits/circuit-edit'
import type { CircuitMark } from '../../src/circuits/circuit-types'
import { label, markPath, node, round, type RecordNode } from '../model'
import { layerIds, partIds, gripBox, resolveParts, type PartPick } from '../canvas/selection'
import { gizmo, type Handle } from '../canvas/gizmo'
import { layerBounds, measureClippedArt } from '../canvas/SelectionOverlay'
import type { Frame } from '../workspace/useDocuments'

const readable = (s: string) =>
  String(s ?? '')
    .replace(/data:[^,]*;base64,\S+/gi, '[image]')
    .slice(0, 90)
function layerName(frame: Frame, id: string) {
  return readable(label(node(frame.doc, id), Number(id.split('.').at(-1))))
}
export function currentSelection(frame: Frame, mathIds: string[] = [], preferred?: ReadonlyMap<string, string>) {
  const ids = layerIds(frame).filter((id) => node(frame.doc, id) && !hiddenLayer(id, frame.hidden))
  if (!ids.length) return
  const locks = layerLocks(frame.doc)
  const editable = ids.filter((id) => !lockOwner(id, locks))
  const parts = partIds(frame)
  const names = ids.map((id) => layerName(frame, id))
  const mark = ids.length === 1 && node(frame.doc, ids[0])
  const sheet = mark && mark.type === 'mathDiagram' && mathIds.length ? readSource(mark.dsl) : undefined
  const math = sheet ? mathIds.filter((id) => sheet.byId.has(id)).slice(0, 32) : []
  const single = math.length
    ? math.join(', ')
    : frame.focusWire
      ? t('도선 구간')
      : parts.length > 1
        ? t('{0}개 요소', parts.length)
        : parts[0]?.label || parts[0]?.focus
  const caption =
    ids.length > 1 ? t('{0}개 레이어', ids.length) : single ? names[0] + ' · ' + readable(single) : names[0]
  const drives = new Map<string, string>()
  for (const id of math) {
    const name = preferred?.get(id)
    if (name) drives.set(id, name)
  }
  return {
    ids,
    editable,
    names,
    caption,
    math,
    drives,
    key: JSON.stringify([ids, parts, frame.focusWire, math, [...drives]]),
  }
}
export type CurrentSelection = NonNullable<ReturnType<typeof currentSelection>>
function component(m: RecordNode, key: string) {
  const [field, value, child] = key.replace(/^:+/, '').split(':')
  if(m.type==='koreaMap'||m.type==='worldMap'){
    const pins=pointSelection(m as MapObject,[key])
    if(pins)return '/pins/'+pins[0]
    const area=zonePartOf(m as MapObject,key)
    if(area)return '/zones/'+area.zone+(area.point==null?'':'/vertices/'+area.point)
    const p=routePartOf(m as MapObject,key)
    if(p)return '/routes/'+p.route+(p.site==null?'':'/via/'+(p.site-1))
  }
  if(m.type==='routeStrip'){
    const part=routeStripPart(m as RouteStripMark,key)
    if(part)return '/'+part.path.join('/')
  }
  if(m.type==='terrainProfile'){
    const part=profilePart(m as TerrainProfileMark,key)
    if(part)return '/'+part.path.join('/')
  }
  if (m.type==='seismicMap'||m.type==='seismicSection') {
    const path=seismicPath(m as SeismicPlate,key)
    if(path)return '/'+path.join('/')
  }
  if (m.type==='gridMap') {
    const q=gridPart(m as GridMapMark,key)
    if(q){
      const path='/panels/'+q.i
      switch(q.kind){
        case 'scale': return '/scale'
        case 'road': return '/road'
        case 'target': return '/targets/'+q.j
        case 'cell': return path
        case 'dot': return path+'/dots/'+q.j
        case 'panel': return path
        case 'knot': return path+'/contours/'+q.j+'/knots/'+q.k
        case 'label': case 'line': return path+'/contours/'+q.j
      }
    }
  }
  if (m.type === 'isolineMap') {
    const part = isolinePart(m as IsolineMapMark, key)
    if (part?.kind === 'isoArea') return '/areas/' + part.i
    if (part?.kind === 'isoSite') return '/stations/' + part.i
    if (part?.kind === 'isoNorth') return '/north'
    if (part?.kind === 'isoScale') return '/scaleBar'
    if (part && 'q' in part) {
      const line = '/lines/' + part.i
      return part.kind === 'isoNode' ? line + '/knots/' + part.j : line
    }
  }
  if (field === 'knots' && m.shapes?.[value]?.knots?.[child]) return '/shapes/' + value + '/knots/' + child
  if (m.type === 'circuit') {
    const i = m.components.findIndex((c: RecordNode) => c.id === key)
    if (i !== -1) return '/components/' + i
  }
  const root =
    field === 'annotation'
      ? 'annotations'
      : field === 'contact'
        ? 'horizons'
        : field === 'note' && m.type === 'bitmapPlate'
          ? 'notes'
          : field
  if (!/^[a-zA-Z]\w*$/.test(root) || !Object.hasOwn(m, root)) return
  const list = m[root]
  if (!Array.isArray(list) || !value) return '/' + root
  const index = list.findIndex((v) => v?.id === value)
  if (index !== -1) return '/' + root + '/' + index
  if (/^\d+$/.test(value) && Number(value) < list.length) return '/' + root + '/' + value
}
function fromWire(svg: SVGSVGElement, frame: Frame, parts: PartPick[]) {
  const root = svg.getBoundingClientRect()
  const layer = svg.querySelector<SVGGElement>('[data-layer="' + frame.id + '"] > g')
  const matrix = layer?.getScreenCTM()
  const mark = node(frame.doc, frame.id) as CircuitMark
  if (!matrix) return []
  const ox = matrix.e - root.left,
    oy = matrix.f - root.top
  if (frame.focusWire) {
    const [a, b] = rangePoints(mark, frame.focusWire)
    return [
      { x: ox + Math.min(a.x, b.x), y: oy + Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) },
    ]
  }
  return partBounds(mark)
    .filter((b) => parts.some((q) => q.focus === b.id))
    .map((b) => {
      const angle = (b.angle * Math.PI) / 180
      const w = Math.abs(Math.cos(angle)) * b.rx + Math.abs(Math.sin(angle)) * b.ry
      const h = Math.abs(Math.cos(angle)) * b.ry + Math.abs(Math.sin(angle)) * b.rx
      return { x: b.x + ox - w, y: b.y + oy - h, w: w * 2, h: h * 2 }
    })
}
const finite = (box: LayerBox) => Object.values(box).every(Number.isFinite)
const bounds = (box?: LayerBox) =>
  box && finite(box) ? { x: round(box.x), y: round(box.y), width: round(box.w), height: round(box.h) } : undefined
function outline(h: Handle): LayerBox {
  const b = gripBox(h)
  return { x: b.w ? b.x : h.x - 5, y: b.h ? b.y : h.y - 5, w: b.w || 10, h: b.h || 10 }
}
function inspect(svg: SVGSVGElement, frame: Frame, selected: CurrentSelection, mathControls?: MathGrip[]) {
  const { doc, drawing } = frame
  const boxes = layerBounds(doc, svg, 1)
  const regions: LayerBox[] = []
  const references: LayerBox[] = []
  const layers = selected.ids.map((id, i) => {
    const path = '/' + markPath(id).join('/')
    const m = node(doc, id)
    const details = {
      path,
      name: selected.names[i],
      type: m.type,
      locked: !selected.editable.includes(id),
      bounds: bounds(boxes.get(id)),
    }
    const picks = id === frame.id ? partIds(frame) : []
    const wire = id === frame.id ? frame.focusWire : undefined
    let handles: Handle[] = [],
      focusBoxes: LayerBox[] = []
    if (wire || picks.length) {
      try {
        if (m.type === 'circuit') focusBoxes = fromWire(svg, frame, picks)
        else {
          const all = gizmo(
            doc,
            id,
            drawing,
            svg,
            1,
            picks.map((p) => p.focus),
          ).handles
          handles = resolveParts(all, picks)
          focusBoxes = handles.map((h) => {
            const group = all.filter((s) => s.focus === h.focus)
            if(h.focus?.startsWith('road:')){
              const prefix='via:'+h.focus.slice(5)+':'
              const positions=all.filter(g=>g.focus?.startsWith(prefix))
              if(positions.length)return unionBounds([outline(h),...positions.map(outline)])
            }
            if (group.length < 2 || h.focus?.startsWith('knots:')) return outline(h)
            const box = gripBox(h)
            return box.w && box.h ? box : unionBounds(group.map(outline))
          })
        }
      } catch {
        /* The layer box remains available for specialized, non-geometric handles. */
      }
    }
    if (selected.math.length && m.type === 'mathDiagram') {
      const out = peekMath(m as MathDiagramMark)
      const inspection = out?.inspection
      const b = boxes.get(id)
      if (inspection && b) {
        if (inspection.frame && out) {
          const view = coordinates(inspection.frame, out.scene)
          for (const grip of mathControls ?? []) {
            for (const site of grip.location?.options ?? []) {
              const p = view.canvas({ x: site.world[0], y: site.world[1] })
              references.push({ x: b.x + p.x - 6, y: b.y + p.y - 6, w: 12, h: 12 })
            }
          }
        }
        const targets = new Set([...selected.math, ...(mathControls ?? []).flatMap((m) => m.endpoints ?? [])])
        // A ratio cannot be judged from one magnified endpoint. Keep the
        // comparison geometry in view without marking it as selected.
        const anchors = new Set(
          (mathControls ?? []).flatMap((m) => [...(m.held ?? []), ...(m.relations?.flatMap((r) => r.points) ?? [])]),
        )
        for (const key of new Set([...targets, ...anchors])) {
          const target = targets.has(key) ? focusBoxes : references
          const point = inspection.points[key] ?? inspection.seeds?.[key],
            label = inspection.labels[key]
          if (point) target.push({ x: b.x + point.x - 6, y: b.y + point.y - 6, w: 12, h: 12 })
          if (label) target.push({ x: b.x + label.x, y: b.y + label.y, w: label.width, h: label.height })
        }
      }
    }
    const area = focusBoxes.filter(finite)
    if (area.length) regions.push(...area)
    else if (boxes.has(id)) regions.push(boxes.get(id)!)
    const parts = picks.map((q) => {
      const handle = handles.find((h) => h.focus === q.focus)
      const ref = component(m, q.focus)
      const area=m.type==='koreaMap'||m.type==='worldMap'?zonePartOf(m as MapObject,q.focus):undefined
      const road=m.type==='koreaMap'||m.type==='worldMap'?routePartOf(m as MapObject,q.focus):undefined
      const index=m.type==='koreaMap'||m.type==='worldMap'?pointSelection(m as MapObject,[q.focus])?.[0]:undefined
      const pin=index==null?undefined:(m as MapObject).pins?.[index]
      const grid = m.type==='gridMap'?gridPart(m as GridMapMark,q.focus):undefined
      return {
        ...(pin?{pin:{index,lon:pin.lon,lat:pin.lat,label:pin.label,symbol:pin.symbol??'dot',radius:pin.radius??5,area:pin.area,coreRatio:pin.coreRatio}}:{}),
        ...(area?{zone:{
          index:area.zone,vertexCount:area.row.vertices.length,mode:area.row.mode??'curve',clip:area.row.clip??'land',
          pattern:area.row.pattern?.kind,vertex:area.point==null?undefined:area.row.vertices[area.point],
        }}:{}),
        ...(road?{route:{from:road.r.from,to:road.r.to,viaCount:road.r.via?.length??0,boundary:road.r.boundary,track:road.r.track??t('단선'),site:road.site!=null?road.r.via?.[road.site-1]:undefined}}:{}),
        ...(m.type==='terrainProfile'?{profile:profileSelection(m as TerrainProfileMark,q.focus)}:{}),
        ...(grid?.kind==='cell'?{cell:{
          panel:grid.i,row:grid.r,column:grid.c,
          value:m.panels[grid.i].values?.[grid.r]?.[grid.c]??'',
          fill:m.panels[grid.i].fills?.[grid.r]?.[grid.c]??'',
        }}:{}),
        focus: readable(q.focus),
        label: readable(q.label ?? handle?.label ?? ''),
        kind: q.kind ?? handle?.visual?.kind,
        path: ref ? path + ref : undefined,
        point: handle ? [round(handle.x), round(handle.y)] : undefined,
      }
    })
    // A long Shift selection would be truncated to just the first point by
    // the generic focus limit. Send the full set of zero-based indices.
    const zoneGroup = parts.length>12 && (m.type==='koreaMap'||m.type==='worldMap')
      ? zoneSelectionOf(m as MapObject,picks.map(p=>p.focus)) : undefined
    return {
      ...details,
      ...(zoneGroup ? {mapSelection: zoneGroup.points.length
        ? {path:path+'/zones/'+zoneGroup.zone+'/vertices',selectedIndices:zoneGroup.points}
        : {path:path+'/zones',selectedIndices:zoneIndices(zoneGroup)}}:{}),
      ...(m.type==='seismicMap'||m.type==='seismicSection'?{source:sourceState(m as SeismicPlate),sourceEditPath:path+'/source'}:{}),
      ...(selected.math.length ? { mathObjectIds: selected.math, editPath: path + '/dsl', mathControls } : {}),
      ...(parts.length ? { parts:zoneGroup ? [parts[0],parts.at(-1)!] : parts } : {}),
      wire,
    }
  })
  const onPaper = (b: LayerBox) =>
    finite(b) && b.x < drawing.width && b.y < drawing.height && b.x + b.w >= 0 && b.y + b.h >= 0
  const boxesOnPaper = regions.filter(onPaper)
  const all = boxesOnPaper.length ? unionBounds(boxesOnPaper) : undefined
  const summary = {
    artboard: { width: drawing.width, height: drawing.height },
    selectionBounds: bounds(all),
    selectedLayers: layers.length,
    layers,
  }
  let info = JSON.stringify(summary)
  if (info.length > 15500)
    info = JSON.stringify({
      ...summary,
      layers: layers.slice(0, 26).map((l) => ({ ...l, parts: l.parts?.slice(0, 1) })),
      partial: true,
    })
  if (info.length > 15500)
    info = JSON.stringify({ ...summary, layers: layers.slice(0, 32).map((l) => l.path), partial: true })
  const framing = all && references.length ? unionBounds([all, ...references.filter(onPaper)]) : all
  return { info, boxes: boxesOnPaper, all, framing }
}
export function locateSelection(
  svg: SVGSVGElement,
  frame: Frame,
  selected: CurrentSelection,
  mathControls?: MathGrip[],
) {
  let region: ReturnType<typeof inspect> | undefined
  measureClippedArt(svg, () => {
    region = inspect(svg, frame, selected, mathControls)
  })
  return region!
}

/** Produce a separate annotated crop. The original print and model review
 * image always remain free of editor chrome and focus overlays. */
export function focusCrop(svg: SVGSVGElement, area: ReturnType<typeof inspect>, frame: Frame, artwork?: string[]) {
  const box = artwork ? area.all : area.framing
  if (!box) return
  const span = Math.max(box.w, box.h)
  const pad = artwork ? Math.max(5, Math.min(24, span * 0.075)) : Math.max(42, Math.min(72, span * 0.18))
  const x = Math.max(0, box.x - pad),
    y = Math.max(0, box.y - pad)
  const w = Math.min(frame.drawing.width, box.x + box.w + pad) - x
  const h = Math.min(frame.drawing.height, box.y + box.h + pad) - y
  if (w <= 0 || h <= 0) return
  const clone = svg.cloneNode(true) as SVGSVGElement
  const largest = Math.max(w, h)
  const scale = Math.min(8, (artwork ? 1200 : 820) / largest)
  clone.setAttribute('viewBox', [x, y, w, h].join(' '))
  clone.setAttribute('width', String(Math.ceil(w * scale)))
  clone.setAttribute('height', String(Math.ceil(h * scale)))
  if (artwork) {
    // Keep parent transforms and clipping paths, but leave other layers and
    // the violet focus overlay out of the user's illustration.
    for (const el of clone.querySelectorAll<SVGGElement>('[data-layer]')) {
      const id = el.dataset.layer!
      if (!artwork.some((k) => containsLayer(k, id) || containsLayer(id, k))) el.remove()
    }
    for (const el of clone.querySelectorAll('.role-title, .role-legend, .role-axis')) {
      if (!el.closest('[data-layer]')) el.remove()
    }
    return clone
  }
  const line = Math.max(0.4, largest / 470)
  for (const b of area.boxes.slice(0, 80)) {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    const inset = 2 * line
    const left = Math.max(line, b.x - inset),
      top = Math.max(line, b.y - inset)
    const width = Math.min(frame.drawing.width - line, b.x + b.w + inset) - left,
      height = Math.min(frame.drawing.height - line, b.y + b.h + inset) - top
    const attrs = {
      x: left,
      y: top,
      width: Math.max(2 * line, width),
      height: Math.max(2 * line, height),
      fill: 'none',
      stroke: '#9148ff',
      'stroke-width': line,
    }
    for (const [k, v] of Object.entries(attrs)) rect.setAttribute(k, String(v))
    clone.append(rect)
  }
  return clone
}
