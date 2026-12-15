import {
  MousePointer2,
  ChevronRight,
  FunctionSquare,
  LayoutGrid,
  Hand,
  Check,
  Type,
  Sigma,
  PaintBucket,
  type LucideIcon,
  ChartNoAxesCombined,
} from 'lucide-react'
import { tools, type Tool } from '../../src/math/construction'
import { useState } from 'react'
const groups: Array<[Tool, Tool[]]> = [
  [
    'point',
    [
      'pointOn',
      'midpoint',
      'division',
      'externalDivision',
      'intersect',
      'foot',
      'centroid',
      'orthocenter',
      'reflect',
      'rotate',
    ],
  ],
  ['segment', ['line', 'ray', 'vector', 'dashed', 'parallel', 'perpendicular', 'bisector', 'tangent']],
  ['triangle', ['polygon', 'circumcircle', 'incircle']],
  ['circle', ['arc', 'ellipse', 'hyperbola', 'parabola']],
  ['angle', ['right', 'projectX', 'projectY']],
  ['fill', ['hatch']],
]
export const shortcuts: Partial<Record<Tool, string>> = {
  select: 'V',
  point: 'P',
  segment: 'L',
  triangle: 'G',
  circle: 'O',
  angle: 'A',
  fill: 'B',
  text: 'T',
  formula: 'M',
  intersect: 'I',
  midpoint: 'D',
  foot: 'F',
  line: 'R',
}
const paths: Partial<Record<Tool, string>> = {
  point: 'M12 3v4M12 17v4M3 12h4M17 12h4M15 12a3 3 0 1 1 -6 0 3 3 0 1 1 6 0',
  pointOn: 'M3 20Q6 5 21 4 M12 7a2.6 2.6 0 1 0 .01 .01',
  midpoint: 'M4 7v10M20 7v10M4 12h6m4 0h6M14 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
  division: 'M3 7v10M21 7v10M3 12h9m4 0h5M16 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
  externalDivision: 'M3 7v10M13 7v10M3 12h15M22 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
  centroid: 'M3 20L12 4 21 20Z M12 4v16M3 20l13.5-8M21 20L7.5 12',
  bisector: 'M18 3L3 18H22M3 18L21 10',
  reflect: 'M12 3v18M6 14a2 2 0 1 0 .01 .01M18 14a2 2 0 1 0 .01 .01M8 14h8',
  orthocenter: 'M3 20L10 4 21 20Z M10 4v16M3 20l13-9',
  incircle: 'M3 20L12 4 21 20Z M16 15a4 4 0 1 0 -8 0 4 4 0 1 0 8 0',
  circumcircle: 'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 2L4 18H20Z',
  foot: 'M3 19H21M9 19V4M9 15h4v4M7 5h4',
  intersect: 'M4 18L20 6M3 5L21 19M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  rotate: 'M12 4a8 8 0 1 1-8 8M12 4L8 2M12 4L9 7M12 12h.1',
  segment: 'M6 17L18 5M4 16a2 2 0 1 0 .01 .01M19 3a2 2 0 1 0 .01 .01',
  line: 'M3 21L21 3',
  dashed: 'M3 21L7 17M10 14L14 10M17 7L21 3',
  vector: 'M4 20L20 4M11 4h9v9',
  ray: 'M5 19L21 3M4 17a2 2 0 1 0 .01 .01',
  parallel: 'M2 16L15 3M9 21L22 8',
  perpendicular: 'M3 20h18M12 4v16M12 15h5v5',
  tangent: 'M3 4L21 9M17 14a7 7 0 1 0-14 0 7 7 0 1 0 14 0',
  triangle: 'M3 20L13 4 21 20Z',
  polygon: 'M3 8L14 3 21 9 17 20H6Z',
  circle: 'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M12 12l7-5M12 12h.1',
  arc: 'M4 20A16 16 0 0 1 20 4M20 4V20H4',
  ellipse: 'M22 12a10 6.5 0 1 0-20 0 10 6.5 0 1 0 20 0M6 12h.1M18 12h.1',
  parabola: 'M3 4Q12 37 21 4',
  hyperbola: 'M4 3Q15 12 4 21M20 3Q9 12 20 21',
  angle: 'M15 4L3 19H21M12 19A9 9 0 0 0 8.5 12',
  right: 'M4 4V20H20M4 13H11V20',
  hatch: 'M4 4H20V20H4ZM4 12L12 4M4 20L20 4M12 20L20 12',
}
const icons: Partial<Record<Tool, LucideIcon>> = {
  select: MousePointer2,
  fill: PaintBucket,
  text: Type,
  formula: Sigma,
}
export function Glyph({ tool }: { tool: Tool }) {
  const Icon = icons[tool]
  if (Icon) return <Icon />
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.65}
      aria-hidden
    >
      <path d={paths[tool] ?? paths.point} />
    </svg>
  )
}
type Props = {
  tool: Tool
  choose: (t: Tool) => void
  graph: () => void
  isGraph: boolean
  examples: () => void
  axes: () => void
  hasAxes: boolean
  pan: () => void
  hand: boolean
}
export function MathTools({ tool, choose, graph, isGraph, examples, axes, hasAxes, pan, hand }: Props) {
  const [open, show] = useState<Tool>()
  const [used, last] = useState<Partial<Record<Tool, Tool>>>({})
  const active = hand || isGraph ? undefined : tool
  const button = (t: Tool) => (
    <button
      type="button"
      data-mtool={t}
      data-ui-hint={tools[t] + (shortcuts[t] ? ' · ' + shortcuts[t] : '')}
      aria-label={tools[t]}
      aria-pressed={active === t}
      onClick={() => {
        show(undefined)
        choose(t)
      }}
    >
      <Glyph tool={t} />
      <span>{tools[t]}</span>
    </button>
  )
  return (
    <nav className="km-tools" aria-label="작도 도구">
      {open && <div className="ms-scrim" onPointerDown={() => show(undefined)} />}
      {button('select')}
      <button aria-label="이동 도구" aria-pressed={hand} data-ui-hint="작도판 이동 · H 또는 스페이스바" onClick={pan}>
        <Hand />
        <span>이동</span>
      </button>
      <hr />
      {groups.map(([root, extra], i) => {
        const group = [root, ...extra]
        const shown = active && group.includes(active) ? active : (used[root] ?? root)
        return (
          <div
            key={root}
            className="ms-toolset"
            onContextMenu={(e) => {
              e.preventDefault()
              show(root)
            }}
          >
            {button(shown)}
            <button
              aria-label={tools[root] + ' 도구 더 보기'}
              data-ui-hint={group.map((t) => tools[t]).join(' · ')}
              aria-expanded={open === root}
              className="ms-tools-more"
              onClick={() => show(open === root ? undefined : root)}
            >
              <ChevronRight />
            </button>
            {open === root && (
              <div role="menu" className={'km-pop ms-tool-pop' + (i >= 3 ? ' ms-lower' : '')}>
                {group.map((t) => (
                  <button
                    role="menuitem"
                    data-mtool={t}
                    key={t}
                    onClick={() => {
                      choose(t)
                      last({ ...used, [root]: t })
                      show(undefined)
                    }}
                  >
                    <Glyph tool={t} />
                    {tools[t]}
                    <span className="ms-space" />
                    {active === t ? <Check /> : <kbd>{shortcuts[t]}</kbd>}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
      <hr />
      <button data-ui-hint="함수 그리기" aria-label="함수" aria-pressed={isGraph} onClick={graph}>
        <FunctionSquare />
        <span>함수</span>
      </button>
      <button data-ui-hint="좌표축 표시" aria-label="좌표축 표시" aria-pressed={hasAxes} onClick={axes}>
        <ChartNoAxesCombined />
        <span>좌표축</span>
      </button>
      {button('text')}
      {button('formula')}
      <hr />
      <button data-ui-hint="작도 예제" onClick={examples}>
        <LayoutGrid />
        <span>예제</span>
      </button>
    </nav>
  )
}
