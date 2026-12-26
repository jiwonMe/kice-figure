import { t } from '../../src/i18n/index'
import { atomSelection } from '../../src/chemistry/clusters'
import type { ParticleSceneMark } from '../../src/chemistry/particle-types'
import {panelSource, type GridSource} from '../../src/workspace/panel-grid'
import {editPoints,pointSelection} from '../../src/maps/pin-selection'
import {editZonePart,zoneSelectionOf} from '../../src/maps/zones/parts'
import {editRoutePart,routeSelectionOf} from '../../src/maps/routes/parts'
import type {MapObject} from '../../src/maps/map-places'
import type {RouteStripMark} from '../../src/diagrams/route-strip/types'
import {addRoute,routeStripPart,type RouteChange} from '../../src/diagrams/route-strip/edit'
import type {TerrainProfileMark} from '../../src/earth/profile/types'
import type {ProfileEdit} from '../../src/earth/profile/parts'
import {copyStations,stationOf,type SelectionEdit as QuakeEdit,type Plate as SeismicPlate} from '../../src/earth/seismic/parts'
import {stationLimit} from '../../src/earth/seismic/types'
import {duplicateStudyAreas} from '../../src/earth/isoline/areas'
import {duplicateContours, type FieldEdit} from '../../src/earth/isoline/edit'
import type {GridMapMark} from '../../src/maps/grid/types'
import type {IsolineMapMark} from '../../src/earth/isoline/types'
import { comboSelection } from '../../src/charts/combo-selection'
import type { ComboChartMark } from '../../src/charts/combo-types'
import { insertBed, sedimentBlockPart, formatBeds } from '../../src/earth/sediment-block-edit'
import type { SedimentBlockMark } from '../../src/earth/sediment-block-types'
import { dialogueAround, refitDialogue } from '../../src/workspace/dialogue-group'
import { paperAround } from '../../src/workspace/paper-group'
import { printPage } from '../../src/workspace/artboard'
import { layerResize } from '../../src/workspace/layer-resize'
import type { PlaceSaved } from '../assets/saved-elements'
import { strokeSelection, type StrokeAction } from '../../src/drawing/path-edit'
import { joinablePaths } from '../../src/drawing/path-layers'
import type { ContourDrawingMark } from '../../src/drawing/contour-types'
import type { PenStart } from '../drawing/DrawingPins'
import { scaleSelection } from '../../src/charts/number-line-edit'
import type { NumberLineMark } from '../../src/charts/number-line-types'
import { plotLinkSelection, type LinkAction } from '../../src/charts/plot-links'
import { selectedPlotPoints, type PointFormat } from '../../src/charts/plot-points'
import { addSignalInset } from '../../src/charts/signal-window-edit'
import type { SignalPlotMark } from '../../src/charts/signal-types'
import { connectPairs, missingPairs } from '../../src/diagrams/critique'
import { addDecision, missingChoices } from '../../src/diagrams/decision'
import { flowFragment, pasteFlowFragment } from '../../src/diagrams/flow-compose'
import { appendFlowLink, reverseFlowLink } from '../../src/diagrams/flow-edit'
import { flowLayout } from '../../src/diagrams/flow-geometry'
import type { FlowDiagramMark } from '../../src/diagrams/flow-types'
import { guideCount } from '../../src/drawing/guide-edit'
import type { DrawingGuideMark } from '../../src/drawing/guide-types'
import { scienceHandles as grips } from '../science-handles'
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import {
  alignLayers,
  layerMotion,
  markTranslation,
  spacingLayout,
  type Alignment,
  type LayerBox,
  type LayerBounds,
} from '../../src/workspace/layer-geometry'
import {
  canUngroup,
  hiddenLayer,
  editLayers,
  layerClipboard,
  layerLocks,
  lockOwner,
  setLayerLocks,
  layersIn,
  pasteLayers,
  sameParent,
  type LayerDrop,
  type LayerCommand,
} from '../../src/workspace/layer-selection'
import { itemId,itemIndex } from '../../src/probability/edit'
import {duplicateItems} from '../../src/probability/operations'
import type {Kit} from '../../src/probability/types'
import { apply, markPath, node, parent, type Document, type Update } from '../model'
import {
  alignParts,
  disjoint,
  gripBox,
  canAlignParts,
  duplicateNotes,
  layerIds,
  layerSelection,
  manyParts,
  partHandles,
  partIds,
  partSelection,
  removeParts,
  type Selection,
} from './selection'
import { movement } from './gizmo'
import type { WireRange } from '../../src/circuits/circuit-edit'
import { annotationIndex, type ScienceMark } from '../properties/annotation-handles'
import { scienceKind } from '../science-catalog'

export type Command =
  | LayerCommand
  | 'paper'
  | 'dialogue'
  | 'fitDialogue'
  | 'selectAll'
  | 'clear'
  | 'copy'
  | 'store'
  | 'resizeLayer'
  | 'arrange'
  | 'cut'
  | 'paste'
  | 'hide'
  | 'showAll'
  | 'lock'
  | 'unlockAll'
  | 'parent'
  | 'partDelete'
  | 'partDuplicate'
  | 'sameKind'
  | 'splitBed' | 'copyBed' | 'evenBeds' | 'reverseBeds'
  | 'comboAction'
  | 'pairConnect'
  | 'branchTest'
  | 'branchResult'
  | 'connect'
  | 'reverse'
export type SelectionTools = ReturnType<typeof useSelection>
export type EditorClipboard = { clip: ReturnType<typeof layerClipboard>; count: number; flow?: FlowDiagramMark }
type Options = {
  arrange: (source: GridSource) => void
  store: (ids: string[]) => void
  place: PlaceSaved
  copied: { current: EditorClipboard | undefined }
  doc: Document
  state: Selection
  hidden: Set<string>
  select: (pick: Selection) => void
  save: (doc: Document, pick: Selection, hidden: Set<string>) => Promise<boolean>
  update: Update
  warn: (s: string) => void
  activatePen: () => void
  cutWire: (id: string, range: WireRange) => void
}
type MenuSite = { x: number; y: number; under: string[]; locked?: string; editText?: () => void; local?: {x:number;y:number} }

export function useSelection({
  arrange,
  store,
  place,
  copied,
  doc,
  state,
  hidden,
  select,
  save,
  update,
  warn,
  cutWire,
  activatePen,
}: Options) {
  const [hover, highlight] = useState<string>()
  const [menu, open] = useState<MenuSite>()
  const bounds = useRef<LayerBounds>(new Map())
  const [measured, readBounds] = useState<LayerBounds>()
  const [linked, setLinked] = useState(false)
  const [frameId, setFrameId] = useState('')

  const ids = layerIds(state),
    parts = partIds(state)
  const mark = node(doc, state.id)
  const lastCopy = useRef<{ doc: Document; ids: string[]; delta: { x: number; y: number } } | undefined>(undefined)
  const penFrom = useRef<PenStart | undefined>(undefined)
  const path =
    ids.length === 1 && mark?.type === 'contourDrawing' && !hiddenLayer(state.id, hidden)
      ? strokeSelection(
          mark as ContourDrawingMark,
          parts.map((p) => p.focus),
        )
      : undefined
  const joinPaths = joinablePaths(doc, ids, hidden)
  function changePath(action: StrokeAction | 'continue') {
    if (action === 'join' && joinPaths) {
      const result = joinPaths()
      save(result.doc, { id: result.id, focusPart: result.key }, result.hidden)
      return
    }
    if (!path) return
    if (action === 'continue') {
      if (!path.canExtend) return
      penFrom.current = { layer: state.id, shape: path.i, start: path.fromStart }
      activatePen()
      return
    }
    const result = path.edit(action)
    if (!result) return
    const picked = partSelection(
      state.id,
      result.keys.map((focus) => ({ focus, kind: focus.startsWith('knots:') ? 'curveKnot' : 'contourPath' })),
    )
    if (result.mark === mark) select(picked)
    else save(apply(doc, [[markPath(state.id), result.mark]]), picked, hidden)
  }
  const soleShape =
    parts.length === 1 &&
    ((mark.type === 'drawingGuide' && guideCount(mark as DrawingGuideMark) === 1) ||
      (mark.type === 'contourDrawing' &&
        mark.shapes.length === 1 &&
        !mark.annotations?.length &&
        parts[0].focus === 'shapes:' + mark.shapes[0].id))
  const multi = ids.length > 1 || parts.length > 1,
    inside = parts.length > 0 && !soleShape
  const handles = parts.length > 1 ? partHandles(doc, state) : []
  const count = parts.length || ids.length
  const locks = useMemo(() => layerLocks(doc), [doc])
  const owner = (id: string) => lockOwner(id, locks)
  const choose = (values: string[]) =>
    select(
      layerSelection(
        doc,
        values.filter((id) => !owner(id)),
      ),
    )
  function toggleLock(key: string) {
    const locked = owner(key)
    const targets = locked ? [locked] : ids.includes(key) ? ids : [key]
    if (!key) return
    const next = setLayerLocks(doc, targets, !locked)
    const pick = locked ? { id: locked } : ids.includes(key) ? { id: '' } : state
    save(next, pick, hidden)
  }
  const toParent = () => select({ id: inside || state.focusWire ? state.id : parent(state.id) })
  const fitDialogue = measured && ids.length === 1 ? refitDialogue(doc,ids[0],hidden,measured) : undefined
  const wrapDialogue = !inside && measured ? dialogueAround(doc,ids,hidden,measured) : undefined
  const wrapPaper = !inside && measured ? paperAround(doc,ids,hidden,measured) : undefined
  const canGroup = ids.length > 1 && sameParent(ids)
  const canRelease = ids.length > 0 && ids.every((id) => canUngroup(node(doc, id)))
  const flow = inside && mark.type === 'flowDiagram' ? (mark as FlowDiagramMark) : undefined
  const atoms = inside && mark.type === 'particleScene'
    ? atomSelection(mark as ParticleSceneMark, parts.map(p => p.focus))
    : undefined
  const selectedNodes = flow
    ? parts.map((p) => (p.focus.startsWith('nodes:') ? p.focus.slice(6) : '')).filter(Boolean)
    : []
  const flowNodes = !!flow && selectedNodes.length === parts.length
  const scale =
    inside && mark.type === 'numberLine'
      ? scaleSelection(
          mark as NumberLineMark,
          parts.map((p) => p.focus),
        )
      : undefined
  const scaleAction = (action: 'toggle' | 'flip' | 'split') => {
    if (scale) update([[markPath(state.id), scale.change(action)]])
  }
  const plotPoints =
    inside && mark.type === 'signalPlot'
      ? selectedPlotPoints(
          mark as SignalPlotMark,
          parts.map((p) => p.focus),
        )
      : undefined
  const selectionLinks = inside && mark.type === 'signalPlot'
    ? plotLinkSelection(mark as SignalPlotMark, parts.map((p) => p.focus))
    : undefined
  const plotLinks = selectionLinks && {
    ...selectionLinks,
    apply: (a: LinkAction) => update([[markPath(state.id), selectionLinks.change(a)]]),
  }
  const formatPoints = (format: PointFormat) => {
    if (plotPoints) update([[markPath(state.id), plotPoints.apply(format)]])
  }
  const enlargePoints = plotPoints && (mark.insets?.length ?? 0) < 8 ? () => {
    const next = addSignalInset(mark as SignalPlotMark, plotPoints.positions)
    save(apply(doc, [[markPath(state.id), next]]), { id: state.id, focusPart: 'insets:' + (next.insets!.length - 1) }, hidden)
  } : undefined
  const comboAction = inside && mark.type === 'comboChart'
    ? comboSelection(mark as ComboChartMark,parts.map(p => p.focus))
    : undefined
  const block = inside && mark.type === 'sedimentBlock' ? mark as SedimentBlockMark : undefined
  const beds = block ? [...new Set(parts.flatMap(p => {
    const b = sedimentBlockPart(block,p.focus)
    return b?.kind === 'bed' || b?.kind === 'seam' ? [b.i] : []
  }))] : []
  const singleBed = beds.length===1 && block && block.beds.length<32
  const reverseBeds = block && beds.length>0 && beds.every(i=>block.beds[i].kind==='cross')
  const decision = flow && selectedNodes.length === 1 && parts.length === 1
    ? flow.nodes.findIndex((n) => n.id === selectedNodes[0] && n.shape === 'diamond')
    : -1
  const choices = flow && decision >= 0 ? missingChoices(flow, decision) : []
  const canConnectPairs = flow && flowNodes && missingPairs(flow, selectedNodes).length > 0
  const canConnect = atoms?.canConnect || (flowNodes && selectedNodes.length === 2)
  const linkIndex =
    flow && parts.length === 1 ? (flow.links?.findIndex((e) => parts[0].focus === 'links:' + e.id) ?? -1) : -1
  const atlas=ids.length===1&&(mark?.type==='worldMap'||mark?.type==='koreaMap')?mark as MapObject:undefined
  const road=atlas&&routeSelectionOf(atlas,parts.map(q=>q.focus))
  const pinIds=atlas&&pointSelection(atlas,parts.map(q=>q.focus))
  function editPins(action:Parameters<typeof editPoints>[2]){
    if (!atlas||!pinIds) return
    const result=editPoints(atlas,pinIds,action)
    if(!result&&action==='duplicate')return warn(t('지도를 조금 축소한 뒤 지점을 복제하세요.'))
    applyMapEdit(result)
  }
  const zone=atlas&&zoneSelectionOf(atlas,parts.map(q=>q.focus))
  function applyMapEdit(result?:{next:MapObject;keys:string[]}){
    if(!result)return
    const pick=partSelection(state.id,result.keys.map(focus=>({focus,kind:'mapGrip'})))
    if(result.next===atlas)select(pick)
    else save(apply(doc,[[markPath(state.id),result.next]]),pick,hidden)
  }
  function editRoad(action:Parameters<typeof editRoutePart>[2],point?:MenuSite['local']){
    if(atlas&&road)applyMapEdit(editRoutePart(atlas,road,action,point))
  }
  function editZone(action:Parameters<typeof editZonePart>[2],point?:MenuSite['local']){
    if(!atlas||!zone)return
    const result=editZonePart(atlas,zone,action,point)
    if(!result&&action==='remove')return warn(t('영역에는 꼭짓점이 세 개 이상 필요합니다. 영역 전체를 선택하면 한 번에 지울 수 있습니다.'))
    if(!result&&action==='insert')return warn(t('두 꼭짓점 사이의 경계를 눌러 주세요. 한 영역에 500개까지 둘 수 있습니다.'))
    applyMapEdit(result)
  }
  const journey=ids.length===1&&mark?.type==='routeStrip'?mark as RouteStripMark:undefined
  const editJourney=({next,key,keys}:RouteChange)=>{
    if(!journey)return
    const pick=keys?.length?partSelection(state.id,keys.map(focus=>({focus,kind:focus.startsWith('rsText:')?'annotation':'routeGrip'}))):{id:state.id,focusPart:key}
    if(next===journey)select(pick)
    else save(apply(doc,[[markPath(state.id),next]]),pick,hidden)
  }
  const profile=ids.length===1&&mark?.type==='terrainProfile'?mark as TerrainProfileMark:undefined
  const editProfile=({next,key,keys}:ProfileEdit)=>{
    if(!profile)return
    const pick=keys?.length?partSelection(state.id,keys.map(focus=>({focus,kind:'profileGrip'}))):{id:state.id,focusPart:key}
    if(next===profile)select(pick)
    else save(apply(doc,[[markPath(state.id),next]]),pick,hidden)
  }
  const quake = ids.length===1&&(mark?.type==='seismicMap'||mark?.type==='seismicSection')?mark as SeismicPlate:undefined
  const quakeIds=quake?.type==='seismicMap'&&parts.every(q=>q.focus.startsWith('quakeSite:'))?parts.map(q=>stationOf(quake,q.focus)):[]
  const copyQuake=quake?.type==='seismicMap'&&quakeIds.length>0&&quakeIds.length+quake.stations.length<=stationLimit
  const editQuake=({next,key,keys}:QuakeEdit)=>{
    if(!quake)return
    const pick=keys?.length?partSelection(state.id,keys.map(focus=>({focus,kind:'seismicGrip'}))):{id:state.id,focusPart:key}
    if(next===quake)select(pick)
    else save(apply(doc,[[markPath(state.id),next]]),pick,hidden)
  }
  const grid = ids.length===1&&mark?.type==='gridMap'?mark as GridMapMark:undefined
  const editGrid=(next:GridMapMark,key:string)=>{
    if(grid)save(apply(doc,[[markPath(state.id),next]]),partSelection(state.id,[{focus:key,kind:'gridGrip'}]),hidden)
  }
  const kit = ids.length===1&&mark?.type==='probabilityKit' ? mark as Kit : undefined
  const cells = kit?parts.map(q=>itemIndex(q.focus)).filter(i=>i>=0):[]
  const field=ids.length===1&&mark?.type==='isolineMap'?mark as IsolineMapMark:undefined
  const areaIds=field&&parts.every(p=>p.focus.startsWith('isoArea:'))?parts.map(p=>Number(p.focus.slice(8))):[]
  const isoIds=field&&parts.every(p=>p.focus.startsWith('iso:'))?parts.map(p=>Number(p.focus.slice(4))):[]
  const editField=({next,key,keys}:FieldEdit&{keys?:string[]})=>{
    if(!field)return
    const pick=keys?.length?partSelection(state.id,keys.map(focus=>({focus,kind:focus.startsWith('isoArea:')?'isoArea':'isoTrace'}))):{id:state.id,focusPart:key}
    if(next===field)select(pick)
    else save(apply(doc,[[markPath(state.id),next]]),pick,hidden)
  }
  const canCopyParts = !!atoms || !!pinIds ||
    (zone&&zone.points.length===0) || copyQuake || isoIds.length>0 || areaIds.length>0 ||
    (kit&&cells.length>0&&cells.length===parts.length&&cells.length+kit.items.length<=100) ||
    flowNodes ||
    (inside && scienceKind(mark.type) && parts.every((q) => annotationIndex(mark as ScienceMark, q.focus) >= 0))
  function pasteFlow(target: FlowDiagramMark, fragment: FlowDiagramMark, delta: number) {
    const { roots, mark: next } = pasteFlowFragment(target, fragment, delta)
    const nextDoc = apply(doc, [[markPath(state.id), next]])
    save(
      nextDoc,
      partSelection(
        state.id,
        roots.map((k) => ({ focus: 'nodes:' + k, kind: 'flowNode', label: t('{0} 도형 이동', k) })),
      ),
      hidden,
    )
  }
  const allHidden = ids.length > 0 && ids.every((id) => hidden.has(id))
  const canMove = inside ? handles.length === parts.length : !!layerMotion(doc, ids)
  const canAlign = inside ? canAlignParts(handles) : canMove && ids.length > 1 && !ids.some((id) => hidden.has(id))

  const boxes = inside
    ? handles.map(gripBox)
    : ids.map((id) => bounds.current.get(id)).filter((b): b is LayerBox => !!b)
  const candidate =
    measured && !multi && ids.length === 1 && !owner(state.id) && !hiddenLayer(state.id, hidden)
      ? layerResize(doc, ids, measured)
      : undefined
  const panels = measured && !inside && ids.length && ids.every(id => !owner(id))
    ? panelSource(doc, ids, hidden, measured)
    : undefined
  const canFrame = !!candidate?.single
  const framing = canFrame && frameId === state.id && !parts.length
  useEffect(() => {
    if (frameId && (frameId !== state.id || !!parts.length || !canFrame)) setFrameId('')
  }, [frameId, state.id, parts.length, canFrame])
  const toggleFrame = () => {
    if (!canFrame) return
    if (!framing && parts.length) select({ id: state.id })
    setFrameId(framing ? '' : state.id)
  }
  const size = framing
    ? candidate
    : measured && !inside && ids.length > 1
      ? layerResize(doc, ids, measured)
      : mark?.type === 'group'
        ? candidate
        : undefined
  const sizing = size && {
    ...size,
    page: printPage(doc) ? doc.page : undefined,
    uniform: size.uniform || linked,
    link: size.uniform ? undefined : setLinked,
  }
  const spacing = canAlign && boxes.length === count ? spacingLayout(boxes) : undefined
  function setGap(value: number, key?: string) {
    if (!spacing || value < 0 || !Number.isFinite(value)) return
    const shifts = spacing.offsets(value)
    if (!shifts.some((q) => q.x || q.y)) return
    try {
      const edits = inside
        ? disjoint(
            doc,
            handles.map((h, i) => h.drag(shifts[i].x, shifts[i].y)),
          )
        : ids.flatMap((id, i) => markTranslation(node(doc, id), markPath(id), true)!(shifts[i].x, shifts[i].y))
      update(edits, key)
    } catch (e) {
      warn((e as Error).message)
    }
  }
  function context(e: MouseEvent, pick: Selection | undefined, under: string[] = [], editText?: () => void, local?:MenuSite['local']) {
    if (e.defaultPrevented) return
    e.preventDefault()
    const locked = pick && owner(pick.id)
    if (pick) select(locked ? { id: '' } : pick)
    const box = (e.target as Element).getBoundingClientRect()
    const x = e.clientX || box.left + 10,
      y = e.clientY || box.bottom
    open({ x, y, under, locked, editText, local })
  }
  function align(mode: Alignment) {
    if (!canAlign) return
    try {
      const edits = inside ? alignParts(doc, handles, mode) : alignLayers(doc, ids, bounds.current, mode)
      if (edits.length) update(edits)
    } catch (e) {
      warn((e as Error).message)
    }
  }
  function nudge(x: number, y: number) {
    const multiPart = parts.length > 1 || !!parts[0]?.label
    const drag = multiPart
      ? manyParts(doc, mark, parts.length > 1 ? handles : partHandles(doc, state), true)
      : ids.length > 1
        ? layerMotion(doc, ids)
        : movement(doc, state.id, state.focusPart)
    if (!drag) return false
    try {
      update(drag(x, y), 'nudge-' + JSON.stringify([ids, parts]))
    } catch (e) {
      warn((e as Error).message)
    }
    return true
  }
  // Repeat a precise drag only on the copies in the same document revision.
  function duplicate(keys: string[], delta?: { x: number; y: number }) {
    const repeat = lastCopy.current
    if (
      !delta &&
      repeat?.doc === doc &&
      keys.length === repeat.ids.length &&
      keys.every((k, i) => k === repeat.ids[i])
    )
      delta = repeat.delta
    const result = editLayers(doc, keys, hidden, 'duplicate', delta)
    if (!result) return
    lastCopy.current = delta && { doc: result.doc, ids: result.ids, delta }
    return save(result.doc, layerSelection(result.doc, result.ids), result.hidden)
  }
  function perform(cmd: Command) {
    if (atoms && ['connect', 'group', 'ungroup', 'partDuplicate'].includes(cmd)) {
      const result = cmd === 'connect' ? atoms.bond()
        : cmd === 'partDuplicate' ? atoms.duplicate()
        : (cmd === 'group' ? atoms.canGroup : atoms.canRelease) ? atoms.group(cmd === 'ungroup') : undefined
      if (!result) return
      const pick = partSelection(state.id, result.keys.map(focus => ({
        focus, kind: focus.startsWith('particles:') ? 'sampleBody' : undefined
      })))
      if (mark === result.next) return select(pick)
      return save(apply(doc, [[markPath(state.id), result.next]]), pick, hidden)
    }
    if (cmd === 'fitDialogue') {
      const fit = fitDialogue?.()
      if (fit) save(apply(doc, [[markPath(fit.id), fit.mark]]), {id:fit.id,focusPart:'slot'}, hidden)
      return
    }
    if (cmd === 'paper' || cmd === 'dialogue') {
      const result = cmd === 'dialogue' ? wrapDialogue?.() : wrapPaper?.()
      if (result) save(result.doc, layerSelection(result.doc,result.ids), result.hidden)
      return
    }
    if (cmd === 'arrange') {
      if (panels) arrange(panels)
      return
    }
    if (cmd === 'resizeLayer') return toggleFrame()
    if (cmd === 'clear') return choose([])
    if (cmd === 'parent') return toParent()
    if (cmd === 'selectAll') {
      if(pinIds)return editPins('select')
      if(zone)return editZone('select')
      if(road&&atlas?.routes?.[road.route]?.via?.length)return editRoad('select')
      const scope = sameParent(ids) ? parent(state.id) : ''
      return choose(layersIn(doc, scope, hidden))
    }
    if (cmd === 'lock') return toggleLock(state.id)
    if (cmd === 'unlockAll') {
      if (locks.size) save(setLayerLocks(doc, [...locks], false), state, hidden)
      return
    }
    if (cmd === 'showAll') return save(doc, state, new Set())
    if (cmd === 'paste') {
      if (!copied.current) return
      const { clip, count, flow: fragment } = copied.current
      if (fragment && mark.type === 'flowDiagram' && ids.length === 1 && !hidden.has(state.id)) {
        copied.current.count++
        return pasteFlow(mark as FlowDiagramMark, fragment, 12 * (count + 1))
      }
      const scope = sameParent(ids) ? parent(state.id) : ''
      const next = pasteLayers(doc, clip, scope, 12 * (count + 1))
      copied.current.count++
      return save(next.doc, layerSelection(next.doc, next.ids), new Set([...hidden, ...next.hidden]))
    }
    if (!ids.length) return
    if (cmd === 'store') return store(ids)
    if (cmd === 'duplicate') return duplicate(ids)
    if (cmd === 'splitBed' || cmd === 'copyBed') {
      if (!block || !singleBed) return
      const { key, next } = insertBed(block,beds[0],cmd==='splitBed'?'split':'copy')
      save(apply(doc, [[markPath(state.id), next]]), { id: state.id, focusPart: key }, hidden)
      return
    }
    if(cmd==='reverseBeds' || cmd==='evenBeds'){
      if(!block || !beds.length) return
      return update([[markPath(state.id),formatBeds(block,beds,cmd==='evenBeds'?'equal':'reverse')]])
    }
    if (cmd === 'comboAction') {
      if (comboAction) update([[markPath(state.id), comboAction.apply()]])
      return
    }
    if (cmd === 'pairConnect') {
      if (!flow || !canConnectPairs) return
      return update([[markPath(state.id), connectPairs(flow, selectedNodes)]])
    }
    if (cmd === 'branchTest' || cmd === 'branchResult') {
      if (!flow || !choices.length) return
      return update([[markPath(state.id), addDecision(flow, decision, cmd === 'branchTest' ? 'diamond' : 'document')]])
    }
    if (cmd === 'connect') {
      if (!flow || !canConnect) return
      const { key, next } = appendFlowLink(flow, selectedNodes[0], selectedNodes[1])
      save(apply(doc, [[markPath(state.id), next]]), { id: state.id, focusPart: key }, hidden)
      return
    }
    if (cmd === 'reverse') {
      if (!flow || linkIndex < 0) return
      const q = flowLayout(flow).edges[linkIndex]
      return update([[[...markPath(state.id), 'links', linkIndex], reverseFlowLink(q.edge, q.bend)]])
    }
    if (cmd === 'partDelete') {
      if(pinIds)return editPins('remove')
      if(zone)return editZone('remove')
      if (state.focusWire) return cutWire(state.id, state.focusWire)
      if (soleShape) return perform('delete')
      if (path?.points && path.same && parts.length >= path.s.knots.length - 1) {
        const drawing = mark as ContourDrawingMark
        if (drawing.shapes.length === 1 && !drawing.annotations?.length) return perform('delete')
        if (drawing.shapes.length > 1) {
          const shapes = drawing.shapes.filter((_, i) => i !== path.i)
          return save(apply(doc, [[[...markPath(state.id), 'shapes'], shapes]]), { id: state.id }, hidden)
        }
      }
      if (!inside) return
      if (mark.type === 'drawingGuide' && parts.length === guideCount(mark as DrawingGuideMark))
        return perform('delete')
      if (flow && flowNodes && selectedNodes.length === flow.nodes.length && !flow.annotations?.length)
        return perform('delete')
      const next = removeParts(doc, state)
      if (!next) {
        warn(t('이 선택에는 유지해야 하는 요소가 있습니다. 선택 범위를 확인하세요.'))
        return
      }
      return save(next, { id: state.id }, hidden)
    }
    if (cmd === 'partDuplicate') {
      if(pinIds)return editPins('duplicate')
      if(zone)return editZone('duplicate')
      if(copyQuake){
        const edit=copyStations(quake,quakeIds)
        if(edit)editQuake(edit)
        return
      }
      if(field&&areaIds.length)return editField(duplicateStudyAreas(field,areaIds))
      if(field&&isoIds.length)return editField(duplicateContours(field,isoIds,false))
      if(kit&&cells.length===parts.length){
        const next=duplicateItems(kit,cells)
        if(!next)return warn(t('한 배열에 100개까지 넣을 수 있습니다.'))
        return save(apply(doc,[[markPath(state.id),next]]),partSelection(state.id,cells.map((_,i)=>({
          kind:'kitGrip',focus:itemId(kit.items.length+i)
        }))),hidden)
      }
      if(journey&&parts.length===1){
        const part=routeStripPart(journey,parts[0].focus)
        if(part?.kind==='row')return editJourney(addRoute(journey,part.i,true))
      }
      if (flow && flowNodes) return pasteFlow(flow, flowFragment(flow, selectedNodes), 12)
      const next = duplicateNotes(doc, state)
      if (next) return save(next.doc, next.pick, hidden)
      return warn(t('이 요소는 따로 복제할 수 없습니다. Esc로 도판 전체를 선택하세요.'))
    }
    if (cmd === 'sameKind') {
      const ref = parts.at(-1)
      if (!ref?.kind) return
      if(pinIds)return editPins('select')
      if(zone)return editZone('select')
      if(road)return editRoad('select')
      const chosen = new Map<string, typeof ref>()
      for (const grip of allHandles(doc, state.id)) {
        if (!grip.focus || grip.visual?.kind !== ref.kind || chosen.has(grip.focus)) continue
        if ((ref.kind==='gridGrip'||ref.focus.startsWith('rs')||ref.focus.startsWith('pf')||ref.kind==='seismicGrip'||ref.focus.startsWith('quake')) && grip.focus.split(':')[0]!==ref.focus.split(':')[0]) continue
        chosen.set(grip.focus, { kind: ref.kind, focus: grip.focus, label: grip.label })
      }
      if (chosen.size) select(partSelection(state.id, [...chosen.values()]))
      return
    }
    if (cmd === 'hide') {
      const off = new Set(hidden)
      for (const id of ids)
        if (allHidden) off.delete(id)
        else off.add(id)
      return save(doc, layerSelection(doc, ids), off)
    }
    if (cmd === 'copy' || cmd === 'cut') {
      if (flow && flowNodes) {
        const fragment = flowFragment(flow, selectedNodes)
        const count = cmd === 'cut' ? -1 : 0
        copied.current = {
          flow: fragment,
          count,
          clip: { marks: [fragment], scope: parent(state.id), visibility: [] },
        }
        if (cmd === 'copy') return
        if (fragment.nodes.length === flow.nodes.length) {
          if (flow.annotations?.length)
            return warn(t('주석이 있는 순서도를 통째로 잘라내려면 도판 전체를 선택하세요.'))
          return perform('delete')
        }
        const next = removeParts(
          doc,
          partSelection(
            state.id,
            fragment.nodes.map((n) => ({ focus: 'nodes:' + n.id })),
          ),
        )
        if (next) return save(next, { id: state.id }, hidden)
        return
      }
      if (inside) return
      copied.current = { clip: layerClipboard(doc, ids, hidden), count: cmd === 'cut' ? -1 : 0 }
      if (cmd === 'copy') return
      cmd = 'delete'
    }
    const result = editLayers(doc, ids, hidden, cmd)
    if (result) save(result.doc, layerSelection(result.doc, result.ids), result.hidden)
  }
  function reorder(keys: string[], drop: LayerDrop) {
    const result = editLayers(doc, keys, hidden, drop)
    if (result) save(result.doc, layerSelection(result.doc, result.ids), result.hidden)
    highlight(undefined)
  }
  function run(cmd: Command) {
    try {
      perform(cmd)
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e))
    }
  }
  function shortcut(e: KeyboardEvent) {
    const key = e.key.toLowerCase(),
      mod = e.ctrlKey || e.metaKey
    if (
      !mod &&
      !e.altKey &&
      !e.shiftKey &&
      canFrame &&
      (e.code === 'KeyS' || (framing && key === 'enter' && !(e.target as Element).closest('button,[role=button]')))
    ) {
      e.preventDefault()
      if (!e.repeat) toggleFrame()
      return true
    }
    if (mod && e.shiftKey && (key === 'l' || e.code === 'KeyL')) {
      e.preventDefault()
      if (!e.repeat) run(e.altKey ? 'unlockAll' : 'lock')
      return true
    }
    if (mod && e.altKey && e.code === 'KeyK' && ids.length) {
      e.preventDefault()
      if (!e.repeat) run('store')
      return true
    }
    if (mod && e.altKey) return false
    if(zone&&!e.altKey&&!mod&&!zone.others?.length&&(e.code==='BracketLeft'||e.code==='BracketRight')){
      e.preventDefault()
      editZone(e.code==='BracketRight'?'up':'down')
      return true
    }
    let cmd: Command | undefined
    if (
      !mod &&
      !e.altKey &&
      !e.shiftKey &&
      path &&
      key === 'enter' &&
      !(e.target as Element).closest('button,[role=button]')
    ) {
      e.preventDefault()
      if (path.points || !parts.length) changePath('edit')
      else select({ id: state.id })
      return true
    }
    if (mod && !e.shiftKey && (key === 'j' || e.code === 'KeyJ') && (path?.join || joinPaths || path?.canClose)) {
      e.preventDefault()
      if (!e.repeat) changePath(path?.join || joinPaths ? 'join' : 'close')
      return true
    }
    if (mod) {
      if (key === 'a') cmd = e.shiftKey ? 'clear' : 'selectAll'
      if (key === 'd') cmd = inside ? 'partDuplicate' : 'duplicate'
      if (key === 'g') cmd = e.shiftKey ? 'ungroup' : 'group'
      if (key === 'h' && e.shiftKey) cmd = 'hide'
      if (key === 'enter' && canConnect) cmd = 'connect'
      if (key === 'c' && (!inside || flowNodes) && !window.getSelection()?.toString()) cmd = 'copy'
      if (key === 'x' && !window.getSelection()?.toString() && (!inside || flowNodes)) cmd = 'cut'
      if (key === 'v' && copied.current) cmd = 'paste'
    }
    if (!e.altKey && !inside && ids.length && (e.code === 'BracketLeft' || e.code === 'BracketRight')) {
      const front = e.code === 'BracketRight'
      cmd = front ? (e.shiftKey ? 'front' : 'up') : e.shiftKey ? 'back' : 'down'
    }
    if (!cmd) return false
    e.preventDefault()
    if (!e.repeat || cmd === 'up' || cmd === 'down') run(cmd)
    return true
  }
  return {
    ids,
    parts,
    hover,
    highlight,
    reorder,
    select,
    choose,
    multi,
    count,
    inside,
    canMove,
    canAlign,
    canArrange: !!panels,
    atoms,
    canGroup: atoms?.canGroup ?? canGroup,
    canWrapPaper: !!wrapPaper,
    canWrapDialogue: !!wrapDialogue,
    canFitDialogue: !!fitDialogue,
    canRelease: atoms?.canRelease ?? canRelease,
    canCopyParts,
    atlas,pinIds,editPins,road,editRoad,zone,editZone,journey,editJourney,profile,editProfile,quake,editQuake,copyQuake,grid,editGrid,kit,cells,
    field,editField,
    flowNodes,
    choices,
    comboAction,
    singleBed, evenBeds: beds.length > 1, reverseBeds,
    canConnectPairs,
    canConnect,
    scale,
    scaleAction,
    penFrom,
    path,
    joinPaths,
    changePath,
    plotPoints,
    plotLinks,
    enlargePoints,
    formatPoints,
    canReverse: linkIndex >= 0,
    allHidden,
    locks,
    owner,
    toggleLock,
    duplicate,
    menu,
    context,
    close: () => open(undefined),
    bounds,
    readBounds,
    sizing,
    directSize: canFrame && !framing && !parts.length && candidate ? {
      ...candidate,
      page: printPage(doc) ? doc.page : undefined,
      uniform: candidate.uniform || linked,
      link: candidate.uniform ? undefined : setLinked,
    } : undefined,
    canFrame,
    framing,
    toggleFrame,
    spacing,
    setGap,
    handles,
    align,
    nudge,
    shortcut,
    run,
    place,
    canPaste: !!copied.current,
  }
}

function allHandles(doc: Document, id: string) {
  return grips(node(doc, id), markPath(id))
}
