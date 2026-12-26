import { t } from '../../src/i18n/index'
import {gridCells,paintCells} from '../../src/maps/grid/edit'
import type {GridMapMark} from '../../src/maps/grid/types'
import type { WireRange } from '../../src/circuits/circuit-edit'
import type { FigureMark } from '../../src/types'
import { alignOffsets, type Alignment, type LayerBox } from '../../src/workspace/layer-geometry'
import { selectLayers } from '../../src/workspace/layer-selection'
import type { Handle, Drag } from './gizmo'
import { apply, at, markPath, node, type Change, type Document, type Path, type RecordNode } from '../model'
import { annotationIndex, annotationKey, type ScienceMark } from '../properties/annotation-handles'
import { hasSciencePart, removeSciencePart, scienceHandles } from '../science-handles'
import { scienceKind } from '../science-catalog'

export type PartPick = { focus: string; label?: string; kind?: string }
export type Selection = {
  id: string
  layers?: string[]
  focusWire?: WireRange
  focusPart?: string
  parts?: PartPick[]
}
export function layerIds(state: Selection) {
  return state.layers ?? (state.id ? [state.id] : [])
}
export function partIds(state: Selection): PartPick[] {
  return state.parts ?? (state.focusPart ? [{ focus: state.focusPart }] : [])
}
export function layerSelection(doc: Document, ids: string[]): Selection {
  const keys = selectLayers(doc, ids)
  return { id: keys.at(-1) ?? '', layers: keys.length > 1 ? keys : undefined }
}
export function partSelection(id: string, parts: PartPick[]): Selection {
  return { id, focusPart: parts.at(-1)?.focus, parts: parts.length ? parts : undefined }
}
export const pickHandle = (h: Handle): PartPick => ({ focus: h.focus!, kind: h.visual?.kind, label: h.label })
export function togglePart(state: Selection, h: Handle) {
  const active = partIds(state)
  // The shape itself is the editing scope, not an extra anchor in the Shift selection.
  const parts = h.focus?.startsWith('pin:') ? active.filter(p=>p.focus.startsWith('pin:')) :
    h.focus?.startsWith('zonePoint:') ? active.filter(p=>p.focus.startsWith('zonePoint:'+h.focus!.split(':')[1]+':')) :
    h.focus?.startsWith('zone:') ? active.filter(p=>p.focus.startsWith('zone:')) :
    h.focus?.startsWith('via:') ? active.filter(p=>p.focus.startsWith('via:'+h.focus!.split(':')[1]+':')) :
    h.focus?.startsWith('road:') ? [] :
    h.focus?.startsWith('rs') || h.focus?.startsWith('pf') ? active.filter(p=>p.focus.split(':')[0]===h.focus?.split(':')[0]) :
    h.focus?.startsWith('quake') ? active.filter(p=>p.focus.split(':')[0]===h.focus?.split(':')[0] && /^quake(Site|Rim|Card|Text):/.test(p.focus)) :
    h.visual?.kind==='gridGrip' ? active.filter(p=>p.focus.split(':')[0]===h.focus?.split(':')[0]) :
    h.focus?.startsWith('isoArea:') ? active.filter(p=>p.focus.startsWith('isoArea:')) :
    h.focus?.startsWith('isoNode:') ? active.filter(p=>p.focus.startsWith('isoNode:')) :
    h.focus?.startsWith('iso:') ? active.filter(p=>p.focus.startsWith('iso:')) :
    h.focus?.startsWith('isoSite:') ? active.filter(p=>p.focus.startsWith('isoSite:')) :
    h.focus?.startsWith('isoLabel:') ? active.filter(p=>p.focus.startsWith('isoLabel:')) :
    h.focus?.startsWith('knots:') ? active.filter((p) => p.focus.startsWith('knots:')) : active
  return partSelection(
    state.id,
    parts.some((a) => a.focus === h.focus) ? parts.filter((a) => a.focus !== h.focus) : [...parts, pickHandle(h)],
  )
}
export function resolveParts(handles: Handle[], parts: PartPick[]) {
  const index = new Map<string, Handle[]>()
  for (const h of handles)
    if (h.focus) {
      const group = index.get(h.focus)
      if (group) group.push(h)
      else index.set(h.focus, [h])
    }
  return parts
    .map((q) => {
      const choices = index.get(q.focus) ?? []
      return (
        choices.find((h) => h.label === q.label && h.visual?.kind === q.kind) ??
        choices.find((h) => h.visual?.kind === q.kind) ??
        choices[0]
      )
    })
    .filter((h): h is Handle => !!h)
}
export function partHandles(doc: Document, state: Selection) {
  const mark = node(doc, state.id)
  return state.focusPart && (scienceKind(mark?.type)|| mark?.type==='koreaMap'||mark?.type==='worldMap')
    ? resolveParts(scienceHandles(mark, markPath(state.id), 1, partIds(state).map(p => p.focus)), partIds(state))
    : []
}
export function gripBox(h: Handle): LayerBox {
  const s = h.visual
  const size = (w: number, b: number) => ({ x: h.x - w / 2, y: h.y - b / 2, w, h: b })
  switch (s?.kind) {
    case 'mapGrip': return s.extent ? size(s.extent.w, s.extent.h) : size(0, 0)
    case 'isoArea': return size(s.width,s.height)
    case 'isoSite': return size(s.radius*2,s.radius*2)
    case 'isoLabel': return size(s.width,s.height)
    case 'plotInsetGrip': return size(s.width ?? 0, s.height ?? 0)
    case 'routeGrip': return size(s.width??(s.radius??0)*2,s.height??(s.radius??0)*2)
    case 'profileGrip': return s.extent?{...s.extent,x:s.extent.x+h.x,y:s.extent.y+h.y}:size(2*(s.radius??0),2*(s.radius??0))
    case 'seismicGrip':
    case 'gridGrip':return size(s.width??(s.radius??0)*2,s.height??(s.radius??0)*2)
    case 'kitGrip': {
      const a=(s.angle??0)*Math.PI/180, co=Math.abs(Math.cos(a)),si=Math.abs(Math.sin(a))
      const w=s.width??0,b=s.height??0
      return s.round?size(w,b):size(co*w+si*b,co*b+si*w)
    }
    case 'valueEdge': {
      const v = s.baseline
      return s.vertical
        ? { x: h.x - s.span / 2, y: h.y + Math.min(0, v), w: s.span, h: Math.abs(v) }
        : { x: h.x + Math.min(0, v), y: h.y - s.span / 2, w: Math.abs(v), h: s.span }
    }
    case 'rangeBand':
    case 'blockFace':
    case 'columnBody':
    case 'fringeStrip':
    case 'sliderBody':
    case 'motionInterval':
    case 'vessel':
    case 'band':
    case 'spectrumBand':
    case 'flowNode':
    case 'annotation':
      return size(s.width, s.height)
    case 'bubbleCenter':
    case 'timeSample':
      return size(2 * s.radius, 2 * s.radius)
    case 'slopeWheel':
      return size(2 * s.r, 2 * s.r)
    case 'slopeBody': {
      const a = (s.angle * Math.PI) / 180,
        c = Math.abs(Math.cos(a)),
        d = Math.abs(Math.sin(a))
      return size(c * s.w + d * s.h, c * s.h + d * s.w)
    }
    case 'noteStroke': {
      const angle = (s.angle * Math.PI) / 180
      return size(Math.abs(Math.cos(angle) * s.length), Math.abs(Math.sin(angle) * s.length))
    }
    case 'stepPlateau':
      return size(Math.abs(s.width), Math.abs(s.rise))
    case 'sampleFrame':
      return size(s.w, s.h)
    case 'sampleBody':
      return size(s.r * 2, s.r * 2)
    case 'vennSet':
    case 'cloudLayer':
      return size(s.rx * 2, s.ry * 2)
    case 'particle':
      return size(s.radius * 2, s.radius * 2)
    default:
      return size(0, 0)
  }
}

// Two handles may edit different fields in the same record. Work against a
// single immutable snapshot and merge the changed leaves instead of replacing
// the record twice. Never partially apply incompatible constraints.
export function disjoint(doc: Document, groups: Change[][]): Change[] {
  const result = new Map<string, Change>()
  const walk = (p: Path, a: unknown, b: unknown) => {
    if (a === b) return
    if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
      const aa = a as RecordNode,
        bb = b as RecordNode
      if (Object.keys(aa).every((k) => Object.hasOwn(bb, k)) && (!Array.isArray(a) || aa.length === bb.length)) {
        for (const k of Object.keys(bb)) walk([...p, Array.isArray(a) ? Number(k) : k], aa[k], bb[k])
        return
      }
    }
    const id = JSON.stringify(p),
      prev = result.get(id)
    if (prev && JSON.stringify(prev[1]) !== JSON.stringify(b))
      throw Error(t('서로 연결된 조작점입니다. 기준이 되는 요소를 하나씩 조절하세요.'))
    result.set(id, [p, b])
  }
  for (const changes of groups) for (const [p, v] of changes) walk(p, at(doc, p), v)
  for (const [, [p]] of result)
    for (let i = 1; i < p.length; i++)
      if (result.has(JSON.stringify(p.slice(0, i)))) throw Error(t('같은 구조를 바꾸는 조작점은 따로 조절하세요.'))
  return [...result.values()]
}

export function manyParts(doc: Document, mark: RecordNode, handles: Handle[], keyboard = false): Drag {
  // Nodes inside a selected flow container inherit its translation.
  const subjects = handles.filter((h) => {
    if (mark.type !== 'flowDiagram' || h.visual?.kind !== 'flowNode') return true
    let parent = h.visual.parent
    while (parent) {
      if (handles.some((q) => q.focus === 'nodes:' + parent && q.visual?.kind === 'flowNode')) return false
      parent = mark.nodes.find((n: RecordNode) => n.id === parent)?.parent
    }
    return true
  })
  const merged = new Map<string, number[]>()
  const drags: Drag[] = []
  for (const h of subjects) {
    if (!h.jointDrag) {
      drags.push(keyboard ? (h.nudge ?? h.drag) : h.drag)
      continue
    }
    const { group, index, move } = h.jointDrag
    const indices = merged.get(group)
    if (indices) indices.push(index)
    else {
      const list = [index]
      merged.set(group, list)
      drags.push(move(list,keyboard))
    }
  }
  return (x, y, shift, precise, independent) =>
    disjoint(
      doc,
      drags.map((drag) => drag(x, y, shift, precise, independent)),
    )
}
export function canAlignParts(handles: Handle[]) {
  return (
    handles.length > 1 &&
    handles.every(
      (h) =>
        h.cursor === 'move' &&
        !h.linkDrop &&
        !(h.visual?.kind === 'flowNode' && (h.visual.angle !== undefined || h.visual.parent)),
    )
  )
}
export function alignParts(doc: Document, handles: Handle[], mode: Alignment) {
  const offsets = alignOffsets(handles.map(gripBox), mode)
  return disjoint(
    doc,
    handles.map((h, i) => h.drag(offsets[i].x, offsets[i].y)),
  )
}
export function removeParts(doc: Document, state: Selection) {
  const origin = node(doc, state.id)
  const keys = partIds(state).map((p) => p.focus)
  if(origin.type==='gridMap'&&keys.length&&keys.every(k=>k.startsWith('gCell:'))){
    const m=origin as GridMapMark
    return apply(doc,[[markPath(state.id),paintCells(m,gridCells(m,keys),{value:'',fill:''})]])
  }
  if (origin.type === 'circuit') {
    return apply(doc, [
      [[...markPath(state.id), 'components'], origin.components.filter((c: RecordNode) => !keys.includes(c.id))],
    ])
  }
  let mark: RecordNode = origin
  // Remove high indices first so remaining keys still refer to their original items.
  for (const key of keys.sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))) {
    if (!hasSciencePart(mark, key)) continue
    const after = removeSciencePart(mark, key)
    if (!after || after === mark) return
    mark = after
  }
  return mark === origin ? undefined : apply(doc, [[markPath(state.id), mark]])
}
export function duplicateNotes(doc: Document, state: Selection) {
  const mark = node(doc, state.id) as ScienceMark,
    keys = partIds(state)
  if (!keys.length || !scienceKind(mark.type)) return
  const notes = [...(mark.annotations ?? [])],
    parts: PartPick[] = []
  for (const q of keys) {
    const i = annotationIndex(mark, q.focus)
    if (i < 0) return
    const n = structuredClone(notes[i])
    n.x += 12
    n.y += 12
    if ('kind' in n) {
      n.x2 += 12
      n.y2 += 12
    }
    parts.push({ focus: annotationKey(mark, notes.length) })
    notes.push(n)
  }
  const next: FigureMark = { ...mark, annotations: notes }
  return { doc: apply(doc, [[markPath(state.id), next]]), pick: partSelection(state.id, parts) }
}
