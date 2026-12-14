import { tableDefaults, draftTable } from '../../src/charts/table-compose'
import { draftNumberLine, lineDefaults, scaleTool } from '../../src/charts/number-line-edit'
import { columnDefaults, draftColumns } from '../../src/charts/column-edit'
import { verticalDraft } from '../../src/print/vertical-text'
import { draftStrata } from '../../src/earth/strata-edit'
import { draftPendulum } from '../../src/physics/mechanics/pendulum-edit'
import { draftCircular, draftTrajectory } from '../../src/physics/mechanics/trajectory-edit'
import { draftIncline } from '../../src/physics/mechanics/incline-edit'
import {
  Table2,
  Spline,
  Mountain,
  Layers3,
  createLucideIcon,
  Circle,
  ChartColumnIncreasing,
  ChartSpline,
  SquareChartGantt,
  Axis3D,
  Divide,
  Diamond,
  RectangleHorizontal,
  Workflow,
  ScrollText,
  CaseSensitive,
  Hexagon,
  MoveRight,
  MoveHorizontal,
  PenTool,
  Pencil,
  RectangleEllipsis,
  Square,
  Star,
  Triangle,
  Type,
  Sigma,
  MessageSquare,
  Slash,
  MousePointer2,
  Hand,
  Cable,
  Proportions,
  Ruler,
  ChartNoAxesCombined,
  ArrowDownRight,
  Minus,
  type LucideIcon,
} from 'lucide-react'
import { axesTool, axesDraft, chartDefaults } from '../../src/charts/plot-compose'
import { flowDraft, flowTool } from '../../src/diagrams/flow-compose'
import { drawGuide } from '../../src/drawing/guide-edit'
import { shapeOutline } from '../../src/drawing/free-drawing'
import type { FigureMark } from '../../src/types'
import { primitive, round, type Tool, type DrawTool, type ShapeTool, type RecordNode } from '../model'

const VerticalType = createLucideIcon('VerticalType', [
  ['path', { key: 'a', d: 'M16 3v17m-3-3 3 3 3-3M4 5V3h7v2M7.5 3v7M6 10h3M5 20l2.5-7 2.5 7M6 18h3' }],
])
const Coil = createLucideIcon('Coil', [
  ['path', { key: 'a', d: 'M1 12h3c4 -21 8 21 4 0s0 -21 4 0 8 21 4 0 0 -21 4 0h3' }],
])
const Bob = createLucideIcon('SwingBob', [
  ['path', { key: 'bar', d: 'M4 3h16M12 3 6 15' }],
  ['circle', { key: 'bob', cx: '5', cy: '18', r: '3' }],
  ['path', { key: 'swing', d: 'M10 19a16 16 0 0 0 11-3M12 6V15', strokeDasharray: '2 3' }],
])
const CircleArc = createLucideIcon('CircleArc', [
  ['path', { key: 'arc', d: 'M4 17a8 8 0 0 1 16 0' }],
  ['circle', { key: 'left', cx: '4', cy: '18', r: '1.8' }],
  ['circle', { key: 'right', cx: '20', cy: '18', r: '1.8' }],
])
const Ripple = createLucideIcon('Ripple', [['path', { key: 'a', d: 'M2 12q2.5-13 5 0t5 0 5 0 5 0' }]])
const ArcArrow = createLucideIcon('ArcArrow', [['path', { key: 'a', d: 'M3 17a9 9 0 0 1 18 0m-5-4 5 4 1-6' }]])

export const definitions: Record<Tool, [string, LucideIcon, string, string]> = {
  select: ['선택', MousePointer2, 'V', '클릭해 선택 · Shift로 여러 개 선택 · 우클릭으로 작업 메뉴'],
  pan: ['이동', Hand, 'H', '캔버스를 드래그해서 이동하세요. 다른 도구에서는 Space를 누르고 드래그하세요.'],
  rect: ['사각형', Square, 'R', '드래그로 크기 지정 · Shift 정사각형 · Alt 중심 기준'],
  circle: ['원', Circle, 'O', '중심에서 바깥쪽으로 드래그해 반지름을 정하세요.'],
  ellipse: ['타원', Proportions, 'E', '대각선으로 드래그 · Shift 원 · Alt 중심 기준'],
  triangle: ['삼각형', Triangle, '', '드래그해 크기를 정하고 꼭짓점을 옮겨 모양을 다듬으세요.'],
  polygon: ['다각형', Hexagon, '', '드래그로 크기 지정 · ↑ ↓ 꼭짓점 수 변경'],
  star: ['별', Star, '', '드래그해 별을 그린 뒤 각 꼭짓점을 움직일 수 있습니다.'],
  rule: ['선', Slash, 'L', '처음부터 끝까지 드래그 · Shift 45° 단위 · Alt 중심 기준'],
  arrow: ['화살표', MoveRight, '⇧L', '시작점부터 화살촉까지 끄세요. 가운데를 당겨 곡선으로 바꿀 수 있습니다.'],
  curveArrow: [
    '곡선 화살표',
    ArcArrow,
    '⇧A',
    '양 끝을 드래그로 정하고 가운데를 끌어 휘세요. Alt로 반대쪽으로 휩니다.',
  ],
  spring: [
    '용수철',
    Coil,
    'J',
    '양 끝을 이으세요. 위쪽 손잡이는 폭, 아래쪽은 감은 횟수, 끝 쪽은 직선 길이를 조절합니다.',
  ],
  waveLine: [
    '물결선',
    Ripple,
    '⇧J',
    '양 끝을 이으세요. 마루 쪽 손잡이로 진폭을, 아래쪽 손잡이로 파동 수를 바꾸세요.',
  ],
  doubleArrow: ['양쪽 화살표', MoveHorizontal, '', '양 끝을 연결한 뒤 화살촉 크기와 표기를 정하세요.'],
  dashedLine: ['점선', Minus, '', '두 점을 드래그로 이으세요. 속성에서 곡선으로 휠 수 있습니다.'],
  dimension: ['치수선', Ruler, 'D', '두 점을 드래그 · 기울이면 사선 치수 · Alt 반대쪽 · 표기는 더블클릭'],
  angle: ['각도', ChartNoAxesCombined, 'A', '꼭짓점에서 한 변을 그린 뒤 양 끝점을 움직이세요.'],
  leader: ['지시선', ArrowDownRight, '', '가리킬 곳부터 설명 글자가 놓일 곳까지 드래그하세요.'],
  pen: ['펜', PenTool, 'P', '클릭은 직선 · 드래그는 곡선 · 시작점 클릭은 닫기 · Enter 완료'],
  pencil: ['연필', Pencil, '⇧P', '누른 채로 자유롭게 그리세요. 놓으면 편집할 수 있는 경로가 됩니다.'],
  text: ['텍스트', Type, 'T', '빈 곳을 클릭해 글자를 쓰거나 기존 글자를 클릭해 수정하세요.'],
  verticalText: [
    '세로쓰기',
    VerticalType,
    '⇧T',
    '첫 글자가 놓일 곳을 누르세요. 위아래로 끌면 글자 간격을 정할 수 있습니다.',
  ],
  fraction: ['분수', Divide, '⇧M', '가운데를 클릭해 분수를 놓거나 선을 그으세요. Tab으로 분자와 분모를 오갑니다.'],
  formula: ['수식', Sigma, 'M', '수식을 놓을 곳을 클릭하고 기호를 입력하세요.'],
  textBox: ['텍스트 상자', RectangleEllipsis, '', '대각선으로 드래그해 상자를 그리고 내용을 입력하세요.'],
  callout: ['말풍선', MessageSquare, 'B', '상자 크기를 드래그해 정하고 꼬리 끝을 옮기세요.'],
  strataBox: [
    '지층 단면',
    Layers3,
    '⇧B',
    '드래그로 단면을 만든 뒤 경계를 넣고 면마다 무늬를 고르세요. Shift 정사각형 · Alt 중심 기준',
  ],
  swing: ['진자', Bob, 'Y', '매단 곳부터 추 중심까지 드래그하세요. Shift 15° 단위 · Alt 점선 추'],
  roundArc: ['원호', CircleArc, '⇧Y', '두 끝점을 이으세요. 가운데를 당겨 원호 크기를 바꾸세요. Alt 반대쪽'],
  motionArc: [
    '포물선',
    Spline,
    '⇧K',
    '시작점에서 끝점까지 드래그한 뒤, 가운데 손잡이로 높이를 조절하세요. Shift 방향 고정',
  ],
  slope: [
    '빗면 경로',
    Mountain,
    'K',
    '드래그해 바닥이나 경사를 그리세요. 경로 위를 눌러 물체·위치점·도르래를 놓을 수 있습니다. Shift 15° 단위',
  ],
  tableGrid: [
    '자료표 그리기',
    Table2,
    'Q',
    '오른쪽에서 행과 열을 고른 뒤 드래그하세요. 셀 더블클릭으로 입력하고 Tab으로 이동합니다.',
  ],
  ruler: ['수직선', Ruler, 'N', '가로나 세로로 드래그해 축을 그리세요. 위에서 점과 구간을 골라 놓습니다.'],
  powerRuler: [
    '로그 눈금자',
    Ruler,
    '⇧N',
    '드래그해서 10의 거듭제곱 눈금자를 그리세요. 지수에 따라 눈금이 배치됩니다.',
  ],
  plotColumns: [
    '막대그래프',
    ChartColumnIncreasing,
    'C',
    '영역을 그린 뒤 막대가 닿을 곳을 클릭하거나 표를 붙여 넣으세요.',
  ],
  plotAxes: [
    '그래프 축',
    ChartSpline,
    'G',
    '드래그해 빈 그래프를 놓으세요. 점·꺾은선·곡선을 선택해 직접 그릴 수 있습니다.',
  ],
  plotPlane: ['사분면', Axis3D, '', '중앙이 원점인 좌표평면을 그리세요. Shift 정사각형 · Alt 중심 기준'],
  plotFrame: ['테두리 그래프', SquareChartGantt, '', '드래그해 영역을 정한 뒤 그래프 안에 점을 찍으세요.'],
  flowBox: ['과정 상자', Workflow, 'F', '드래그로 도형 크기 지정 · 연결점을 끌어 다음 도형 추가'],
  flowDecision: ['판단 마름모', Diamond, '⇧F', '도형을 그린 뒤 연결점을 끌어 조건에 따른 경로를 만드세요.'],
  flowOval: ['순서도 타원', Circle, '', '원하는 위치에 놓고 안쪽 글자를 입력하세요.'],
  flowStart: ['시작과 끝', RectangleHorizontal, '', '도형을 그린 뒤 연결점을 끌어 다음 단계를 추가하세요.'],
  flowDocument: ['결론 문서', ScrollText, '', '결론을 놓고 아래쪽 물결 손잡이를 끌어 깊이를 바꾸세요.'],
  flowText: ['글자 연결점', CaseSensitive, '', '테두리 없는 글자를 놓고 화살표로 연결하세요.'],
  wire: ['도선 그리기', Cable, 'W', '클릭으로 연결 · 우클릭으로 회로 소자 추가'],
}
export const families: { name: string; tools: Tool[] }[] = [
  { name: '선택', tools: ['select'] },
  { name: '화면 이동', tools: ['pan'] },
  { name: '도형', tools: ['rect', 'circle', 'ellipse', 'triangle', 'polygon', 'star'] },
  {
    name: '선과 측정',
    tools: [
      'rule',
      'arrow',
      'curveArrow',
      'doubleArrow',
      'dashedLine',
      'spring',
      'waveLine',
      'dimension',
      'angle',
      'leader',
    ],
  },
  { name: '경로', tools: ['pen', 'pencil'] },
  { name: '텍스트와 수식', tools: ['text', 'verticalText', 'formula', 'fraction', 'textBox', 'callout'] },
  {
    name: '그래프',
    tools: ['plotAxes', 'plotColumns', 'tableGrid', 'plotPlane', 'plotFrame', 'ruler', 'powerRuler'],
  },
  { name: '과학 도판', tools: ['slope', 'motionArc', 'roundArc', 'swing', 'strataBox'] },
  { name: '순서도', tools: ['flowBox', 'flowDecision', 'flowOval', 'flowStart', 'flowText', 'flowDocument'] },
  { name: '회로', tools: ['wire'] },
]
export const toolKey = (e: KeyboardEvent) => {
  const key = (e.shiftKey ? '⇧' : '') + (e.code.startsWith('Key') ? e.code.slice(3) : e.key.toUpperCase())
  return (Object.keys(definitions) as Tool[]).find((t) => definitions[t][2] && definitions[t][2] === key)
}

export const defaults = {
  ...tableDefaults,
  ...lineDefaults,
  ...chartDefaults,
  ...columnDefaults,
  columnMaximum: 100,
  strataCount: 1,
  swingRadius: 9,
  circleSweep: 90,
  verticalParens: false,
  stroke: '#222222',
  strokeWidth: 1.35,
  fill: '#d9d9d9',
  filled: true,
  dashed: false,
  fillPaths: false,
  sides: 6,
  coils: 7,
  cycles: 4,
  amplitude: 9,
  springLead: 12,
  waveLead: 0,
  fontSize: 18,
  repeat: false,
}
export type DrawingStyle = typeof defaults
export const shapeTool = (s: string): s is ShapeTool => ['ellipse', 'triangle', 'polygon', 'star'].includes(s)
export const writingTool = (t: string) =>
  flowTool(t) || ['text', 'verticalText', 'formula', 'fraction', 'textBox', 'callout', 'leader'].includes(t)
export const connectorTool = (t: string) =>
  ['arrow', 'doubleArrow', 'curveArrow', 'dashedLine', 'spring', 'waveLine'].includes(t)
export const painted = (t: string) =>
  ['pen', 'pencil', 'rule', 'rect', 'circle', 'roundArc'].includes(t) || shapeTool(t) || connectorTool(t)
export function decorate(mark: FigureMark, style: DrawingStyle, unit: number) {
  const m = mark as RecordNode
  const sw = round(style.strokeWidth * unit)
  if (m.type === 'contourDrawing') {
    const shape = m.shapes[0]
    m.strokeWidth = sw
    shape.stroke = style.stroke
    if (style.dashed) shape.dash = [round(5 * unit), round(4 * unit)]
    if (shape.fill && !style.filled) delete shape.fill
    else if (shape.closed && (shape.fill || style.fillPaths)) shape.fill = style.fill
  } else if (m.type === 'drawingGuide') {
    m.fontSize = round(style.fontSize * unit)
    m.strokeWidth = sw
    for (const a of m.annotations ?? []) if (a.text) a.fontSize = m.fontSize
    for (const g of m.guides ?? []) {
      g.strokeWidth = sw
      if (g.kind === 'dimension') continue
      g.stroke = style.stroke
      if (style.dashed && !g.dash) g.dash = [round(5 * unit), round(4 * unit)]
      if (g.kind === 'spring' || g.kind === 'wave') {
        g.coils = g.kind === 'spring' ? style.coils : style.cycles
        g.radius = round(style.amplitude * unit)
        g.lead = round((g.kind === 'spring' ? style.springLead : style.waveLead) * unit)
      }
    }
  } else if (m.encode?.update) {
    const enc = m.encode.update
    if (m.type === 'text') {
      enc.fill = { value: style.stroke }
      enc.fontSize = { value: round(style.fontSize * unit) }
    } else {
      enc.stroke = { value: style.stroke }
      enc.strokeWidth = { value: sw }
      if (style.dashed) enc.strokeDash = { value: [round(5 * unit), round(4 * unit)] }
      if (m.type !== 'rule') enc.fill = { value: style.filled ? style.fill : 'transparent' }
    }
  }
  return mark
}
export function makeDrawing(
  tool: Exclude<DrawTool, 'pen' | 'pencil'>,
  x: number,
  y: number,
  dx: number,
  dy: number,
  unit: number,
  style: DrawingStyle,
  shift: boolean,
  alt: boolean,
): FigureMark {
  if (tool === 'fraction') {
    const span = Math.abs(dx)
    return {
      type: 'fraction',
      x: round(x + dx / 2),
      y,
      align: 'center',
      numerator: '분자',
      denominator: '분모',
      fontSize: style.fontSize,
      fill: style.stroke,
      strokeWidth: style.strokeWidth,
      padding: span < 4 ? 1 : round(Math.max(0, span / 2 - style.fontSize)),
    }
  }
  if (tool === 'verticalText') return verticalDraft(x, y, style.fontSize, dy, style.verticalParens, style.stroke)
  if (tool === 'strataBox') return draftStrata(x, y, dx, dy, style.fontSize, style.strokeWidth, style.strataCount)
  if (tool === 'swing')
    return draftPendulum(x, y, dx, dy, style.fontSize, style.strokeWidth, style.swingRadius, alt, shift)
  if (tool === 'roundArc')
    return draftCircular(
      x,
      y,
      dx,
      dy,
      style.fontSize,
      style.strokeWidth,
      style.stroke,
      (alt ? 1 : -1) * style.circleSweep,
      style.dashed,
    )
  if (tool === 'motionArc') return draftTrajectory(x, y, dx, dy, style.fontSize, style.strokeWidth, style.stroke)
  if (tool === 'slope') return draftIncline(x, y, dx, dy, style.fontSize, style.strokeWidth)
  if (tool === 'tableGrid') return draftTable(x, y, dx, dy, style, shift, alt)
  if (scaleTool(tool)) return draftNumberLine(tool, x, y, dx, dy, style.fontSize, style.strokeWidth, style, alt)
  if (tool === 'plotColumns')
    return draftColumns(
      x,
      y,
      dx,
      dy,
      style.fontSize,
      style.strokeWidth,
      { ...style, maxY: style.columnMaximum },
      shift,
      alt,
    )
  if (axesTool(tool)) return axesDraft(tool, x, y, dx, dy, style.fontSize, style.strokeWidth, style, shift, alt)
  if (flowTool(tool)) {
    const mark = flowDraft(tool, x, y, dx, dy, style.fontSize, style.strokeWidth, shift)
    if (style.dashed) mark.nodes[0].dash = [5, 4]
    return mark
  }
  if (shapeTool(tool))
    return decorate(shapeOutline(tool, x, y, dx, dy, shift, alt, unit, style.sides), style, unit)
  if (tool === 'rect' || tool === 'circle' || tool === 'rule' || tool === 'text')
    return decorate(primitive(tool, x, y, dx, dy), style, unit)
  const mark = drawGuide(tool, x, y, dx, dy, unit)
  const d = mark.guides?.[0]
  if (alt && d?.bend) d.bend = -d.bend
  if (alt && (d?.kind === 'wave' || d?.kind === 'spring')) d.invert = true
  if (alt && d?.kind === 'dimension' && d.baseline !== undefined)
    d.baseline = (d.axis === 'aligned' ? 0 : d.axis === 'y' ? dx : dy) - d.baseline
  return decorate(mark, style, unit)
}
