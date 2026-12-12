import { useEffect, useState, type ReactNode } from 'react'
import {
  ChartColumn,
  CircuitBoard,
  ChartSpline,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Circle,
  Eye,
  EyeOff,
  Frame,
  Group,
  Image,
  Layers3,
  Globe2,
  MapPinned,
  LayoutGrid,
  Minus,
  Network,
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
  type LucideIcon,
} from 'lucide-react'
import { child, label, parent, type RecordNode, type Document } from './model'
import { Input } from './components/ui/input'

const icons: Record<string, LucideIcon> = {
  group: Group,
  circuit: CircuitBoard,
  worldMap: Globe2,
  koreaMap: MapPinned,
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
  hidden,
  toggle,
  library,
  more,
}: {
  doc: Document
  id: string
  select: (id: string) => void
  hidden: Set<string>
  toggle: (id: string) => void
  library: () => void
  more: () => void
}) {
  const [closed, set] = useState(new Set<string>()),
    [search, find] = useState<string | null>(null)
  useEffect(() => {
    set((old) => new Set([...old].filter((k) => k && !id.startsWith(k + '.'))))
  }, [id])
  useEffect(() => {
    document.querySelector('.tree .picked')?.scrollIntoView({ block: 'nearest' })
  }, [id, closed])
  function row(m: RecordNode, key = '', i = 0, depth = 0, muted = false): ReactNode {
    const text = key ? label(m, i) : '아트보드 1'
    const kids = m.marks as RecordNode[] | undefined
    const expanded = !closed.has(key) || !!search
    const off = hidden.has(key)
    const rows =
      expanded && kids?.map((v, j) => row(v, child(key, j), j, depth + 1, muted || off)).filter(Boolean)
    if (search && !(rows && rows.length) && !`${text} ${m.type}`.toLowerCase().includes(search.toLowerCase()))
      return null
    return (
      <div key={key}>
        <div
          className={
            'layer ' + (id === key ? 'picked ' : '') + (off || muted ? 'dim ' : '') + (kids ? 'branch' : '')
          }
          style={{ paddingLeft: depth * 16 + 3 }}
        >
          {kids ? (
            <button
              className="expander"
              title={expanded ? '접기' : '펼치기'}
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
          <button className="name" title={text} onClick={() => select(key)}>
            <LayerIcon m={m} />
            <span>{text}</span>
          </button>
          {key && (
            <button
              className={'visibility ' + (off ? 'off' : '')}
              title={off ? '표시' : '숨기기'}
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
      <div className="launch">
        <button onClick={library}>
          <LayoutGrid />
          기출 라이브러리
          <ChevronRight />
        </button>
      </div>
      <div className="layer-title">
        <Layers3 />
        레이어
        <button title="레이어 검색" onClick={() => find(search === null ? '' : null)}>
          <Search />
        </button>
        <button
          title={closed.size ? '모두 펼치기' : '모두 접기'}
          onClick={() => set(closed.size ? new Set() : new Set(['', parent(id)]))}
        >
          {closed.size ? <ChevronsUpDown /> : <ChevronsDownUp />}
        </button>
        <button title="오브젝트 추가 (I)" aria-label="오브젝트 추가" onClick={more}>
          <Plus />
        </button>
      </div>
      {search !== null && (
        <div className="search">
          <Input autoFocus placeholder="레이어 검색" value={search} onChange={(e) => find(e.target.value)} />
          <button onClick={() => find(null)}>
            <X />
          </button>
        </div>
      )}
      <div className="tree scroll">{row(doc)}</div>
    </aside>
  )
}
