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
export function apply(doc: Document, changes: Change[]): Document {
  const next = structuredClone(doc)
  for (const [path, value] of changes) {
    let obj: RecordNode = next
    for (const key of path.slice(0, -1)) {
      if (!Object.hasOwn(obj, key))
        Object.defineProperty(obj, key, { value: {}, writable: true, configurable: true, enumerable: true })
      obj = obj[key]
    }
    const field = path.at(-2)
    // A chart's width/height controls its plot as well as its transparent hit area.
    // Preserve its right/bottom inset when resizing via either the inspector or the handle.
    if (
      (field === 'width' || field === 'height') &&
      path.at(-1) === 'value' &&
      path.at(-4) === 'encode' &&
      typeof value === 'number'
    ) {
      const group = at(next, path.slice(0, -4))
      const edge = field === 'width' ? 'right' : 'bottom'
      const start = field === 'width' ? 'left' : 'top'
      if (
        group.type === 'group' &&
        typeof group.plot?.[edge] === 'number' &&
        typeof group.plot[start] === 'number' &&
        typeof obj.value === 'number'
      ) {
        const inset = obj.value - group.plot[edge]
        const end = Math.max(group.plot[start] + 1, value - inset)
        group.plot[edge] = round(end)
        obj.value = round(end + inset)
        continue
      }
    }
    obj[path.at(-1)!] = value
  }
  return next
}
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
  mathDiagram: '수학 작도',
  group: '그룹',
  rect: '사각형',
  symbol: '기호',
  text: '텍스트',
  rule: '선',
  area: '영역',
  line: '꺾은선',
  arc: '원호',
  path: '경로',
  image: '원본 이미지',
  plotAxis: '좌표축',
  plotGuide: '눈금',
  plotFrame: '그래프 테두리',
  plotSeries: '그래프 계열',
  worldMap: '세계지도',
  koreaMap: '한국 행정구역',
  barSeries: '막대 계열',
  interval: '구간 막대',
  intervalGuide: '구간 안내선',
  plateauSeries: '계단형 계열',
  swatchLegend: '범례',
  sectorPattern: '부채꼴 패턴',
  axisBreak: '축 생략',
  arrowhead: '화살촉',
  verticalText: '세로 글자',
  fraction: '분수',
  footnotes: '각주',
  table: '자료표',
  timeline: '연표',
  circuit: '회로도',
  nodeLink: '관계도',
  ordinalCube: '입체 좌표',
  stipple: '점 패턴',
  hatch: '빗금',
  pointLinks: '연결선',
}
export function label(m: RecordNode, i: number): string {
  const value = (m.encode?.update ?? m.encode?.enter)?.text?.value
  if (m.type === 'text' && typeof value === 'string') return value
  if (m.type === 'drawingGuide' && !m.name) {
    if (m.formula) return m.formula.leader ? '지시선과 설명' : '수식'
    if (m.angles?.length) return '각도'
    if (m.annotations?.[0]) return m.annotations[0].box?.tail ? '말풍선' : '텍스트 상자'
    const g = m.guides?.[0]
    if (g?.kind === 'spring') return '용수철'
    if (g?.kind === 'wave') return '물결선'
    if (g?.kind === 'arrow' && g.bend) return '곡선 화살표'
    if (g?.kind === 'dimension') return '치수선'
    if (g?.kind === 'line') return g.dash ? '점선' : '선분'
    return g?.kind === 'double' ? '양쪽 화살표' : '화살표'
  }
  if (m.type === 'contourDrawing' && m.shapes?.length === 1 && m.shapes[0].title && !m.name)
    return m.shapes[0].title
  if (m.type === 'circuit' && m.name === 'network') return '회로도'
  if (m.name) return m.name
  if (m.type === 'apparatusScene' && m.units?.length === 1)
    return deviceNames[m.units[0].kind as keyof typeof deviceNames]
  if (m.type === 'glassware' && m.vessels?.length === 1)
    return glassNames[m.vessels[0].kind as keyof typeof glassNames]
  if (m.type === 'group') {
    const series = m.marks?.find((m: RecordNode) => m.type === 'plotSeries')
    if (series) return series.line ? '꺾은선그래프' : '산점도'
    const bars = m.marks?.find((m: RecordNode) => m.type === 'barSeries')?.series
    if (bars?.length === 1) return bars[0].field === 'amount' ? '막대그래프' : bars[0].field
    if (bars?.length === 2) return bars.map((s: RecordNode) => s.label ?? s.field).join(' · ')
    return `그룹 ${i + 1}`
  }
  if (m.type === 'plotGuide') {
    const part = m.part ?? Object.keys(m.parts ?? {})[0]
    return (
      (['left', 'right'].includes(m.orient) ? 'Y' : 'X') +
      '축 ' +
      (part === 'grid' ? '격자선' : part === 'ticks' ? '눈금' : '레이블')
    )
  }
  if (m.type === 'bubbleChart' && m.dotRadius) return '산점도'
  return names[m.type] ?? m.type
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
