import { t as tr } from '../../src/i18n/index'
import { useIllustrations, asPlate } from '../illustration/IllustrationProvider'
import { useLab } from '../physics/suspension/LabProvider'
import { CanvasLab } from '../physics/suspension/CanvasLab'
import { isLaboratory, isRoadLab, roadSettings } from '../../src/integrated/linked'
import { CanvasExperiment } from '../integrated/CanvasExperiment'
import { roadSceneName } from '../../src/integrated/road'
import type { SuspensionLabMark } from '../../src/physics/suspension/types'
import { draggingElement, elementMime, type ElementInfo } from '../assets/saved-elements'
import { ElementPreview } from '../assets/SavedElements'
import { Rulers } from './Rulers'
import { emptyRulers, type RulerState } from '../../src/drawing/ruler-guides'
import {layerResize} from '../../src/workspace/layer-resize'
import { FrameSize, ResizeFrame, resizeGesture } from './LayerResize'
import { frameGesture, useDropPreview, type CommitChanges, type CommitResult } from './useDropPreview'
import { translateLayers } from './translate-layers'
import { displayImages } from './display-images'
import { copyDrag } from './copy-drag'
import { PathBar } from '../drawing/PathTools'
import { planPiece, PieceDrop, type DropPlan } from '../assets/PieceDrop'
import { useVennInk } from '../diagrams/useVennInk'
import { routeStripPart, insertStop } from '../../src/diagrams/route-strip/edit'
import { profilePart } from '../../src/earth/profile/parts'
import { useProfileInk } from '../earth/profile/useProfileInk'
import { seismicPath } from '../../src/earth/seismic/parts'
import { useSeismicInk } from '../earth/seismic/useSeismicInk'
import { useGridInk } from '../maps/grid/useGridInk'
import { useIsolineInk } from '../earth/isoline/useIsolineInk'
import { useStrata } from '../earth/useStrata'
import { usePendulum } from '../physics/mechanics/usePendulum'
import { useTrajectory } from '../physics/mechanics/useTrajectory'
import { useInclineTool } from '../physics/mechanics/useInclineTool'
import { useBubbleInk } from '../charts/useBubbleInk'
import { useRadarInk } from '../charts/useRadarInk'
import { pickContour } from '../earth/isoline/pick'
import { comboPointAt } from '../charts/combo-point-at'
import { useComboInk } from '../charts/useComboInk'
import { useColumnInk } from '../charts/useColumnInk'
import { useNumberLine } from '../charts/useNumberLine'
import { usePlotInk } from '../charts/usePlotInk'
import { placeFlowNode } from '../../src/diagrams/flow-compose'
import type { FlowDiagramMark } from '../../src/diagrams/flow-types'
import { FlowChoice, type FlowOffer } from '../diagrams/FlowChoice'
import { SpacingOverlay } from './SpacingOverlay'
import { collectPins, type Pin } from '../drawing/DrawingPins'
import { measureIncline } from '../../src/physics/mechanics/incline-edit'
import type { InclineTrackMark } from '../../src/physics/mechanics/incline-types'
import { useAuthoring } from './useAuthoring'
import type { DrawingStyle } from '../drawing/drawing-tools'
import type { FigureMark } from '../../src/types'
import { flushSync } from 'react-dom'
import { useLayerOrigin } from './useLayerOrigin'
import { MathLayer } from '../math/MathLayer'
import { PointSnapSwitch, usePointSnapping } from './snapping/PointSnapSwitch'
import { boardBoundaries } from './snapping/boundaries'
import { pointHandle, gripMagnet, drawingPoints, type PointKeys } from './snapping/point'
import { SnapOverlay } from './snapping/SnapOverlay'
import type { Boundary } from '../../src/graphics/snap/pick'
import { PointBrowser } from '../math/PointBrowser'
import { useMathActions } from '../math/MathProvider'
import type { MathDiagramMark } from '../../src/math/types'
import { TableCanvas } from '../charts/TableCanvas'
import { InlineText, textAt, textOfLayer, type TextHit } from '../print/InlineText'
import type { SelectionTools } from './useSelection'
import { layerMotion, snapLayerMotion } from '../../src/workspace/layer-geometry'
import {
  HoverOverlay,
  layerBounds,
  measureClippedArt,
  marquee,
  partMarquee,
  pickLayer,
  selectionTargets,
  underPointer,
  SelectionOverlay,
  type Marquee,
} from './SelectionOverlay'
import { gripBox, manyParts, partSelection, pickHandle, resolveParts, togglePart } from './selection'
import { scienceKind } from '../science-catalog'
import { addLayer, hiddenLayer } from '../../src/workspace/layer-selection'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { BoardCaption, PageHandles, type FitPage } from './Artboard'
import { printPage, pageMotion, pageChanges, stretchPage, type PageEdge } from '../../src/workspace/artboard'
import type { LayerBounds, LayerBox } from '../../src/workspace/layer-geometry'
import { Cable, DraftingCompass } from 'lucide-react'
import { useCanvasZoom } from './useCanvasZoom'
import { Toolbar, ZoomMenu } from './ViewTools'
import { QuickInsert, assetKind, assetMime, draggedPiece, draggedPortrait } from '../assets/Insert'
import type { Insert } from '../objects'
import { alignDrag, type DragReadout } from './gizmo-alignment'
import { useGripHint } from './GripHint'
import { GuideLines, SelectionFrame } from './GripPrimitives'
import {gridCellText,gridTextPath,nextCell} from '../maps/grid/grid-text'
import {useGridKeys,rangeGesture,cellPick} from '../maps/grid/cell-selection'
import {gridPart,type Cell} from '../../src/maps/grid/edit'
import {kitAt,kitCellText} from '../probability/kit-text'
import {CanvasProperties} from './CanvasProperties'
import { GizmoHandles } from './GizmoHandles'
import { gizmo, movement, type Drag } from './gizmo'
import { drawingElement, positionLayers, type Drawing } from '../render'
import { mapPreview, type MapMark } from '../maps/map-preview'
import { usePreview, type Previews } from './useGestureEdit'
import { layerPreview } from './layer-preview'
import { useMaps } from '../maps/MapProvider'
import { markPath, node, round, type Document, type Tool, type Update } from '../model'
import { useWireTool } from '../circuits/useWireTool'
import type { CircuitMark } from '../../src/circuits/circuit-types'
import type { WireRange } from '../../src/circuits/circuit-edit'

import type { Reference } from '../assets/Reference'
export type StageMemory = {
  zoom?: number | null
  pan?: { x: number; y: number }
  grid?: boolean
  rulers?: RulerState
  pen?: import('./useAuthoring').PenMemory
}
interface StageProps {
  propertyStore?: import('../properties/property-store').PropertyStore
  memory: StageMemory
  saveView: () => void
  fitPage: FitPage
  reference?: Reference
  assistant: () => void
  aiState?: 'running' | 'ready'
  traceBlank: () => void
  zoomHost: HTMLDivElement | null
  help: () => void
  selectionTools: SelectionTools
  batchUpdate: CommitChanges
  doc: Document
  drawing: Drawing
  id: string
  select: (id: string, focus?: string | WireRange) => void
  focusPart?: string
  focusWire?: WireRange
  editPart: (part: string, next: import('../../src/types').FigureMark, owner?: string) => void
  editCircuit: (id: string, mark: CircuitMark, part?: string) => void
  cutWire: (id: string, range: WireRange) => void
  warn: (text: string) => void
  hidden: Set<string>
  update: Update
  discardEdit: (key: string) => void
  previews: Previews
  placeMap: (id: string, x: number, y: number, key: string) => CommitResult
  tool: Tool
  setTool: (t: Tool) => void
  preview: boolean
  style: DrawingStyle
  add: (mark: FigureMark) => void
  more: () => void
  insert: Insert
}
type Gesture = {
  modifiers?: (e: KeyboardEvent) => void
  rollback?: () => void
  x: number
  y: number
  move?: (dx: number, dy: number, e: PointerEvent<HTMLDivElement>) => void
  finish?: (dx: number, dy: number, e: PointerEvent<HTMLDivElement>) => void
  cancel?: () => void
}
export function Stage({
  propertyStore,
  memory,
  saveView,
  fitPage,
  reference,
  traceBlank,
  assistant,
  aiState,
  zoomHost,
  help,
  style,
  selectionTools: t,
  batchUpdate,
  discardEdit,
  doc,
  drawing,
  id,
  select,
  focusPart,
  focusWire,
  editPart,
  editCircuit,
  cutWire,
  warn,
  hidden,
  update,
  previews,
  placeMap,
  tool,
  setTool,
  preview,
  add,
  insert,
  more,
}: StageProps) {
  const board = useRef<HTMLDivElement>(null),
    guides = useRef<SVGSVGElement>(null),
    selectedInk = useRef<SVGGElement>(null)
  const host = useRef<HTMLDivElement>(null),
    layer = useRef<HTMLDivElement>(null),
    gesture = useRef<Gesture | null>(null)
  const dropPreview = useDropPreview(doc)
  const [space, setSpace] = useState(false),
    [grid, toggle] = useState(memory.grid ?? false)
  const [rulers, setRulers] = useState<RulerState>(() => memory.rulers ?? emptyRulers())
  const snapLines = rulers.visible ? rulers.lines : []
  const toggleRulers = () => setRulers((q) => ({ ...q, visible: !q.visible }))
  const [drop, outlineDrop] = useState<{ x: number; y: number; plan?: DropPlan; saved?: ElementInfo }>()
  const [viewport, resize] = useState({ w: 0, h: 0 }),
    [{ zoom, pan }, setCamera] = useState({ zoom: memory.zoom ?? null, pan: memory.pan ?? { x: 0, y: 0 } })
  useLayoutEffect(() => {
    Object.assign(memory, { zoom, pan, grid, rulers })
    saveView()
  }, [memory, zoom, pan, grid, rulers, saveView])
  const [resizeDraft, showResize] = useState<LayerBox>()
  const [measure, measureEdges] = useState(false)
  const gripHint = useGripHint()
  const [readout, setReadout] = useState<DragReadout>()
  const [activeHandle, setActiveHandle] = useState<number>()
  const [selection, show] = useState<ReturnType<typeof gizmo> & { affected?: LayerBounds }>({ boxes: [], handles: [] })
  const [editing, write] = useState<TextHit>()
  const newText = useRef<{ source: Document; layer: string; flowIndex?: number; address?: string; grid?:Cell; kitIndex?: number } | undefined>(
    undefined,
  )
  const [continuation, offerFlow] = useState<FlowOffer>()
  const pendingFlow =
    continuation && continuation.source === doc && continuation.id === id && tool === 'select' && !preview
      ? continuation
      : undefined
  const commitFlow = (part: string, mark: FlowDiagramMark) => {
    newText.current = { source: doc, layer: id, flowIndex: mark.nodes.length - 1 }
    setTool('select')
    editPart(part, mark)
  }
  const [gap, showGap] = useState<number>()
  const [pageDraft, outlinePage] = useState<LayerBox>()
  const nativePage = printPage(doc)
  const [sweep, paintSweep] = useState<Marquee>()
  const illustrations = useIllustrations()
  const lab = useLab()
  const math = useMathActions()
  const maps = useMaps()
  const bulk = t.ids.length > 1
  const { width, height } = drawing
  const blankCanvas = !preview && !reference && !doc.marks?.length
  const fit = Math.min((viewport.w * 0.86) / width, (viewport.h - 175) / height, 2.4)
  const z = Math.max(0.05, zoom ?? fit)
  const w = width * z,
    h = height * z
  const magnetic = usePointSnapping()
  const surfaces = useRef<() => Boundary[]>(() => [])
  const pins = useRef<Pin[]>([])
  const author = useAuthoring({
    memory,
    doc,
    id,
    penFrom: t.penFrom,
    extend: (part, m, layer) => {
      setTool('select')
      editPart(part, m, layer)
    },
    pins,
    surfaces,
    magnetic,
    rulers: snapLines,
    tool,
    style,
    z,
    unit: 1,
    bounds: t.bounds,
    cancel: () => setTool('select'),
    add: (mark, writing, separate, pair) => {
      if (pair && !t.owner(pair.from.layer) && mark.type === 'drawingGuide' && mark.guides?.[0]) {
        const parent = node(doc, pair.from.layer)
        if (parent?.type === 'inclineTrack') {
          const { key, next } = measureIncline(
            parent as InclineTrackMark,
            pair.from.key!,
            pair.to.key!,
            mark.guides[0],
            mark.fontSize ?? 18,
          )
          if (!style.repeat) setTool('select')
          editPart(key, next, pair.from.layer)
          return
        }
      }
      if (mark.type === 'flowDiagram' && !separate && id && !bulk && node(doc, id)?.type === 'flowDiagram') {
        const m = node(doc, id) as FlowDiagramMark
        const root = layer.current?.querySelector<SVGGElement>('[data-layer="' + id + '"]')
        const canvas = board.current?.getBoundingClientRect()
        const matrix = root?.getScreenCTM()
        if (matrix && canvas && root?.getClientRects().length) {
          const local = new DOMPoint(canvas.x + mark.x * z, canvas.y + mark.y * z).matrixTransform(
            matrix.inverse(),
          )
          const { part, mark: next } = placeFlowNode(m, mark.nodes[0], { x: local.x - m.x, y: local.y - m.y })
          commitFlow(part, next)
          return
        }
      }
      if (writing)
        newText.current = {
          source: doc,
          layer: String(doc.marks?.length ?? 0),
          flowIndex: mark.type === 'flowDiagram' ? 0 : undefined,
        }
      add(mark)
    },
  })
  const wire = useWireTool({
    doc,
    id,
    hidden,
    focusPart,
    focusWire,
    tool,
    z,
    preview,
    board,
    select,
    editCircuit,
    cutWire,
    warn,
  })
  const circuitSelected = node(doc, id)?.type === 'circuit'
  const sample = usePreview(previews, doc, id)
  // Numeric page edits use the same live print boundary as edge drags.
  const sheet = sample?.kind === 'paper' ? { x: 0, y: 0, w: sample.w, h: sample.h } : pageDraft
  const draft = sample?.kind === 'paper' ? undefined : sample
  const artwork = draft?.kind === 'page' ? draft.drawing : drawing
  const display = wire.sample ? undefined : artwork.display
  const displayed = wire.sample ?? display?.svg ?? artwork.svg
  const locks = t.locks.size ? t.locks : undefined
  const svg = useMemo(
    () => drawingElement(displayed, hidden, wire.sample ? undefined : artwork.text, locks),
    [displayed, hidden, wire.sample, artwork.text, locks],
  )
  const navigation = useCanvasZoom(viewport, { zoom, pan }, z, setCamera)
  const { reset, restore } = navigation
  function focusSelection() {
    const { frame, boxes } = selectionTargets(t.bounds.current, t.ids)
    if (!boxes.length) return reset()
    const scale = Math.max(
      0.05,
      Math.min(
        10,
        Math.max(60, viewport.w - 128) / Math.max(1, frame.w),
        Math.max(60, viewport.h - 172) / Math.max(1, frame.h),
      ),
    )
    navigation.jump({
      zoom: scale,
      pan: { x: scale * (width / 2 - frame.x - frame.w / 2), y: scale * (height / 2 - frame.y - frame.h / 2) },
    })
  }
  function magnify(factor: number, x = 0, y = 0) {
    // Trackpads deliver several events before React paints. Compose their
    // scales and pivots so none of the high-frequency deltas are lost.
    setCamera(({ zoom, pan }) => {
      const from = Math.max(0.05, zoom ?? fit)
      const next = Math.max(0.05, Math.min(10, from * factor))
      if (next === from) return { zoom, pan }
      return { zoom: next, pan: { x: x + ((pan.x - x) * next) / from, y: y + ((pan.y - y) * next) / from } }
    })
  }
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    )
    observer.observe(host.current!)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const release = displayImages(svg, display?.sources)
    layer.current!.replaceChildren(svg)
    return release
  }, [svg, display])
  // A wire candidate is freshly rendered from the current document, so
  // applying the previous drawing's offsets would move its siblings twice.
  const placements = wire.sample ? undefined : artwork.positions
  useLayoutEffect(() => positionLayers(svg, placements), [svg, placements])
  useLayoutEffect(() => {
    pins.current = collectPins(svg, doc, tool)
  }, [svg, doc, tool])
  useLayoutEffect(() => {
    let ink: Boundary[] | undefined
    surfaces.current = () => (ink ??= boardBoundaries(svg, doc, z, { width, height, rulers: snapLines }))
  }, [svg, doc, tool, z, width, height, rulers])
  const typing = editing?.source === svg && !preview ? editing : undefined
  const gridTyping=typing&&t.grid?gridTextPath(typing.binding.path):undefined
  const kitTyping=typing&&node(doc,typing.binding.id)?.type==='probabilityKit'&&typing.binding.path.at(-3)==='items'&&typing.binding.path.at(-1)==='text'?node(doc,typing.binding.id):undefined
  const editableLabels =
    typing &&
    ['sectionSolid', 'routeStrip', 'verticalText', 'fraction', 'columnChart', 'comboChart', 'bubbleChart', 'radarChart', 'table', 'numberLine', 'signalPlot'].includes(
      node(doc, typing.binding.id)?.type,
    )
      ? (drawing.text?.labels.filter((q) => q.id === typing.binding.id) ?? [])
      : []
  function advanceText(reverse: boolean, applying: boolean) {
    if(typing&&gridTyping&&t.grid){
      const cell=nextCell(t.grid,gridTyping,reverse)
      t.select(partSelection(id,[cellPick(cell)]))
      if(applying)newText.current={source:doc,layer:id,grid:cell}
      else write(gridCellText(svg,doc,drawing.text,id,cell,z))
      return
    }
    if(typing&&kitTyping){
      const n=kitTyping.items.length
      const row=(Number(typing.binding.path.at(-2))+(reverse?-1:1)+n)%n
      if(applying)newText.current={source:doc,layer:typing.binding.id,kitIndex:row}
      else write(kitCellText(svg,doc,drawing.text,typing.binding.id,row,z))
      return
    }
    if (!typing || editableLabels.length < 2) return
    const i = editableLabels.indexOf(typing.binding),
      n = editableLabels.length
    const next = editableLabels[(i + (reverse ? -1 : 1) + n) % n]
    const address = JSON.stringify(next.path)
    if (applying) newText.current = { source: doc, layer: next.id, address }
    else write(textOfLayer(svg, drawing.text, next.id, undefined, address))
  }
  const inkContext = {
    doc,
    id,
    svg,
    z,
    enabled:
      tool === 'select' &&
      !t.framing &&
      !typing &&
      !preview &&
      !bulk &&
      !t.menu &&
      !pendingFlow &&
      !hiddenLayer(id, hidden),
    editPart,
    warn,
  }
  const table = node(doc, id)
  // Ordinary selection exposes the outer corners alongside the native
  // controls. S still isolates the whole layer for precision scaling.
  const canScaleDirect = !focusPart && !focusWire && activeHandle === undefined &&
    !draft && (selection.frame || table?.type === 'mathDiagram' || table?.type === 'image')
  const directSize = canScaleDirect ? t.directSize : undefined
  const scalePlan = t.sizing ?? directSize
  const affected = bulk && draft ? selection.affected : undefined
  const batchFrame = affected?.size && scalePlan ? selectionTargets(affected, t.ids).frame : undefined
  const cornerPlan = !scalePlan && !focusPart && !focusWire && activeHandle === undefined &&
    !draft && t.directSize && selection.boxes[0] ? (
      table?.type==='worldMap'||table?.type==='koreaMap'
        ? layerResize(doc,[id],new Map([[id,selection.boxes[0]]]))
        : table?.type==='rect'||table?.type==='text'? t.directSize:undefined
    ) : undefined
  const editableTable = inkContext.enabled && table?.type === 'table' && !table.from && table.rows?.length > 0
  const tableOrigin = useLayerOrigin(editableTable ? (table as { x: number; y: number }) : undefined, id, svg, z)
  const editableMath = inkContext.enabled && !resizeDraft && table?.type === 'mathDiagram' && !table.locked && !space
  const mathOrigin = useLayerOrigin(editableMath ? (table as MathDiagramMark) : undefined, id, svg, z)
  const ruler = useNumberLine(inkContext)
  const graph = usePlotInk({ ...inkContext, selected: t.plotPoints, links: t.plotLinks, format: t.formatPoints, enlarge: t.enlargePoints })
  const incline = useInclineTool({ ...inkContext, focusPart })
  const columns = useColumnInk({ ...inkContext, focusPart, select })
  const motion = useTrajectory({ ...inkContext, focusPart })
  const swing = usePendulum({ ...inkContext, focusPart })
  const contour = useIsolineInk({ ...inkContext, focusPart })
  const geology = useStrata({ ...inkContext, focusPart, select })
  const venn = useVennInk({ ...inkContext, select })
  const combo = useComboInk({ ...inkContext, focusPart, select })
  const bubbles = useBubbleInk(inkContext)
  const radar = useRadarInk({ ...inkContext, focusPart, select })
  const gridInk = useGridInk({...inkContext,m:inkContext.enabled&&!t.owner(id)?t.grid:undefined})
  const quakeInk=useSeismicInk({...inkContext,keys:t.parts.map(q=>q.focus),m:inkContext.enabled&&!t.owner(id)&&t.quake?.type==='seismicMap'?t.quake:undefined})
  const profileInk=useProfileInk({...inkContext,edit:t.editProfile,keys:t.parts.map(p=>p.focus),m:inkContext.enabled&&!t.owner(id)?t.profile:undefined})
  const plot = [profileInk,quakeInk,gridInk,contour, radar, bubbles, combo, venn, geology, swing, motion, ruler, columns, incline].find((tool) => tool.bar) ?? graph
  function beginText(hit: TextHit) {
    if (!hit.target.isConnected || hit.source !== svg) return
    cancelGesture()
    if (id !== hit.binding.id || t.multi || focusWire || tool !== 'select') select(hit.binding.id)
    write(hit)
  }
  useGridKeys(inkContext.enabled&&!plot.active&&!space?t.grid:undefined,id,t,update,(cell,seed)=>{
    const hit=gridCellText(svg,doc,drawing.text,id,cell,z)
    if(hit)beginText({...hit,seed})
  },warn)
  function gridHitAt(key:string|null){
    if(!t.grid||key===null)return
    const cell=gridPart(t.grid,selection.handles[+key]?.focus)
    if(cell?.kind==='cell')return gridCellText(svg,doc,drawing.text,id,cell,z)
  }
  function captionHitAt(key:string|null) {
    if(key===null)return
    const focus=selection.handles[+key]?.focus
    const path=t.journey&&focus?.startsWith('rsText:')?routeStripPart(t.journey,focus)?.path :
      t.profile&&focus?.startsWith('pfText:') ? profilePart(t.profile,focus)?.path :
      t.quake&&(focus?.startsWith('quakeText:')||focus?.startsWith('quakeCard:')) ? seismicPath(t.quake,focus):undefined
    if(path)return textOfLayer(svg,drawing.text,id,undefined,JSON.stringify([...markPath(id),...path,'text']))
  }
  function doubleClick(e: React.MouseEvent<HTMLDivElement>) {
    if (navigation.holding || navigation.region) return
    if (
      typing ||
      plot.active ||
      tool !== 'select' ||
      space ||
      preview ||
      e.button !== 0 ||
      (e.target as Element).closest('button,[data-slot]')
    )
      return
    const target=handleAt(e,document.elementFromPoint(e.clientX,e.clientY))
    const hit = captionHitAt(target) ?? textAt(svg, drawing.text, e.clientX, e.clientY) ??
      gridHitAt(target) ??
      kitAt(svg,doc,drawing.text,id,z,handleAt(e),selection.handles,e.clientX,e.clientY)
    if (hit) {
      e.preventDefault()
      beginText(hit)
      return
    }
    // setPointerCapture on the stage can retarget dblclick to the container.
    const grip=handleAt(e,document.elementFromPoint(e.clientX,e.clientY))
    const routeHandle=grip!==null?selection.handles[+grip]:undefined
    if(t.journey&&routeHandle?.visual?.kind==='routeGrip'&&routeHandle.visual.part==='leg'){
      const part=routeStripPart(t.journey,routeHandle.focus)
      if(part?.kind==='leg'){
        e.preventDefault()
        t.editJourney(insertStop(t.journey,part.i,part.j))
        return
      }
    }
    if(routeHandle?.visual?.kind==='mapGrip'){
      const shape=routeHandle.visual
      const road=t.road&&(shape.part==='road'||shape.part==='waypoint')
      const zone=t.zone&&(shape.part==='zoneEdge'||shape.part==='zoneNode')
      if(road||zone){
        e.preventDefault()
        const rect=guides.current!.getBoundingClientRect()
        const point={x:(e.clientX-rect.left)/z-routeHandle.x+shape.dx,y:(e.clientY-rect.top)/z-routeHandle.y+shape.dy}
        if(zone)t.editZone(shape.part==='zoneEdge'?'insert':'corner',point)
        else t.editRoad(shape.part==='road'?'insert':'corner',point)
        return
      }
    }
    if(grip!==null&&profileInk.split(e,selection.handles[+grip])){
      e.preventDefault()
      return
    }
    if(grip!==null&&contour.edit(e,selection.handles[+grip])){
      e.preventDefault()
      return
    }
    if (t.path && id) {
      const r = guides.current!.getBoundingClientRect()
      const nearest = selection.handles.find(
        (h) =>
          h.visual?.kind === 'curveKnot' &&
          h.focus?.startsWith('knots:' + t.path!.i + ':') &&
          Math.hypot(h.x * z + r.left - e.clientX, h.y * z + r.top - e.clientY) <= 7,
      )
      if (nearest && t.path.points && t.parts.some((p) => p.focus === nearest.focus)) {
        e.preventDefault()
        t.changePath(nearest.visual?.kind === 'curveKnot' && nearest.visual.smooth ? 'corner' : 'smooth')
        return
      }
    }
    const raw = underPointer(svg, e.clientX, e.clientY)[0]
    if (raw && id && !bulk && !t.owner(id)) {
      const group = node(doc, id)
      if (isRoadLab(group)) {
        const i = group.marks.findIndex(part => part.type === 'group' && part.name === roadSceneName)
        const scene = id + '.' + i
        if (raw === scene || raw.startsWith(scene + '.')) {
          e.preventDefault()
          lab.edit(roadSettings(group), markPath(id), group)
          return
        }
      }
    }
    if (raw && raw === id && !bulk && !t.owner(id)) {
      const mark = node(doc, id)
      if (mark.type === 'suspensionLab') {
        e.preventDefault()
        lab.edit(mark as SuspensionLabMark, markPath(id))
        return
      }
      if (mark.type === 'mathDiagram') {
        e.preventDefault()
        math.edit(mark as MathDiagramMark, markPath(id))
        return
      }
      if (asPlate(mark)) {
        e.preventDefault()
        illustrations.edit(mark, markPath(id))
        return
      }
      if (mark.type === 'koreaMap' || mark.type === 'worldMap') {
        e.preventDefault()
        maps.edit(mark as MapMark, markPath(id), batchUpdate)
        return
      }
    }
    if (raw === id && t.framing) {
      t.toggleFrame()
      return
    }
    if (raw === id && t.path && !t.path.points) {
      t.changePath('edit')
      return
    }
    if (raw && id && raw.startsWith(id + '.'))
      select(
        raw
          .split('.')
          .slice(0, id.split('.').length + 1)
          .join('.'),
      )
  }
  useLayoutEffect(() => {
    if (editing && editing.source !== svg) write(undefined)
    const target = newText.current
    if (!target || target.source === doc) return
    newText.current = undefined
    if (target.layer !== id) return
    const hit = target.grid?gridCellText(svg,doc,drawing.text,id,target.grid,z):target.kitIndex!=null?kitCellText(svg,doc,drawing.text,id,target.kitIndex,z):textOfLayer(svg, drawing.text, target.layer, target.flowIndex, target.address)
    if (hit) write(hit)
  }, [doc, svg, drawing.text, editing, id])
  const liveMap = useMemo(() => {
    const m = node(doc, id)
    if (m?.type === 'worldMap' || m?.type === 'koreaMap') return mapPreview(svg, id, m as MapMark)
  }, [svg, doc, id])
  useLayoutEffect(() => () => liveMap?.clear(), [liveMap])
  // Large elevation sheets can have thousands of knots. Only materialize
  // tangent controls for the curve(s) with an active sub-selection.
  const contourKeys = t.grid
    ? t.parts.map(p=>p.focus).filter(k=>/^g(Line|Knot|Label):/.test(k)).join('|')
    : table?.type === 'isolineMap'
    ? (t.parts.length ? t.parts.map(p => p.focus) : [focusPart ?? '']).join('|')
    : undefined
  const isolated = draft?.kind === 'layer'
  const liveLayer = useMemo(() => isolated ? layerPreview(svg) : undefined, [isolated, svg])
  useLayoutEffect(() => () => liveLayer?.clear(), [liveLayer])
  useLayoutEffect(() => {
    if (draft?.kind === 'layer') liveLayer?.show(draft)
    if (draft?.kind === 'map') liveMap?.show(node(draft.doc, id) as MapMark, draft.moveOnly)
    else liveMap?.clear()
  }, [liveLayer, id, liveMap, draft])
  // Layer bounds are in SVG units. A zoom, a selection change or a transient
  // edit only needs the active handles, not a walk of the entire document.
  const measured = useRef<{ svg: SVGSVGElement; drawing: Drawing } | undefined>(undefined)
  useLayoutEffect(() => {
    const measure = () => {
      const previous = measured.current?.svg === svg ? measured.current.drawing : undefined
      const refresh = !draft && previous !== artwork
      const active = !refresh && !bulk && id ? svg.querySelector<SVGGElement>(`[data-layer="${id}"]`) : null
      measureClippedArt(svg, () => {
        if (refresh) {
          // Frames sharing the SVG and scale map differ only in top-level
          // placements. Undo may remove an offset, so include both sets.
          if (previous?.scales === artwork.scales && previous.positions !== artwork.positions) {
            const moved = new Set([...(previous.positions?.keys() ?? []), ...(artwork.positions?.keys() ?? [])])
            for (const key of moved) {
              if (previous.positions?.get(key) === artwork.positions?.get(key)) moved.delete(key)
            }
            const bounds = new Map(t.bounds.current)
            for (const key of moved) bounds.delete(key)
            for (const [key, box] of layerBounds(doc, svg, z, moved)) bounds.set(key, box)
            t.bounds.current = bounds
          } else t.bounds.current = layerBounds(doc, svg, z)
          measured.current = { svg, drawing: artwork }
        }
        if (!draft && (id || bulk)) t.readBounds(t.bounds.current)
        if (bulk) {
          const affected = draft && layerBounds(draft.doc, svg, z, new Set(t.ids))
          show({ handles: [], boxes: [], affected })
        } else show(gizmo(draft?.doc ?? doc, id, artwork, svg, z, contourKeys?.split('|')))
      }, active ?? svg)
    }
    function fontsLoaded() {
      measured.current = undefined
      measure()
    }
    measure()
    document.fonts.addEventListener('loadingdone', fontsLoaded)
    return () => document.fonts.removeEventListener('loadingdone', fontsLoaded)
  }, [doc, id, artwork, svg, z, draft, bulk, t.bounds, contourKeys])
  useEffect(() => {
    const wheel = (e: WheelEvent) => {
      if ((e.target as Element).closest('.plot-ink[data-paste]')) return
      e.preventDefault()
      if (gesture.current || dropPreview.pending.current || wire.isOpen || typing) return
      const rect = host.current!.getBoundingClientRect()
      if (!e.ctrlKey && !e.metaKey && (e.deltaX || e.shiftKey)) {
        const dx = e.deltaX || e.deltaY, dy = e.shiftKey ? 0 : e.deltaY
        setCamera(({ zoom, pan }) => ({ zoom, pan: { x: pan.x - dx, y: pan.y - dy } }))
        return
      }
      magnify(
        Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)),
        e.clientX - rect.left - rect.width / 2,
        e.clientY - rect.top - rect.height / 2 + 14,
      )
    }
    const key = (e: KeyboardEvent) => {
      if (e.type === 'keyup' && e.code === 'KeyZ') navigation.hold(false)
      if (e.target instanceof Element && e.target.closest('[role=combobox],[data-select-popup]')) return
      if (!e.repeat && ['Control', 'Meta', 'Shift'].includes(e.key)) {
        if (gesture.current) gesture.current.modifiers?.(e)
        else author.modifiers(e)
      }
      if (e.key === 'Alt') measureEdges(e.type === 'keydown' && !gesture.current)
      if (
        typing ||
        (e.target as Element).closest('[data-table-selection]') ||
        host.current?.parentElement?.querySelector('.ai-proof')
      )
        return
      if (
        e.type === 'keydown' &&
        !gesture.current &&
        (!e.altKey || e.code === 'KeyZ') &&
        !(e.target as Element).closest(
          'input,textarea,select,[contenteditable=true],[role=slider],[role=separator]',
        ) &&
        !document.querySelector('[role=menu]:not([data-state=closed]),[role=dialog]:not([data-state=closed])')
      ) {
        const mod = e.metaKey || e.ctrlKey
        if (!mod && e.code === 'KeyZ' && !e.isComposing) {
          if (!e.repeat) {
            if (e.shiftKey) restore?.()
            else navigation.hold(true)
          }
          e.preventDefault()
          return
        }
        if (!mod && e.shiftKey && e.code === 'KeyU' && !preview) {
          e.preventDefault()
          toggleRulers()
          return
        }
        const command =
          mod && (e.code === 'Digit0' || e.code === 'Numpad0')
            ? () => magnify(1 / z)
            : e.shiftKey && !mod && e.code === 'Digit1'
              ? reset
              : e.shiftKey && !mod && e.code === 'Digit2' && !preview
                ? focusSelection
                : e.shiftKey && !mod && e.code === 'KeyG' && !preview
                  ? () => toggle(!grid)
                  : ['Equal', 'NumpadAdd'].includes(e.code)
                    ? () => magnify(1.25)
                    : ['Minus', 'NumpadSubtract'].includes(e.code)
                      ? () => magnify(0.8)
                      : undefined
        if (command) {
          e.preventDefault()
          command()
          return
        }
      }
      if (
        e.type === 'keydown' &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.shiftKey &&
        !e.altKey &&
        !gesture.current &&
        !preview &&
        !t.multi &&
        tool === 'select' &&
        (e.key === 'F2' || e.key === 'Enter') &&
        id &&
        ['text', 'verticalText', 'fraction'].includes(node(doc, id)?.type) &&
        !(e.target as Element).closest('input,textarea,[role=dialog],[role=menu],[contenteditable=true]') &&
        (e.key === 'F2' || !(e.target as Element).closest('button,[role=button]')) &&
        !document.querySelector('[role=menu]:not([data-state=closed]),[role=dialog]:not([data-state=closed])')
      ) {
        const hit = textOfLayer(svg, drawing.text, id)
        if (hit) {
          e.preventDefault()
          beginText(hit)
          return
        }
      }
      if (e.key === 'Escape' && (gesture.current?.cancel || gesture.current?.rollback)) {
        cancelGesture()
        e.preventDefault()
        e.stopPropagation()
        return
      }
      // During a drag the highlighted interval is still a preview.
      if (gesture.current && (e.key === 'Backspace' || e.key === 'Delete')) {
        e.preventDefault()
        return
      }
      if (
        e.code === 'Space' &&
        !(e.target as Element).closest('input,textarea,button,[role=button],[role=dialog],[role=menu]')
      ) {
        e.preventDefault()
        setSpace(e.type === 'keydown')
      }
      if (e.type === 'keyup') setSpace(false)
    }
    const clearKeys = () => {
      measureEdges(false)
      setSpace(false)
    }
    window.addEventListener('blur', clearKeys)
    const el = host.current!
    el.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', key, true)
    window.addEventListener('keyup', key)
    return () => {
      window.removeEventListener('blur', clearKeys)
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('keyup', key)
    }
  })
  // A gesture retains its original coordinates, but edits the latest frame
  // (selection can change on pointerdown, before the first pointermove).
  const commit = useRef(update)
  const writeDrop = useRef(batchUpdate)
  useLayoutEffect(() => {
    commit.current = update
    writeDrop.current = batchUpdate
  }, [update, batchUpdate])
  function cancelGesture() {
    setActiveHandle(undefined)
    setReadout(undefined)
    gesture.current?.cancel?.()
    gesture.current?.rollback?.()
    gesture.current = null
    paintSweep(undefined)
  }
  useLayoutEffect(() => {
    window.addEventListener('blur', cancelGesture)
    return () => {
      window.removeEventListener('blur', cancelGesture)
      // A dependent preview can replace the SVG. Keep its handle captured.
      // Translations depend on the nodes present at pointerdown.
      if (gesture.current?.cancel) {
        gesture.current.cancel()
        gesture.current = null
      }
    }
  }, [svg, doc, z, tool, preview, focusWire])
  function boxGesture(x: number, y: number, add: boolean, deep: boolean, contain: boolean) {
    const rect = svg.getBoundingClientRect(),
      a = (x - rect.x) / z,
      b = (y - rect.y) / z
    // The selection tint can cover the whole page. Only the controls need
    // to repaint as the pointer crosses objects, including the first row.
    const ink = selectedInk.current!
    ink.style.willChange = 'transform'
    const clear = () => {
      ink.style.removeProperty('will-change')
      paintSweep(undefined)
    }
    const choose = (dx: number, dy: number) => {
      if (deep && t.inside) {
        const draft = partMarquee(selection.handles, t.parts, add, contain, {
          x: Math.min(a, a + dx),
          y: Math.min(b, b + dy),
          w: Math.abs(dx),
          h: Math.abs(dy),
        })
        if (draft) return draft
      }
      const draft = marquee(t.bounds.current, a, b, dx, dy, add ? t.ids : [], deep, contain)
      return t.locks.size ? { ...draft, ids: draft.ids.filter((id) => !t.owner(id)) } : draft
    }
    gesture.current = {
      x,
      y,
      ...frameGesture({
        cancel: clear,
        move: (dx, dy) => {
          const draft = Math.hypot(dx, dy) * z >= 3 ? choose(dx, dy) : undefined
          flushSync(() => paintSweep(draft))
        },
        finish: (dx, dy) => {
          clear()
          if (Math.hypot(dx, dy) * z >= 3) {
            const draft = choose(dx, dy)
            if (draft.parts) t.select(partSelection(id, draft.parts))
            else t.choose(draft.ids)
          } else if (!add) select(deep && t.inside ? id : '')
        },
      }),
    }
  }
  function translation(x: number, y: number, ids: string[], drag: Drag) {
    return {
      x,
      y,
      ...translateLayers(
        svg, board.current!, selectedInk.current!, ids, z, selectionTargets(t.bounds.current, ids), snapLines,
        (lines) => setReadout(lines.length ? { x: 0, y: 0, lines } : undefined),
        drag, (changes) => writeDrop.current(changes), dropPreview.drop,
      ),
    }
  }
  function batchGesture(x: number, y: number) {
    const drag = layerMotion(doc, t.ids)
    if (!drag) {
      warn(tr('선택한 레이어 중 데이터로 위치가 결정되는 항목이 있어 함께 이동할 수 없습니다.'))
      return
    }
    gesture.current = translation(x, y, t.ids, drag)
  }
  function handleAt(e: React.MouseEvent<HTMLDivElement>, target?:Element|null) {
    const key = (target ?? e.target as Element).closest('[data-handle]')?.getAttribute('data-handle') ?? null
    if (key === null) return key
    const kind=selection.handles[+key]?.visual?.kind
    if(kind==='isoTrace'){
      const r=guides.current!.getBoundingClientRect()
      return String(pickContour(selection.handles,+key,z,e.clientX-r.left,e.clientY-r.top))
    }
    if(kind!=='comboNode')return key
    const r = guides.current!.getBoundingClientRect()
    return String(comboPointAt(selection.handles, +key, focusPart, z, e.clientX - r.left, e.clientY - r.top))
  }
  function context(e: React.MouseEvent<HTMLDivElement>) {
    if (preview || typing || (e.target as Element).closest('button,[data-slot]')) return
    const el = e.target as Element
    // Chromium on macOS also sends contextmenu for Control + primary press.
    // The initiating pointerdown handles deep selection or disables snapping.
    // Wire mode uses Control-click as a component palette shortcut.
    if (tool !== 'wire' && e.ctrlKey && e.button === 0) {
      e.preventDefault()
      return
    }
    if (plot.active) {
      e.preventDefault()
      plot.finish()
      return
    }
    const key = handleAt(e)
    const h = key ? selection.handles[+key] : undefined
    const text = tool === 'select' ? captionHitAt(key) ?? textAt(svg, drawing.text, e.clientX, e.clientY) : undefined
    if(tool==='select'&&(table?.type==='seismicMap'||table?.type==='terrainProfile')){
      const profile=table.type==='terrainProfile'
      const p=profile?profileInk.at(e):quakeInk.at(e),under=underPointer(svg,e.clientX,e.clientY)
      if(p&&(h?.focus?.startsWith(profile?'pf':'quake')||(!h&&!text&&(!under.length||under[0]===id)&&p.x>=0&&p.y>=0&&p.x<=table.width&&p.y<=table.height))){
        const pick=h?.focus?t.parts.some(v=>v.focus===h.focus)?undefined:partSelection(id,[pickHandle(h)]):{id}
        t.context(e,pick,under,text?()=>beginText(text):undefined,p)
        return
      }
    }
    if(tool==='select'&&table?.type==='isolineMap'){
      const p=contour.at(e), under=underPointer(svg,e.clientX,e.clientY)
      if(p&&((h?.focus?.startsWith('iso'))||(!h&&!text&&(!under.length||under[0]===id)&&p.x>=0&&p.y>=0&&p.x<=table.width&&p.y<=table.height))){
        const pick=h?.focus?t.parts.some(v=>v.focus===h.focus)?undefined:partSelection(id,[pickHandle(h)]):{id}
        t.context(e,pick,under,text?()=>beginText(text):undefined,p)
        return
      }
    }
    if(tool==='select'&&t.journey&&h?.focus?.startsWith('rs')){
      t.context(e,t.parts.some(p=>p.focus===h.focus)?undefined:partSelection(id,[pickHandle(h)]),underPointer(svg,e.clientX,e.clientY),text?()=>beginText(text):undefined)
      return
    }
    if(tool==='select'&&h?.visual?.kind==='gridGrip'&&h.focus){
      const cell=text??gridHitAt(key)
      t.context(e,t.parts.some(p=>p.focus===h.focus)?undefined:partSelection(id,[pickHandle(h)]),underPointer(svg,e.clientX,e.clientY),cell?()=>beginText(cell):undefined)
      return
    }
    if(tool==='select'&&h?.visual?.kind==='kitGrip'&&h.focus&&h.visual.part==='cell'){
      const cell=text??kitAt(svg,doc,drawing.text,id,z,key,selection.handles,e.clientX,e.clientY)
      t.context(e,t.parts.some(p=>p.focus===h.focus)?undefined:partSelection(id,[pickHandle(h)]),underPointer(svg,e.clientX,e.clientY),cell?()=>beginText(cell):undefined)
      return
    }
    if (text) {
      const under = underPointer(svg, e.clientX, e.clientY)
      t.context(e, t.ids.includes(text.binding.id) ? undefined : { id: text.binding.id }, under, () =>
        beginText(text),
      )
      return
    }
    if (tool === 'pen') {
      e.preventDefault()
      if (author.points.length >= 2) author.finish()
      else author.close()
      return
    }
    if (!bulk && !h?.focus) wire.context(e)
    if (tool !== 'select') e.preventDefault()
    if (e.defaultPrevented) return
    const under = underPointer(svg, e.clientX, e.clientY)
    const picked = pickLayer(doc, under[0] ?? '', t.ids, e.ctrlKey || e.metaKey)
    if(h?.focus&&h.visual?.kind==='mapGrip'){
      const rect=guides.current!.getBoundingClientRect()
      const p=(h.visual.part==='road'||h.visual.part==='zoneEdge')?{x:(e.clientX-rect.left)/z-h.x+h.visual.dx,y:(e.clientY-rect.top)/z-h.y+h.visual.dy}:undefined
      t.context(e,t.parts.some(q=>q.focus===h.focus)?undefined:partSelection(id,[pickHandle(h)]),under,undefined,p)
    }else if (h?.focus && scienceKind(node(doc, id)?.type)) {
      t.context(
        e,
        t.parts.some((p) => p.focus === h.focus) ? undefined : partSelection(id, [pickHandle(h)]),
        under,
      )
    } else if ((picked && t.ids.includes(picked)) || el.closest('.multi-active, .resize-grip')) {
      t.context(e, t.inside ? { id } : undefined, under)
    } else t.context(e, { id: picked }, under)
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (
      !typing && !dropPreview.pending.current && !wire.isOpen &&
      (preview || tool === 'pan' || (tool === 'select' && !plot.active)) &&
      navigation.beginTouch(e, cancelGesture)
    ) return
    if (
      typing ||
      gesture.current ||
      dropPreview.pending.current ||
      wire.isOpen ||
      !e.isPrimary ||
      e.button === 2 ||
      (tool === 'wire' && e.button === 0 && e.ctrlKey) ||
      (e.target as Element).closest('button,[data-slot]')
    )
      return
    e.preventDefault()
    t.highlight(undefined)
    measureEdges(false)
    ;(document.activeElement as HTMLElement)?.blur()
    const el = e.target as Element,
      x = e.clientX,
      y = e.clientY
    e.currentTarget.setPointerCapture(e.pointerId)
    if (navigation.holding && !space && e.button === 0) {
      gesture.current = navigation.gesture(e)
      return
    }
    if (tool === 'pan' || space || preview || e.button === 1) {
      const element = board.current!
      const cancel = () => {
        element.style.removeProperty('translate')
        element.style.removeProperty('will-change')
      }
      element.style.willChange = 'translate'
      gesture.current = {
        x,
        y,
        cancel,
        move: (dx, dy) => {
          element.style.translate = `${dx * z}px ${dy * z}px`
        },
        finish: (dx, dy) => {
          cancel()
          setCamera({ zoom, pan: { x: pan.x + dx * z, y: pan.y + dy * z } })
        },
      }
      return
    }
    if (plot.active) {
      gesture.current = plot.start(e) ?? null
      return
    }
    if (tool === 'wire') {
      gesture.current = wire.press(e) ?? null
      return
    }
    if (tool !== 'select') {
      if (tool === 'text' || tool === 'verticalText') {
        const hit = textAt(svg, drawing.text, x, y)
        if (hit) {
          beginText(hit)
          return
        }
      }
      if (!svg.contains(el)) return
      const r = svg.getBoundingClientRect()
      gesture.current = author.start({ x: round((x - r.x) / z), y: round((y - r.y) / z) }, e)
      return
    }
    const resizeHit = el.closest<SVGGElement>('[data-resize-selection]')?.dataset.resizeSelection
    if (resizeHit != null && scalePlan) {
      gesture.current = {
        x,
        y,
        ...resizeGesture(scalePlan, +resizeHit, svg, z, showResize, batchUpdate, dropPreview.drop),
      }
      return
    }
    const edgeHit = el.closest<SVGGElement>('[data-page-edge]')?.dataset.pageEdge as PageEdge | undefined
    if (edgeHit && doc.page && nativePage && !id) {
      const page = doc.page
      const drag = pageMotion(doc)
      const resize = (dx: number, dy: number, p: PointerEvent) =>
        stretchPage(page, edgeHit, dx, dy, p.shiftKey, p.altKey, p.metaKey || p.ctrlKey)
      gesture.current = {
        x,
        y,
        cancel: () => outlinePage(undefined),
        move: (dx, dy, p) => outlinePage(resize(dx, dy, p)),
        finish: (dx, dy, p) => {
          outlinePage(undefined)
          if (Math.hypot(dx, dy) * z < 1) return
          try {
            batchUpdate(pageChanges(page, resize(dx, dy, p), drag))
          } catch (error) {
            warn(String((error as Error).message))
          }
        },
      }
      return
    }
    const gapHit = el.closest('[data-gap]')?.getAttribute('data-gap')
    if (gapHit != null && t.spacing) {
      const { gap, vertical } = t.spacing
      const pitch = (dx: number, dy: number, shift: boolean, free: boolean) => {
        const step = shift ? 10 : free ? 0.01 : 0.5
        return Math.min(
          2000,
          Math.max(0, round(Math.round((gap + (vertical ? dy : dx) / (Number(gapHit) + 0.5)) / step) * step)),
        )
      }
      gesture.current = {
        x,
        y,
        cancel: () => showGap(undefined),
        move: (dx, dy, p) => showGap(pitch(dx, dy, p.shiftKey, p.ctrlKey || p.metaKey)),
        finish: (dx, dy, p) => {
          showGap(undefined)
          if (Math.hypot(dx, dy) * z > 1) t.setGap(pitch(dx, dy, p.shiftKey, p.ctrlKey || p.metaKey))
        },
      }
      return
    }
    const edge = el.getAttribute('data-wire-end')
    if (edge === 'start' || edge === 'end') {
      gesture.current = wire.resize(e, edge) ?? null
      return
    }
    const index = handleAt(e)
    const deep = e.ctrlKey || e.metaKey
    const raw =
      el.closest('[data-layer]')?.getAttribute('data-layer') ??
      (bulk ? underPointer(svg, x, y)[0] : undefined) ??
      ''
    const picked = pickLayer(doc, raw, t.ids, deep)
    const press = index === null ? undefined : selection.handles[+index]
    if(!e.altKey&&t.grid&&press?.visual?.kind==='gridGrip'&&press.visual.part==='cell'){
      gesture.current=rangeGesture(e,t.grid,press,t,svg,z)??null
      return
    }
    const partPress = !!press?.focus && !!press.visual && (press.visual.kind==='mapGrip'||scienceKind(node(doc, id)?.type))
    const isPicked = partPress && t.parts.some((p) => p.focus === press?.focus)
    const stepPick = () =>
      partPress && press ? partSelection(id, [pickHandle(press)]) : { id, focusPart: press?.focus }
    const inBatch = bulk && (t.ids.includes(picked) || (!!el.closest('.multi-active') && !deep))
    // On handles Alt retains its object-specific meaning (symmetric resize,
    // detach a tangent, move a complete science diagram by a part).
    if (index === null && e.altKey && (picked || inBatch)) {
      const ids = inBatch ? t.ids : [picked]
      if (!layerMotion(doc, ids)) {
        warn(tr('위치가 데이터에 연결된 레이어는 끌어 복제할 수 없습니다. 복제 메뉴를 사용하세요.'))
        return
      }
      gesture.current = {
        x,
        y,
        ...copyDrag(svg, t.bounds.current, ids, z, t, paintSweep, setReadout, snapLines, dropPreview.drop),
      }
      return
    }
    if (inBatch && (!e.shiftKey || t.ids.includes(picked))) {
      batchGesture(x, y)
      if (picked && (e.shiftKey || deep || t.ids.includes(picked)) && gesture.current) {
        const g = gesture.current as Gesture,
          finish = g.finish,
          move = g.move
        let dragged = false
        g.move = (dx, dy, event) => {
          if (!dragged && Math.hypot(dx, dy) * z < 3) return
          dragged = true
          move?.(dx, dy, event)
        }
        g.finish = (dx, dy, event) => {
          if (!dragged && Math.hypot(dx, dy) * z < 3) {
            g.cancel?.()
            t.choose(e.shiftKey ? addLayer(t.ids, picked, true) : [picked])
          } else finish?.(dx, dy, event)
        }
      }
      return
    }
    if (e.shiftKey && index === null && picked && (!id || picked !== id || bulk)) {
      gesture.current = { x, y, finish: () => t.choose(addLayer(t.ids, picked, true)) }
      return
    }
    if (index === null && deep && t.inside && (!picked || picked === id)) {
      boxGesture(x, y, e.shiftKey, true, e.altKey)
      return
    }
    const singleToggle = e.shiftKey && index === null && picked === id && !!id
    const moveWhole = e.altKey && partPress && !press?.handlesAlt && press?.visual?.kind !== 'curveTangent'
    const hit = index === null && !e.shiftKey ? wire.pick(e) : undefined
    if (index === null && !picked && !hit) {
      boxGesture(x, y, e.shiftKey, deep, e.altKey)
      return
    }
    const join = !!isPicked && t.parts.length > 1 && !moveWhole
    const extend = (e.shiftKey || (deep && (press?.visual?.kind === 'mapGrip'||press?.visual?.kind === 'kitGrip'||press?.visual?.kind==='gridGrip'||press?.focus?.startsWith('quake')||press?.focus?.startsWith('rs')||press?.focus?.startsWith('pf')||press?.visual?.kind==='sectionGrip'||press?.visual?.kind==='curveKnot'||press?.visual?.kind==='plotInsetGrip'||press?.visual?.kind.startsWith('iso')))) && partPress && !moveWhole && !press?.keepSelection
    let delayed = extend && !join
    const subjects = join ? resolveParts(selection.handles, t.parts) : []
    let drag: Drag | undefined
    let inserted: { x: number; y: number } | undefined
    let key = id
    let range: WireRange | undefined
    if (moveWhole) {
      if (focusPart) select(id)
      drag = movement(doc, id)
    } else if (index !== null) {
      const handle = selection.handles[+index]
      if (e.altKey && handle?.centerDrag) drag = handle.centerDrag
      else if (join) drag = manyParts(doc, node(doc, id), subjects)
      else if (handle?.grab) {
        const bounds = guides.current!.getBoundingClientRect()
        const grab = handle.grab((x - bounds.left) / z - handle.x, (y - bounds.top) / z - handle.y)
        if (typeof grab === 'function') drag = grab
        else {
          drag = grab.drag
          inserted = grab.point
        }
      } else drag = handle?.drag
      if (handle?.visual) {
        setActiveHandle(+index)
        if (
          !join &&
          !extend &&
          !handle.keepSelection &&
          (handle.focus !== focusPart || t.parts.length > 1 || (partPress && t.parts[0]?.label !== handle.label))
        )
          t.select(stepPick())
      }
    } else if (hit?.part) {
      select(hit.id, hit.part)
      drag = hit.drag
    } else {
      key = hit?.id ?? picked
      if (key === hit?.id) range = hit.range
      if (!singleToggle && (bulk || key !== id || focusPart || (focusWire && !range))) select(key)
      drag = hit?.drag ?? movement(doc, key)
    }
    if (singleToggle && !drag) {
      gesture.current = { x, y, finish: () => select('') }
      return
    }
    const token = 'drag' + e.timeStamp
    if (drag) {
      const grip = index !== null && !moveWhole && selection.handles[+index]?.visual
      const rect = guides.current!.getBoundingClientRect()
      // Rewiring is provisional. An invalid drop or Escape leaves the document
      // and the undo stack untouched. Resolve the target in local coordinates.
      if (grip && index !== null) {
        const handle = selection.handles[+index],
          drop = handle.linkDrop
        if (drop && !join && !extend) {
          const target = (event: PointerEvent<HTMLDivElement>, tap = false) =>
            drop(
              (event.clientX - rect.left) / z - handle.x,
              (event.clientY - rect.top) / z - handle.y,
              z,
              event.shiftKey,
              tap,
            )
          gesture.current = {
            x,
            y,
            cancel: () => {
              setActiveHandle(undefined)
              setReadout(undefined)
            },
            move: (_dx, _dy, event) =>
              setReadout({
                x: event.clientX - rect.left,
                y: event.clientY - rect.top,
                lines: [],
                link: target(event).preview,
              }),
            finish: (dx, dy, event) => {
              const tap = Math.hypot(dx, dy) * z < 3
              const { apply: result, offer } = target(event, tap)
              if (offer && host.current) {
                const r = host.current.getBoundingClientRect()
                if (
                  event.clientX >= rect.left &&
                  event.clientX <= rect.right &&
                  event.clientY >= rect.top &&
                  event.clientY <= rect.bottom
                )
                  offerFlow({ source: doc, id, create: offer, x: event.clientX - r.x, y: event.clientY - r.y })
                return
              }
              if (tap) {
                if (handle.click)
                  commit.current(typeof handle.click === 'function' ? handle.click() : handle.click)
                return
              }
              if (result) editPart(result.part, result.mark)
            },
          }
          return
        }
      }
      const whole =
        !hit && !grip && (index === null || moveWhole) && key && t.bounds.current.has(key)
          ? selectionTargets(t.bounds.current, [key])
          : undefined
      const anchor = grip && index !== null ? selection.handles[+index] : undefined
      const kind = node(doc, key)?.type
      const point = anchor && (inserted || pointHandle(anchor, kind)) && subjects.every((h) => pointHandle(h, kind))
      const magnet = magnetic && point
        ? gripMagnet(inserted ? { ...anchor, ...inserted } : anchor, subjects, z, (moving, mapDetail) =>
            boardBoundaries(svg, doc, z, { width, height, rulers: snapLines, skip: key, moving, mapDetail }))
        : undefined
      type Sample = PointKeys & { clientX: number; clientY: number }
      let latest: { dx: number; dy: number; event: Sample } | undefined
      const move = (dx: number, dy: number, e: Sample, end = false) => {
        if (grip && index !== null) {
          if (magnet && !end) latest = { dx, dy, event: e }
          const hit = magnet?.(dx, dy, e)
          const snap = hit ? { dx: hit.dx, dy: hit.dy, lines: [] } : alignDrag(
            selection.handles,
            +index,
            dx,
            dy,
            z,
            e.shiftKey,
            e.metaKey || e.ctrlKey,
            focusPart,
            subjects,
            snapLines,
          )
          if (!end) setReadout({ x: e.clientX - rect.left, y: e.clientY - rect.top, lines: snap.lines, snap: hit?.snap })
          try {
            commit.current(drag(snap.dx, snap.dy, !hit && e.shiftKey, e.metaKey || e.ctrlKey, e.altKey), token)
          } catch (error) {
            warn((error as Error).message)
          }
        } else {
          if (whole) {
            const snap = snapLayerMotion(
              whole.frame,
              whole.peers,
              dx,
              dy,
              z,
              e.shiftKey,
              e.ctrlKey || e.metaKey,
              snapLines,
            )
            if (!end) setReadout({ x: e.clientX - rect.left, y: e.clientY - rect.top, lines: snap.lines })
            dx = snap.dx
            dy = snap.dy
          } else if (e.shiftKey && index === null && !hit) {
            if (Math.abs(dx) > Math.abs(dy)) dy = 0
            else dx = 0
          }
          commit.current(drag(dx, dy), token)
        }
      }
      const target = node(doc, key)
      const map = target?.type === 'worldMap' || target?.type === 'koreaMap'
      if (!hit && map && index === null) {
        // This is a rigid translation. Keep the drawing and handles on their
        // own composited layers; no React update, geometry reads or draft per sample.
        const groups = Array.from(svg.querySelectorAll<SVGGElement>(`[data-layer="${key}"] > g`))
        const gizmo = guides.current!
        const nodes = [...groups, gizmo]
        for (const n of nodes) n.style.willChange = 'transform, translate'
        const cancel = () => {
          for (const n of nodes) {
            n.style.removeProperty('translate')
            n.style.removeProperty('will-change')
          }
        }
        gesture.current = {
          x,
          y,
          cancel,
          move: (dx, dy) => {
            for (const group of groups) group.style.translate = `${dx}px ${dy}px`
            gizmo.style.translate = `${dx * z}px ${dy * z}px`
          },
          finish: (dx, dy) => {
            if (Math.hypot(dx, dy) * z <= 1) return cancel()
            dropPreview.drop(() => placeMap(key, round(target.x + dx), round(target.y + dy), token), cancel)
          },
        }
        return
      }
      if (whole && !singleToggle && !map && layerMotion(doc, [key])) {
        gesture.current = translation(x, y, [key], drag)
        return
      }
      let moved = false
      gesture.current = {
        x,
        y,
        rollback: () => discardEdit(token),
        modifiers: (e) => {
          if (!latest) return
          const {dx, dy, event} = latest
          move(dx, dy, {
            clientX: event.clientX, clientY: event.clientY, pointerType: event.pointerType, altKey: event.altKey,
            ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey,
          })
        },
        move: (dx, dy, e) => {
          if (!moved && Math.hypot(dx, dy) * z <= 1) return
          // Keep a group drag together, but let a click drill into a single handle.
          if ((extend || join) && !moved && Math.hypot(dx, dy) * z < 4) return
          if (delayed) {
            // Shift distinguishes a click from a constrained drag. Publish
            // its target before the first change captures the undo frame.
            flushSync(() => t.select(stepPick()))
            delayed = false
          }
          // A wire click targets just the span. Dragging still moves the circuit.
          if (
            (range || (index !== null && selection.handles[+index]?.click)) &&
            !moved &&
            Math.hypot(dx, dy) * z < 4
          )
            return
          moved = true
          move(dx, dy, e)
        },
        finish: (dx, dy, e) => {
          const handle = index === null || moveWhole ? undefined : selection.handles[+index]
          if (singleToggle && !moved && Math.hypot(dx, dy) * z < 4) {
            select('')
            return
          }
          if (extend && !moved && press && Math.hypot(dx, dy) * z < 4) {
            t.select(togglePart({ id, focusPart, parts: t.parts }, press))
            return
          }
          if (join && !moved && Math.hypot(dx, dy) * z < 4) {
            t.select(stepPick())
            return
          }
          if (handle?.click && !join && !moved && Math.hypot(dx, dy) * z < 4)
            commit.current(typeof handle.click === 'function' ? handle.click() : handle.click)
          else if (handle?.visual && (moved || Math.hypot(dx, dy) * z > 1)) move(dx, dy, e, true)
          else if (range && !moved && Math.hypot(dx, dy) * z < 4) select(key, range)
          else if (moved || Math.hypot(dx, dy) * z > 1) move(dx, dy, e, true)
        },
      }
    }
  }
  function track(e: PointerEvent<HTMLDivElement>, end = false) {
    if (navigation.touch(e, end)) return
    const g = gesture.current
    if (!e.isPrimary) return
    if (!g) {
      if (plot.active) {
        if (!end && !space && board.current?.contains(e.target as Element)) plot.track(e)
        return
      }
      if (!end && !space && board.current?.contains(e.target as Element)) {
        if (author.magnetic || tool === 'pen' || pins.current.length) {
          const b = svg.getBoundingClientRect()
          author.move({ x: (e.clientX - b.x) / z, y: (e.clientY - b.y) / z }, e)
        }
        wire.move(e)
      }
      if (!end && tool === 'select' && !space && !preview && !typing && !t.menu) {
        const hit = (e.target as Element).closest('[data-layer]')?.getAttribute('data-layer') ?? ''
        const hovered = hit ? pickLayer(doc, hit, t.ids, e.ctrlKey || e.metaKey) : undefined
        if (hovered !== t.hover) t.highlight(hovered)
        if (e.altKey !== measure) measureEdges(e.altKey)
      }
      return
    }
    const dx = round((e.clientX - g.x) / z),
      dy = round((e.clientY - g.y) / z)
    if (end) {
      gesture.current = null
      setActiveHandle(undefined)
      setReadout(undefined)
      g.finish?.(dx, dy, e)
    } else if (g.cancel || g.rollback || Math.hypot(dx, dy) * z > 1) g.move?.(dx, dy, e)
  }
  function assetDrop(
    e: React.DragEvent<HTMLDivElement>,
    key = draggedPiece(e.dataTransfer) as string | undefined,
  ) {
    const b = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - b.left,
      y = e.clientY - b.top
    const at = { x: round(x / z), y: round(y / z) }
    return {
      x,
      y,
      at,
      plan: planPiece(
        doc,
        svg,
        bulk ? '' : id,
        key,
        at,
        z,
        Math.min(width / 660, height / 353),
        e.ctrlKey || e.metaKey,
        e.altKey,
      ),
    }
  }
  const cursor =
    space || preview || tool === 'pan'
      ? 'grab'
      : tool === 'select' && !plot.active
        ? 'default'
        : tool === 'verticalText'
          ? 'vertical-text'
          : tool === 'text'
            ? 'text'
            : 'crosshair'
  return (
    <div
      ref={host}
      className={'stage ' + (grid && !preview ? 'dots' : '')}
      data-sizing={resizeDraft || batchFrame ? true : undefined}
      onPointerDown={start}
      onDoubleClick={doubleClick}
      onContextMenu={context}
      onPointerLeave={() => t.highlight(undefined)}
      onPointerMove={(e) => track(e)}
      onPointerUp={(e) => track(e, true)}
      onPointerCancel={(e) => {
        navigation.drop(e)
        cancelGesture()
        wire.cancel()
      }}
      onLostPointerCapture={(e) => {
        if (e.target === e.currentTarget) navigation.drop(e)
        if (e.target === e.currentTarget && gesture.current) cancelGesture()
      }}
      data-loupe={navigation.holding || !!navigation.region || undefined}
      style={{ cursor }}
    >
      {navigation.region && <div className="zoom-region" style={{
        left: navigation.region.x, top: navigation.region.y, width: navigation.region.w, height: navigation.region.h,
      }}/>}
      <div
        ref={board}
        className="board"
        onDragOver={(e) => {
          if (preview) return
          const saved = draggingElement(e.dataTransfer)
          if (!saved && !e.dataTransfer.types.includes(assetMime)) return
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
          outlineDrop({ ...assetDrop(e), saved })
        }}
        onDragLeave={(e) => {
          if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
            outlineDrop(undefined)
        }}
        onDrop={(e) => {
          outlineDrop(undefined)
          const saved = draggingElement(e.dataTransfer)
          if (!preview && saved && saved.id === e.dataTransfer.getData(elementMime)) {
            e.preventDefault()
            t.place(saved, assetDrop(e).at)
            return
          }
          const kind = assetKind(e.dataTransfer.getData(assetMime))
          if (!kind || kind === 'image' || preview) return
          e.preventDefault()
          const { plan, at } = assetDrop(e, kind)
          if (plan?.edit) {
            setTool('select')
            editPart(plan.edit.key, plan.edit.mark)
          } else insert(kind, at, undefined, kind === 'examPresenter' ? draggedPortrait(e.dataTransfer) : undefined)
        }}
        onPointerLeave={() => {
          wire.leave()
          author.leave()
          plot.leave()
        }}
        style={{ width: w, height: h, marginLeft: pan.x, marginTop: pan.y - 14 }}
      >
        {!preview && (
          <BoardCaption
            width={sheet?.w ?? width}
            height={sheet?.h ?? height}
            select={() => select('')}
            bounds={t.bounds.current}
            fit={nativePage && tool === 'select' && !typing ? fitPage : undefined}
          />
        )}
        <div className="drawing" ref={layer} />
        {!preview && reference && !reference.hidden && reference.mode === 'trace' && (
          <img
            className="trace-image"
            src={reference.src}
            alt=""
            draggable={false}
            style={{ opacity: reference.opacity }}
          />
        )}
        {drop && (
          <div className="asset-target">
            {drop.saved ? (
              <div
                className="personal-preview"
                style={{ left: drop.x, top: drop.y, width: drop.saved.width * z, height: drop.saved.height * z }}
              >
                <ElementPreview blob={drop.saved.preview} />
              </div>
            ) : drop.plan ? (
              <svg width={w} height={h} className="gizmo">
                <PieceDrop plan={drop.plan} z={z} width={w} at={drop} />
              </svg>
            ) : (
              <i style={{ left: drop.x, top: drop.y }} />
            )}
          </div>
        )}
        {blankCanvas &&
          tool === 'select' &&
          !space &&
          zoom == null &&
          !pan.x &&
          !pan.y &&
          viewport.w >= 285 &&
          viewport.h >= 385 && (
            <QuickInsert
              above={h + 225 > viewport.h}
              math={() => insert('mathBlank')}
              draw={() => setTool('pen')}
              more={more}
              reference={traceBlank}
              assistant={assistant}
            />
          )}
        {editableMath && mathOrigin && (
          <MathLayer
            svg={svg}
            mark={table as MathDiagramMark}
            key={id}
            origin={mathOrigin}
            external={() => boardBoundaries(svg, doc, z, { width, height, rulers: snapLines, skip: id, origin: mathOrigin })}
            id={id}
            z={z}
            update={batchUpdate}
            warn={warn}
          />
        )}
        {editableTable && (
          <TableCanvas
            origin={tableOrigin}
            key={id}
            doc={doc}
            id={id}
            z={z}
            svg={svg}
            bindings={drawing.text}
            update={batchUpdate}
            warn={warn}
            pan={space}
          />
        )}
        {typing && (
          <InlineText
            key={typing.key}
            hit={typing}
            doc={doc}
            update={batchUpdate}
            close={() => write(undefined)}
            advance={gridTyping || editableLabels.length > 1 || kitTyping?.items.length>1 ? advanceText : undefined}
          />
        )}
        {!preview && !typing && (
          <svg ref={guides} className="gizmo" width={w} height={h} {...gripHint.events}>
            {!resizeDraft && !sweep && !space && !readout && tool === 'select' && gripHint.hint}
            <g ref={selectedInk}>
              {tool === 'select' && !plot.active && (
                <SelectionOverlay
                  bounds={affected ?? t.bounds.current}
                  ids={t.ids}
                  parts={t.parts}
                  handles={selection.handles}
                  z={z}
                  limit={w}
                  draft={sweep}
                  resize={
                    scalePlan && (
                      <ResizeFrame plan={scalePlan} box={resizeDraft ?? batchFrame} z={z} limit={w} update={batchUpdate}
                        direct={directSize ? {handles: selection.frame ? selection.handles : [], pad: selection.frame ? 4 : 0} : undefined}
                      />
                    )
                  }
                />
              )}
              {tool === 'select' &&
                !plot.active &&
                !sweep &&
                !scalePlan &&
                selection.boxes.map(({ x, y, w, h }, i) => (
                  <rect
                    key={i}
                    x={x * z}
                    y={y * z}
                    width={w * z}
                    height={h * z}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1}
                  />
                ))}
              {tool === 'select' && !plot.active && !sweep && cornerPlan && (
                <FrameSize plan={cornerPlan} z={z} limit={w} update={batchUpdate} handles={selection.handles}/>
              )}
              {tool === 'select' && !plot.active && !sweep && !scalePlan && selection.frame && (
                <SelectionFrame
                  box={selection.frame}
                  handles={selection.handles}
                  z={z}
                  detail={!!focusPart || activeHandle !== undefined}
                  limit={w}
                />
              )}
              {tool === 'select' && !id && !plot.active && !sweep && nativePage && (
                <PageHandles doc={doc} z={z} draft={sheet} />
              )}
              {tool === 'select' && !t.framing && !resizeDraft && !plot.active && !sweep && !focusWire && !(directSize && !selection.frame) && (
                <g className="object-grips">
                  <GizmoHandles
                    toggle={(h) => t.select(togglePart({ id, focusPart, parts: t.parts }, h))}
                    parts={t.parts}
                    readout={readout}
                    width={w}
                    handles={selection.handles}
                    active={activeHandle}
                    circuit={circuitSelected}
                    z={z}
                    focusPart={focusPart}
                    select={(part) => select(id, part)}
                    update={update}
                  />
                </g>
              )}
            </g>
            <GuideLines lines={readout?.lines} z={z} />
            {readout?.snap && (
              <g transform={'scale(' + z + ')'}>
                <SnapOverlay snap={readout.snap} z={z} />
              </g>
            )}
            {!sweep && !space && tool === 'select' && !plot.active && !gesture.current && (t.hover || measure) && (
              <HoverOverlay
                bounds={t.bounds.current}
                ids={t.ids}
                hover={t.hover}
                measure={measure}
                page={{ x: 0, y: 0, w: width, h: height }}
                z={z}
              />
            )}
            {!sweep && !space && tool === 'select' && !plot.active && !resizeDraft && t.spacing && (
              <SpacingOverlay
                boxes={
                  t.inside
                    ? resolveParts(selection.handles, t.parts).map(gripBox)
                    : selectionTargets(t.bounds.current, t.ids).boxes
                }
                z={z}
                value={gap}
                edit={t.setGap}
              />
            )}
            {wire.guides}
            {author.guides}
            {plot.guides}
          </svg>
        )}
      </div>
      {propertyStore && !preview && !typing && tool==='select' && !plot.active && !bulk && id &&
        !focusWire && !t.owner(id) && !hiddenLayer(id,hidden) && t.bounds.current.has(id) &&
        <CanvasProperties store={propertyStore} tools={t} type={node(doc,id).type} frame={t.bounds.current.get(id)!}
          z={z} pan={pan} view={viewport} page={drawing} update={batchUpdate}>
          {table.type === 'suspensionLab' && !lab.open && !focusPart && !t.framing &&
            <CanvasLab key={id + ':' + table.time} m={table as SuspensionLabMark} svg={svg} id={id} />}
          {(isLaboratory(table) || isRoadLab(table)) && !lab.open && !focusPart && !t.framing &&
            <CanvasExperiment key={id + ':' + (table.parameters.spec.state.position ?? table.parameters.spec.state.time)}
              group={table} svg={svg} id={id} update={update} />}
          {editableMath && (
            <button className="math-edit-button" type="button" aria-label={tr('수학 작도 편집')} data-ui-hint=""
              onClick={() => math.edit(table as MathDiagramMark, markPath(id), math.selected[0])}>
              <DraftingCompass aria-hidden />
              <span>{tr('작도')}</span>
            </button>
          )}
          {editableMath && <PointBrowser key={id} mark={table as MathDiagramMark} z={z} />}
          {(editableMath || drawingPoints(node(doc, id).type)) && <PointSnapSwitch />}
        </CanvasProperties>}
      {pendingFlow && (
        <FlowChoice
          menu={pendingFlow}
          close={() => offerFlow(undefined)}
          choose={(s) => {
            offerFlow(undefined)
            const { part, mark } = pendingFlow.create(s)
            commitFlow(part, mark)
          }}
        />
      )}
      {!preview &&
        !typing &&
        tool === 'select' &&
        !plot.active &&
        (t.framing ? (
          <div className="float draw-hint layer-frame-hint" onPointerDown={(e) => e.stopPropagation()}>
            <strong>{tr('크기 조절')}</strong>
            <span>{tr('모서리 드래그 · Alt 중심 기준')}</span>
            <button onClick={t.toggleFrame} data-ui-hint="" aria-description={tr('레이어 편집으로 돌아가기 (Esc)')}>
              {tr('완료')}
            </button>
          </div>
        ) : (
          <PathBar tools={t} />
        ))}
      {!preview && author.bar}
      {plot.bar}
      {wire.palette}
      {wire.selectionBar}
      {wire.drawing && !wire.isOpen && (
        <div className="wire-hint float">
          <Cable size={15} />
          <span>{wire.pending ? tr('다음 점을 클릭 · Enter로 끝내기') : tr('클릭 또는 드래그로 도선 그리기')}</span>
          <span>{tr('우클릭으로 소자 추가')}</span>
          <button type="button" onClick={() => setTool('select')}>
            {tr('완료')}
          </button>
        </div>
      )}
      {!preview && rulers.visible && (
        <Rulers
          state={rulers}
          change={setRulers}
          z={z}
          {...viewport}
          origin={{ x: (viewport.w - w) / 2 + pan.x, y: (viewport.h - h) / 2 + pan.y - 14 }}
          art={{ x: 0, y: 0, w: width, h: height }}
          bounds={t.bounds.current}
          active={tool === 'select' && !space && !typing && !plot.active}
        />
      )}
      <ZoomMenu
        rulers={rulers.visible}
        toggleRulers={toggleRulers}
        host={zoomHost}
        {...{ z, reset, magnify, preview, grid, toggle, restore }}
        focus={t.ids.length && !preview ? focusSelection : undefined}
      />
      {!preview && <Toolbar {...{ tool, setTool, more, help, assistant, aiState }} />}
    </div>
  )
}
