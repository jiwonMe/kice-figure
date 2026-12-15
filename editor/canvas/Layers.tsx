import type { PanelMemory } from '../panel-memory'
import { StartDrawing } from '../assets/StartDrawing'
import type { Tool } from '../model'
import { Assets } from '../assets/Insert'
import type { Insert } from '../objects'
import { addLayer, layerRange, sameParent, type LayerDrop } from '../../src/workspace/layer-selection'
import type { SelectionTools } from './useSelection'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  Atom,
  CarFront,
  Waypoints,
  ChartColumnIncreasing,
  Layers3,
  ChartNoAxesCombined,
  NotebookPen,
  Bubbles,
  Newspaper,
  MessagesSquare,
  Disc3,
  Radar,
  DraftingCompass, Dices,
  ScanEye,
  ChartColumn,
  CircuitBoard,
  ChartSpline,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Circle,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Frame,
  Group,
  Image,
  Component,
  Globe2,
  MapPinned,
  ImageUp,
  LayoutGrid,
  Minus,
  Network,
  GitFork,
  BetweenHorizontalStart,
  Barcode,
  Spline,
  Telescope,
  Blend,
  Radio,
  Waves,
  Route,
  AudioLines,
  PenTool,
  FlaskConical,
  MoveRight,
  ListTree,
  MessageSquareText,
  TrainTrack,
  Timer,
  BrainCircuit,
  Dna,
  BetweenHorizontalEnd,
  Columns3,
  AlignHorizontalSpaceBetween,
  Workflow,
  Box,
  Triangle,
  ChartPie,
  ScatterChart,
  ArrowUpDown,
  ChartGantt,
  Trees,
  Beaker,
  Wind,
  Ruler,
  Mountain,
  Magnet,
  Orbit,
  Cylinder,
  PanelTop,
  Plus,
  Search,
  Shapes,
  Square,
  Table2,
  Type,
  Axis3d,
  MoveVertical,
  MoveHorizontal,
  Scan,
  TextCursorInput,
  X,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { child, label, parent, type RecordNode, type Document } from '../model'
import { Input } from '../components/ui/input'

const icons: Record<string, LucideIcon> = {
  group: Group,
  circuit: CircuitBoard,
  pedigree: GitFork,
  vesselSystem: Cylinder,
  orbitSystem: Orbit,
  molecule: Waypoints,
  electronShell: Atom,
  energyLevels: BetweenHorizontalStart,
  spectrum: Barcode,
  motionTrack: MoveHorizontal,
  suspensionLab: CarFront,
  rayDiagram: Spline,
  opticalBench: Telescope,
  fringePattern: Blend,
  wavefronts: Radio,
  oceanWave: Waves,
  statePath: Route,
  apparatusScene: AudioLines,
  contourDrawing: PenTool,
  manometer: FlaskConical,
  fieldLines: Spline,
  inductionLoop: MoveRight,
  sectionSolid: Box,
  probabilityKit: Dices,
  examCard: MessageSquareText,
  symbolLegend: ListTree,
  signalPlot: ChartSpline,
  railCircuit: TrainTrack,
  pendulum: Timer,
  nerveDiagram: BrainCircuit,
  chromosomeSet: Dna,
  intervalStrip: BetweenHorizontalEnd,
  locusTrack: Columns3,
  sarcomere: AlignHorizontalSpaceBetween,
  cladogram: GitFork,
  flowDiagram: Workflow,
  crystalCell: Box,
  latticeNetwork: Waypoints,
  tetrahedralNet: Triangle,
  radialDiagram: ChartPie,
  setDiagram: Blend,
  pointCloud: ScatterChart,
  orbitalBoxes: ArrowUpDown,
  particleScene: Atom,
  periodChart: ChartGantt,
  naturalSymbols: Trees,
  glassware: Beaker,
  windField: Wind,
  drawingGuide: Ruler,
  columnChart: ChartColumnIncreasing,
  numberLine: Ruler,
  trajectory: Spline,
  strata: Layers3,
  comboChart: ChartNoAxesCombined,
  examSpinner: Disc3,
  examPresenter: UserRound,
  examPaper: NotebookPen,
  bubbleChart: Bubbles,
  newsClip: Newspaper,
  examDialogue: MessagesSquare,
  mathDiagram: DraftingCompass,
  radarChart: Radar,
  routeStrip: Route,
  terrainProfile: Mountain,
  seismicMap: Radio,
  seismicSection: Triangle,
  gridMap: LayoutGrid,
  isolineMap: Waves,
  sedimentBlock: Layers3,
  sedimentSurface: ScanEye,
  inclineTrack: Mountain,
  fieldDiagram: Magnet,
  worldMap: Globe2,
  koreaMap: MapPinned,
  bitmapPlate: ImageUp,
  rect: Square,
  plotFrame: Square,
  plotSeries: ChartSpline,
  barSeries: ChartColumn,
  text: Type,
  verticalText: TextCursorInput,
  rule: Minus,
  symbol: Circle,
  arc: Circle,
  line: ChartSpline,
  interval: ChartColumn,
  table: Table2,
  nodeLink: Network,
  plotAxis: Axis3d,
  axisBreak: Scan,
  image: Image,
  swatchLegend: PanelTop,
}
export function LayerIcon({ m }: { m: RecordNode }) {
  const Icon = !m.type
    ? Frame
    : m.type === 'plotGuide'
      ? ['left', 'right'].includes(m.orient)
        ? MoveVertical
        : MoveHorizontal
      : (icons[m.type] ?? Shapes)
  return <Icon />
}
export function Layers({
  doc,
  id,
  select,
  tools,
  memory,
  hidden,
  toggle,
  library,
  more,
  draw,
  tool,
  insert,
}: {
  doc: Document
  id: string
  tools: SelectionTools
  memory: PanelMemory
  select: (id: string) => void
  hidden: Set<string>
  toggle: (id: string) => void
  library: () => void
  more: () => void
  tool: Tool
  draw: (t: Tool) => void
  insert: Insert
}) {
  const moving = useRef<string[]>([])
  const [insertion, indicate] = useState<LayerDrop>()
  const finishDrop = () => {
    moving.current = []
    indicate(undefined)
  }
  const [assets, switchTab] = useState(!!memory.assets)
  const [closed, set] = useState(memory.closed ?? new Set<string>()),
    [search, find] = useState<string | null>(memory.search ?? null)
  useLayoutEffect(() => {
    Object.assign(memory, { assets, closed, search })
  }, [memory, assets, closed, search])
  useEffect(() => {
    set((old) => new Set([...old].filter((k) => k && !id.startsWith(k + '.'))))
  }, [id])
  useEffect(() => {
    document.querySelector('.tree [data-primary]')?.scrollIntoView({ block: 'nearest' })
  }, [id, closed])
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.code === 'KeyF' &&
        !document.querySelector('[role=dialog],[role=menu]') &&
        !(e.target as Element).closest('input,textarea,[contenteditable=true]')
      ) {
        e.preventDefault()
        if (!assets) find('')
        requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.left .search input')?.focus())
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [assets])
  const visible: string[] = []
  function row(m: RecordNode, key = '', i = 0, depth = 0, muted = false): ReactNode {
    const text = key ? label(m, i) : '아트보드 1'
    const kids = m.marks as RecordNode[] | undefined
    const expanded = !closed.has(key) || !!search
    const off = hidden.has(key)
    const owner = tools.owner(key)
    const lockTitle = !owner ? '레이어 잠금' : owner === key ? '잠금 해제' : '상위 그룹 잠금 해제'
    if (key) visible.push(key)
    const rows =
      expanded &&
      kids
        ?.map((_, k) => {
          const j = kids.length - k - 1
          return row(kids[j], child(key, j), j, depth + 1, muted || off)
        })
        .filter(Boolean)
    if (search && !(rows && rows.length) && !`${text} ${m.type}`.toLowerCase().includes(search.toLowerCase())) {
      if (key) visible.pop()
      return null
    }
    const included = key ? tools.ids.includes(key) : !id
    return (
      <div key={key}>
        <div
          data-locked={owner ? 'true' : undefined}
          data-primary={id === key ? 'true' : undefined}
          data-layer-id={key}
          data-hover={key && tools.hover === key ? 'true' : undefined}
          data-insert={insertion?.target === key ? insertion.edge : undefined}
          onMouseEnter={() => tools.highlight(key || undefined)}
          onMouseLeave={() => tools.highlight(undefined)}
          onDragOver={(e) => {
            const ids = moving.current
            if (!key || !ids.length || ids.includes(key) || !sameParent([...ids, key])) {
              indicate(undefined)
              return
            }
            e.preventDefault()
            e.dataTransfer.dropEffect = 'move'
            const b = e.currentTarget.getBoundingClientRect()
            indicate({ target: key, edge: e.clientY < b.top + b.height / 2 ? 'above' : 'below' })
          }}
          onDragLeave={(e) => {
            if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
              indicate(undefined)
          }}
          onDrop={(e) => {
            if (insertion?.target === key && moving.current.length) {
              e.preventDefault()
              tools.reorder(moving.current, insertion)
            }
            finishDrop()
          }}
          onContextMenu={(e) => {
            if (e.ctrlKey && e.button === 0) {
              e.preventDefault()
              return
            }
            tools.context(e, included && !tools.inside ? undefined : { id: key })
          }}
          className={
            'layer ' + (included ? 'picked ' : '') + (off || muted ? 'dim ' : '') + (kids ? 'branch' : '')
          }
          style={{ paddingLeft: depth * 16 + 3 }}
        >
          {kids ? (
            <button
              className="expander"
              data-ui-hint="" aria-label={expanded ? '접기' : '펼치기'}
              onClick={() => {
                const n = new Set(closed)
                if (expanded) n.add(key)
                else n.delete(key)
                set(n)
              }}
            >
              <ChevronRight style={{ rotate: expanded ? '90deg' : '0deg' }} />
            </button>
          ) : (
            <i />
          )}
          <button
            className="name"
            data-ui-hint="" aria-description={owner ? text + ' · 잠김' : text}
            aria-disabled={!!owner}
            draggable={!!key && !search && !owner}
            onDragStart={(e) => {
              const ids = included ? tools.ids : [key]
              if (!key || owner || !sameParent(ids)) {
                e.preventDefault()
                return
              }
              moving.current = ids
              e.dataTransfer.setData('application/x-figure-layers', JSON.stringify(ids))
              e.dataTransfer.effectAllowed = 'move'
              if (!included || tools.inside) tools.choose(ids)
            }}
            onDragEnd={finishDrop}
            aria-pressed={included}
            onPointerDown={(e) => {
              // On macOS the browser replaces this click with contextmenu.
              if (!owner && key && e.button === 0 && e.ctrlKey && !e.shiftKey) {
                e.preventDefault()
                tools.choose(addLayer(tools.ids, key, true))
              }
            }}
            onClick={(e) => {
              if (owner || (e.ctrlKey && !e.shiftKey && e.detail)) return
              if (key && e.shiftKey && id) {
                const range = layerRange(tools.ids[0] ?? id, key, visible)
                tools.choose(
                  range.reduce(
                    (out, k) => addLayer(out, k),
                    e.metaKey || e.ctrlKey ? tools.ids : ([] as string[]),
                  ),
                )
              } else if (key && (e.metaKey || e.ctrlKey)) tools.choose(addLayer(tools.ids, key, true))
              else select(key)
            }}
          >
            <LayerIcon m={m} />
            <span>{text}</span>
          </button>
          {key && (
            <button
              className={'lock ' + (owner ? 'off' : '')}
              data-ui-hint=""
              aria-label={lockTitle}
              onClick={() => tools.toggleLock(key)}
            >
              {owner ? <Lock /> : <LockOpen />}
            </button>
          )}
          {key && (
            <button
              className={'visibility ' + (off ? 'off' : '')}
              data-ui-hint="" aria-label={off ? '표시' : '숨기기'}
              onClick={() => toggle(key)}
            >
              {off ? <EyeOff /> : <Eye />}
            </button>
          )}
        </div>
        {rows}
      </div>
    )
  }
  return (
    <aside className="left">
      <div className="file-tabs">
        <button aria-pressed={!assets} onClick={() => switchTab(false)}>
          레이어
        </button>
        <button aria-pressed={assets} onClick={() => switchTab(true)}>
          <Component />
          에셋
        </button>
        <button aria-label="오브젝트 추가" data-ui-hint="" aria-description="오브젝트 추가 (I)" onClick={more}>
          <Plus />
        </button>
      </div>
      {assets ? (
        <Assets
          memory={memory.catalog}
          insert={insert}
          place={tools.place}
          create={id ? () => tools.run('store') : undefined}
        />
      ) : (
        <>
          <div className="launch">
            <button onClick={library}>
              <LayoutGrid />
              기출 라이브러리
              <ChevronRight />
            </button>
          </div>
          <div className="layer-title">
            레이어
            {!!id && (
              <button
                data-ui-hint="" aria-description="내 요소에 저장 (Ctrl/⌘ Alt K)"
                aria-label="내 요소에 저장"
                onClick={() => tools.run('store')}
              >
                <Component />
              </button>
            )}
            <button data-ui-hint="" aria-label="레이어 검색" onClick={() => find(search === null ? '' : null)}>
              <Search />
            </button>
            <button
              data-ui-hint="" aria-label={closed.size ? '모두 펼치기' : '모두 접기'}
              onClick={() => set(closed.size ? new Set() : new Set(['', parent(id)]))}
            >
              {closed.size ? <ChevronsUpDown /> : <ChevronsDownUp />}
            </button>
          </div>
          {search !== null && (
            <div className="search">
              <Input
                autoFocus
                role="searchbox"
                aria-label="레이어 검색"
                autoComplete="off"
                spellCheck={false}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') find(null)
                }}
                placeholder="레이어 검색"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              <button aria-label="레이어 검색 닫기" onClick={() => find(null)}>
                <X />
              </button>
            </div>
          )}
          <div className="tree scroll">
            {row(doc)}
            {!doc.marks?.length && search === null && (
              <StartDrawing tool={tool} choose={draw} assets={() => switchTab(true)} />
            )}
          </div>
        </>
      )}
    </aside>
  )
}
