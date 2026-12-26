import { t as tr } from '../../src/i18n/index'
import type { PanelMemory } from '../panel-memory'
import { StartDrawing } from '../assets/StartDrawing'
import type { Tool } from '../model'
import { Assets } from '../assets/Insert'
import type { Insert } from '../objects'
import { addLayer, layerRange, orderedLayers, sameParent, type LayerDrop } from '../../src/workspace/layer-selection'
import type { SelectionTools } from './useSelection'
import { memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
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
  lipidMembrane: Waypoints,
  haworth: Waypoints,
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
function layerIcon(m: RecordNode) {
  return !m.type
    ? Frame
    : m.type === 'plotGuide'
      ? ['left', 'right'].includes(m.orient)
        ? MoveVertical
        : MoveHorizontal
      : (icons[m.type] ?? Shapes)
}

export function LayerIcon({ m }: { m: RecordNode }) {
  const Icon = layerIcon(m)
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
    set((old) => {
      if (!old.size) return old
      const next = new Set([...old].filter((k) => k && !id.startsWith(k + '.')))
      return next.size === old.size ? old : next
    })
  }, [id])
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
  const selected = new Set(tools.ids)
  const visible: string[] = []
  // Rows only depend on their visual state. Read the latest selection and
  // search order at event time, even for rows skipped during reconciliation.
  const handlers = { id, tools, select, toggle, visible, moving, indicate, finishDrop, closed, set }
  const actions = useRef(handlers)
  useLayoutEffect(() => {
    actions.current = handlers
  })
  // Keep the logical order complete for search, shift-click and drag/drop
  // even when only a small part of the tree is on screen.
  const rows: RowProps[] = []
  const query = search?.toLowerCase()
  function row(m: RecordNode, key = '', i = 0, depth = 0, muted = false) {
    const text = key ? label(m, i) : tr('아트보드 1')
    const kids = m.marks as RecordNode[] | undefined
    const expanded = !closed.has(key) || !!search
    const off = hidden.has(key)
    const index = rows.length
    if (key) visible.push(key)
    rows.push({
      path: key, Icon: layerIcon(m), text, depth, owner: tools.owner(key),
      expanded: kids ? expanded : undefined, off, muted,
      primary: id === key, included: key ? selected.has(key) : !id,
      hovered: !!key && tools.hover === key, edge: insertion?.target === key ? insertion.edge : undefined,
      searching: !!search, actions,
    })
    if (expanded && kids) {
      for (let j = kids.length - 1; j >= 0; j--) row(kids[j], child(key, j), j, depth + 1, muted || off)
    }
    if (query && rows.length === index + 1 && !(text + ' ' + m.type).toLowerCase().includes(query)) {
      rows.pop()
      if (key) visible.pop()
    }
  }
  if (!assets) row(doc)
  return (
    <aside className="left">
      <div className="file-tabs">
        <button aria-pressed={!assets} onClick={() => switchTab(false)}>
          {tr('레이어')}
        </button>
        <button aria-pressed={assets} onClick={() => switchTab(true)}>
          <Component />
          {tr('에셋')}
        </button>
        <button aria-label={tr('오브젝트 추가')} data-ui-hint="" aria-description={tr('오브젝트 추가 (I)')} onClick={more}>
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
              {tr('기출 라이브러리')}
              <ChevronRight />
            </button>
          </div>
          <div className="layer-title">
            {tr('레이어')}
            {!!id && (
              <button
                data-ui-hint="" aria-description={tr('내 요소에 저장 (Ctrl/⌘ Alt K)')}
                aria-label={tr('내 요소에 저장')}
                onClick={() => tools.run('store')}
              >
                <Component />
              </button>
            )}
            <button data-ui-hint="" aria-label={tr('레이어 검색')} onClick={() => find(search === null ? '' : null)}>
              <Search />
            </button>
            <button
              data-ui-hint="" aria-label={closed.size ? tr('모두 펼치기') : tr('모두 접기')}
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
                aria-label={tr('레이어 검색')}
                autoComplete="off"
                spellCheck={false}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') find(null)
                }}
                placeholder={tr('레이어 검색')}
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              <button aria-label={tr('레이어 검색 닫기')} onClick={() => find(null)}>
                <X />
              </button>
            </div>
          )}
          <LayerList rows={rows} closed={closed}>
            {!doc.marks?.length && search === null && (
              <StartDrawing tool={tool} choose={draw} assets={() => switchTab(true)} />
            )}
          </LayerList>
        </>
      )}
    </aside>
  )
}

type RowActions = {
  id: string
  tools: SelectionTools
  select: (id: string) => void
  toggle: (id: string) => void
  visible: string[]
  moving: RefObject<string[]>
  indicate: (drop?: LayerDrop) => void
  finishDrop: () => void
  closed: Set<string>
  set: (closed: Set<string>) => void
}

type RowProps = {
  path: string
  Icon: LucideIcon
  text: string
  depth: number
  owner: string
  expanded?: boolean
  off: boolean
  muted: boolean
  primary: boolean
  included: boolean
  hovered: boolean
  edge?: LayerDrop['edge']
  searching: boolean
  actions: RefObject<RowActions>
}

// A thousand layers would otherwise mount a few thousand icon buttons and
// repaint them all after marquee selection. Match the fixed .layer height.
const rowHeight = 28
const bufferRows = 14
function LayerList({ rows, closed, children }: { rows: RowProps[]; closed: Set<string>; children: ReactNode }) {
  const tree = useRef<HTMLDivElement>(null)
  const windowed = rows.length > 160
  const [view, setView] = useState({ start: 0, end: 60 })
  const [focus, setFocus] = useState<string>()
  const [drag, setDrag] = useState<string>()
  const active = rows.findIndex(row => row.primary)
  function measure() {
    const el = tree.current
    if (!el) return
    const start = Math.max(0, Math.floor(el.scrollTop / rowHeight) - bufferRows)
    const end = Math.ceil((el.scrollTop + el.clientHeight) / rowHeight) + bufferRows
    setView(old => old.start === start && old.end === end ? old : { start, end })
  }
  useLayoutEffect(() => {
    if (!windowed) return
    const observer = new ResizeObserver(measure)
    observer.observe(tree.current!)
    return () => observer.disconnect()
  }, [windowed])
  useLayoutEffect(() => {
    const el = tree.current!
    if (!windowed) {
      el.querySelector('[data-primary]')?.scrollIntoView({ block: 'nearest' })
      return
    }
    if (active >= 0) {
      const top = active * rowHeight
      if (top < el.scrollTop) el.scrollTop = top
      else if (top + rowHeight > el.scrollTop + el.clientHeight) el.scrollTop = top + rowHeight - el.clientHeight
    }
    measure()
  }, [active, closed, windowed, rows.length])

  // Retain a keyboard focus and its two tab neighbours, and any native
  // drag source, if the user scrolls them out of the rendered range.
  const key = (target: EventTarget) => (target as Element).closest<HTMLElement>('[data-layer-id]')?.dataset.layerId
  const indices = new Set<number>()
  if (windowed) {
    for (let i = view.start; i < Math.min(view.end, rows.length); i++) indices.add(i)
    if (focus != null) {
      const i = rows.findIndex(row => row.path === focus)
      if (i >= 0) {
        if (i > 0) indices.add(i - 1)
        indices.add(i)
        if (i + 1 < rows.length) indices.add(i + 1)
      }
    }
    if (drag != null) {
      const i = rows.findIndex(row => row.path === drag)
      if (i >= 0) indices.add(i)
    }
  }
  return (
    <div className="tree scroll" ref={tree} onScroll={windowed ? measure : undefined}
      onFocusCapture={windowed ? e => setFocus(key(e.target)) : undefined}
      onBlurCapture={windowed ? () => setFocus(undefined) : undefined}
      onDragStartCapture={windowed ? e => setDrag(key(e.target)) : undefined}
      onDragEndCapture={windowed ? () => setDrag(undefined) : undefined}
    >
      {windowed ? (
        <div role="list" aria-label={tr('레이어')} style={{ position: 'relative', height: rows.length * rowHeight }}>
          {[...indices].sort((a, b) => a - b).map(i => {
            const row = rows[i]
            return (
              <div key={row.path} role="listitem" aria-setsize={rows.length} aria-posinset={i + 1}
                style={{ position: 'absolute', top: i * rowHeight, left: 0, right: 0 }}>
                <LayerRow {...row} />
              </div>
            )
          })}
        </div>
      ) : rows.map(row => <LayerRow key={row.path} {...row} />)}
      {children}
    </div>
  )
}

const LayerRow = memo(function LayerRow({
  path: key, Icon, text, depth, owner, expanded, off, muted, primary, included, hovered, edge, searching, actions,
}: RowProps) {
  const lockTitle = !owner ? tr('레이어 잠금') : owner === key ? tr('잠금 해제') : tr('상위 그룹 잠금 해제')
  return (
    <div
      data-locked={owner ? 'true' : undefined}
      data-primary={primary ? 'true' : undefined}
      data-layer-id={key}
      data-hover={hovered ? 'true' : undefined}
      data-insert={edge}
      onMouseEnter={() => actions.current.tools.highlight(key || undefined)}
      onMouseLeave={() => actions.current.tools.highlight(undefined)}
      onDragOver={(e) => {
        const { moving, indicate } = actions.current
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
        const { indicate } = actions.current
        if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
          indicate(undefined)
      }}
      onDrop={(e) => {
        const { moving, tools, finishDrop } = actions.current
        if (edge && moving.current.length) {
          e.preventDefault()
          tools.reorder(moving.current, { target: key, edge })
        }
        finishDrop()
      }}
      onContextMenu={(e) => {
        if (e.ctrlKey && e.button === 0) {
          e.preventDefault()
          return
        }
        actions.current.tools.context(e, included && !actions.current.tools.inside ? undefined : { id: key })
      }}
      className={
        'layer ' + (included ? 'picked ' : '') + (off || muted ? 'dim ' : '') + (expanded !== undefined ? 'branch' : '')
      }
      style={{ paddingLeft: depth * 16 + 3 }}
    >
      {expanded !== undefined ? (
        <button
          className="expander"
          data-ui-hint="" aria-label={expanded ? tr('접기') : tr('펼치기')}
          onClick={() => {
            const { closed, set } = actions.current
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
        data-ui-hint="" aria-description={owner ? tr('{0} · 잠김', text) : text}
        aria-disabled={!!owner}
        draggable={!!key && !searching && !owner}
        onDragStart={(e) => {
          const { moving, tools } = actions.current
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
        onDragEnd={() => actions.current.finishDrop()}
        aria-pressed={included}
        onPointerDown={(e) => {
          // On macOS the browser replaces this click with contextmenu.
          if (!owner && key && e.button === 0 && e.ctrlKey && !e.shiftKey) {
            e.preventDefault()
            const { tools } = actions.current
            tools.choose(addLayer(tools.ids, key, true))
          }
        }}
        onClick={(e) => {
          if (owner || (e.ctrlKey && !e.shiftKey && e.detail)) return
          const { tools, visible, id, select } = actions.current
          if (key && e.shiftKey && id) {
            const range = layerRange(tools.ids[0] ?? id, key, visible)
            tools.choose(e.metaKey || e.ctrlKey ? orderedLayers([...tools.ids, ...range]) : range)
          } else if (key && (e.metaKey || e.ctrlKey)) tools.choose(addLayer(tools.ids, key, true))
          else select(key)
        }}
      >
        <Icon />
        <span>{text}</span>
      </button>
      {key && (
        <button
          className={'lock ' + (owner ? 'off' : '')}
          data-ui-hint=""
          aria-label={lockTitle}
          onClick={() => actions.current.tools.toggleLock(key)}
        >
          {owner ? <Lock /> : <LockOpen />}
        </button>
      )}
      {key && (
        <button
          className={'visibility ' + (off ? 'off' : '')}
          data-ui-hint="" aria-label={off ? tr('표시') : tr('숨기기')}
          onClick={() => actions.current.toggle(key)}
        >
          {off ? <EyeOff /> : <Eye />}
        </button>
      )}
    </div>
  )
})
