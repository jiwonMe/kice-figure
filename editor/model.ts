import { t as tr } from '../src/i18n/index'
import { deviceNames } from '../src/apparatus/apparatus-edit'
import { glassNames } from '../src/apparatus/glass-geometry'
import { scienceFormats } from './science-catalog'
import type { FigureSpec, FigureMark } from '../src/types.js'

// Only validated documents enter the editor. The recursive inspector traverses
// arbitrary Vega encodings and user-defined data fields, not only known marks.
export type Document = FigureSpec
import { at, child, parent, markPath, node, type Change, type Path, type RecordNode } from '../src/workspace/figure-path.js'
export { at, child, parent, markPath, node, type Change, type Path, type RecordNode }
export type Update = (changes: Change[], mergeKey?: string) => void
export const round = (v: number) => Math.round(v * 1000) / 1000
export { apply } from '../src/workspace/apply.js'
export function lookup(doc: Document, id: string, key: 'data' | 'scales', name?: string): Path | undefined {
  if (!name) return
  let scope = parent(id)
  for (;;) {
    const i = node(doc, scope)[key]?.findIndex((x: RecordNode) => x.name === name) ?? -1
    if (i >= 0) return [...markPath(scope), key, i]
    if (!scope) return
    scope = parent(scope)
  }
}
// In a Cartesian panel a bar orientation also determines the ranges of
// the two shared scales. Rotate their guides with them, not their data.
export function orientBars(doc: Document, id: string, orient: string): Change[] {
  const m = node(doc, id)
  const edits: Change[] = [[[...markPath(id), 'orient'], orient]]
  if ((m.orient ?? 'vertical') === orient) return edits
  const horizontal = orient === 'horizontal'
  const axes: Record<string, string> = {
    [m.valueScale]: horizontal ? 'plotX' : 'plotY',
    [[m.category].flat()[0].scale]: horizontal ? 'plotY' : 'plotX',
  }
  for (const [key, range] of Object.entries(axes)) {
    const path = lookup(doc, id, 'scales', key)
    if (path && ['plotX', 'plotY'].includes(at(doc, path).range)) edits.push([[...path, 'range'], range])
  }
  const scope = parent(id)
  node(doc, scope).marks.forEach((guide: RecordNode, i: number) => {
    if (guide.type !== 'plotGuide' || !Object.hasOwn(axes, guide.scale)) return
    const vertical = axes[guide.scale] === 'plotY'
    const far = guide.orient === 'right' || guide.orient === 'top'
    edits.push([
      [...markPath(child(scope, i)), 'orient'],
      vertical ? (far ? 'right' : 'left') : far ? 'top' : 'bottom',
    ])
  })
  return edits
}
export const names: Record<string, string> = {
  ...scienceFormats,
  mathDiagram: tr('수학 작도'),
  group: tr('그룹'),
  rect: tr('사각형'),
  symbol: tr('기호'),
  text: tr('텍스트'),
  rule: tr('선'),
  area: tr('영역'),
  line: tr('꺾은선'),
  arc: tr('원호'),
  path: tr('경로'),
  image: tr('원본 이미지'),
  plotAxis: tr('좌표축'),
  plotGuide: tr('눈금'),
  plotFrame: tr('그래프 테두리'),
  plotSeries: tr('그래프 계열'),
  worldMap: tr('세계지도'),
  koreaMap: tr('한국 행정구역'),
  barSeries: tr('막대 계열'),
  interval: tr('구간 막대'),
  intervalGuide: tr('구간 안내선'),
  plateauSeries: tr('계단형 계열'),
  swatchLegend: tr('범례'),
  sectorPattern: tr('부채꼴 패턴'),
  axisBreak: tr('축 생략'),
  arrowhead: tr('화살촉'),
  verticalText: tr('세로 글자'),
  fraction: tr('분수'),
  footnotes: tr('각주'),
  table: tr('자료표'),
  timeline: tr('연표'),
  circuit: tr('회로도'),
  nodeLink: tr('관계도'),
  ordinalCube: tr('입체 좌표'),
  stipple: tr('점 패턴'),
  hatch: tr('빗금'),
  pointLinks: tr('연결선'),
}
export function label(m: RecordNode, i: number): string {
  const value = (m.encode?.update ?? m.encode?.enter)?.text?.value
  if (m.type === 'text' && typeof value === 'string') return value
  if (m.type === 'drawingGuide' && !m.name) {
    if (m.formula) return m.formula.leader ? tr('지시선과 설명') : tr('수식')
    if (m.angles?.length) return tr('각도')
    if (m.annotations?.[0]) return m.annotations[0].box?.tail ? tr('말풍선') : tr('텍스트 상자')
    const g = m.guides?.[0]
    if (g?.kind === 'spring') return tr('용수철')
    if (g?.kind === 'wave') return tr('물결선')
    if (g?.kind === 'arrow' && g.bend) return tr('곡선 화살표')
    if (g?.kind === 'dimension') return tr('치수선')
    if (g?.kind === 'lengthArc') return tr('길이 호')
    if (g?.kind === 'line') return g.dash ? tr('점선') : tr('선분')
    return g?.kind === 'double' ? tr('양쪽 화살표') : tr('화살표')
  }
  if (m.type === 'contourDrawing' && m.shapes?.length === 1 && m.shapes[0].title && !m.name)
    return m.shapes[0].title
  if (m.type === 'circuit' && m.name === 'network') return tr('회로도')
  // Default layer names are Korean data in the document; custom names pass through.
  if (m.name) return tr(m.name)
  if (m.type === 'apparatusScene' && m.units?.length === 1)
    return tr(deviceNames[m.units[0].kind as keyof typeof deviceNames])
  if (m.type === 'glassware' && m.vessels?.length === 1)
    return tr(glassNames[m.vessels[0].kind as keyof typeof glassNames])
  if (m.type === 'group') {
    const series = m.marks?.find((m: RecordNode) => m.type === 'plotSeries')
    if (series) return series.line ? tr('꺾은선그래프') : tr('산점도')
    const bars = m.marks?.find((m: RecordNode) => m.type === 'barSeries')?.series
    if (bars?.length === 1) return bars[0].field === 'amount' ? tr('막대그래프') : bars[0].field
    if (bars?.length === 2) return bars.map((s: RecordNode) => s.label ?? s.field).join(' · ')
    return tr('그룹 {0}', i + 1)
  }
  if (m.type === 'plotGuide') {
    const part = m.part ?? Object.keys(m.parts ?? {})[0]
    return (
      tr('{0}축 {1}', (['left', 'right'].includes(m.orient) ? 'Y' : 'X'), (part === 'grid' ? tr('격자선') : part === 'ticks' ? tr('눈금') : tr('레이블')))
    )
  }
  if (m.type === 'bubbleChart' && m.dotRadius) return tr('산점도')
  return tr(names[m.type] ?? m.type)
}
export type PrimitiveTool = 'text' | 'rect' | 'rule' | 'circle'
export type ShapeTool = import('../src/drawing/free-drawing').ShapeTool
export type GuideTool = import('../src/drawing/guide-edit').GuideTool
export type DrawTool =
  | import('../src/charts/number-line-edit').ScaleTool
  | import('../src/charts/column-edit').ColumnTool
  | 'strataBox'
  | 'swing'
  | 'roundArc'
  | 'motionArc'
  | 'slope'
  | 'tableGrid'
  | 'verticalText'
  | 'fraction'
  | import('../src/charts/plot-compose').AxesTool
  | import('../src/diagrams/flow-compose').FlowTool
  | PrimitiveTool
  | ShapeTool
  | GuideTool
  | 'pen'
  | 'pencil'
export type Tool = 'select' | 'pan' | 'wire' | DrawTool
export const isDrawTool = (t: Tool): t is DrawTool => t !== 'select' && t !== 'pan' && t !== 'wire'
export function primitive(tool: PrimitiveTool, x: number, y: number, dx: number, dy: number): FigureMark {
  const click = Math.hypot(dx, dy) < 3
  const type = tool === 'circle' ? 'symbol' : tool
  const size = click ? 36 : Math.max(2, Math.hypot(dx, dy) * 2)
  const attrs =
    type === 'text'
      ? { x, y, text: '텍스트', fontSize: 18, fill: '#222222' }
      : type === 'rect'
        ? {
            x: Math.min(x, x + dx),
            y: Math.min(y, y + dy),
            width: click ? 80 : Math.max(1, Math.abs(dx)),
            height: click ? 50 : Math.max(1, Math.abs(dy)),
            fill: '#bdbdbd',
            stroke: '#333333',
            strokeWidth: 1,
          }
        : type === 'symbol'
          ? {
              x,
              y,
              shape: 'circle',
              size: round(size ** 2),
              fill: '#bdbdbd',
              stroke: '#333333',
              strokeWidth: 1,
            }
          : { x, y, x2: x + (click ? 80 : dx), y2: y + dy, stroke: '#333333', strokeWidth: 1.5 }
  return {
    type,
    encode: { update: Object.fromEntries(Object.entries(attrs).map(([key, value]) => [key, { value }])) },
  }
}
export function download(name: string, content: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
