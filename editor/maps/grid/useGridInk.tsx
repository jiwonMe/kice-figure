import { t } from '../../../src/i18n/index'
import { useEffect, useMemo, useState, type PointerEvent } from 'react'
import { Check, CircleDot, Focus, Spline, PaintBucket, MousePointer2, Route, Undo2 } from 'lucide-react'
import { type GridMapMark as Grid, type GridDot, type GridFill, maxGridDots } from '../../../src/maps/grid/types'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import {
  addGridPoint,
  addGridLine,
  gridHit,
  gridRange,
  onGrid,
  setRoad,
  paintCells,
  cellKey,
  type Cell,
} from '../../../src/maps/grid/edit'
import { gridLayout } from '../../../src/maps/grid/layout'
import { fieldLine } from '../../../src/earth/isoline/layout'
import { simplifyStroke } from '../../../src/drawing/free-drawing'
import { GridPalette, colors } from './GridPalette'
import { useLayerOrigin } from '../../canvas/useLayerOrigin'
import { Badge } from '../../canvas/GripPrimitives'
import { round } from '../../model'

const tools = [
  [
    'fill',
    t('칠하기'),
    PaintBucket,
    t('무늬를 고르고 한 칸을 누르거나 모서리까지 끌어 칠하세요. Alt를 누르면 칠한 무늬만 지웁니다.'),
  ],
  ['dot', t('분포점'), CircleDot, t('한 지도를 눌러 점을 찍으세요. Shift를 누르면 칸의 중심에 놓습니다.')],
  ['target', t('기준점'), Focus, t('모든 지도에 같은 지점을 표시합니다. Ctrl/⌘를 누르면 격자에 붙지 않습니다.')],
  ['road', t('도로'), Route, t('지도 안의 가로·세로 경계를 눌러 도로를 놓으세요.')],
  ['line', t('등고선'), Spline, t('끌어 그리거나 점을 차례로 찍고 Enter로 마치세요. Ctrl/⌘로 격자 맞춤을 끕니다.')],
] as const
type Mode = (typeof tools)[number][0]
type Press = PointerEvent<HTMLDivElement>
type Options = {
  m?: Grid
  id: string
  svg: SVGSVGElement
  z: number
  editPart: (key: string, m: Grid) => void
  warn: (reason: string) => void
}
type Site = NonNullable<ReturnType<typeof gridHit>>
type Road = { axis: 'x' | 'y'; at: number }
type Draft = { i: number; nodes: GridDot[] }
type Ghost = {
  site: Site
  at: Point
  point: GridDot
  cells?: Cell[]
  road?: Road
  ink?: GridFill
  trail?: Point[]
}
function boundary(p: GridDot, m: Grid, w: number, h: number): Road | undefined {
  const nearest = (v: number, n: number) => Math.max(1, Math.min(n - 1, Math.round(v)))
  const col = nearest(p.c, m.columns),
    row = nearest(p.r, m.rows)
  if (m.columns > 1 && (m.rows === 1 || Math.abs(col - p.c) * w <= Math.abs(row - p.r) * h))
    return { axis: 'x', at: col }
  if (m.rows > 1) return { axis: 'y', at: row }
}
export function useGridInk({ m, id, svg, z, editPart, warn }: Options) {
  const g = useMemo(() => (m ? gridLayout(m) : undefined), [m])
  const origin = useLayerOrigin(m, id, svg, z)
  const [mode, setMode] = useState<Mode>()
  const [ink, shade] = useState<GridFill>('gray')
  const [ghost, preview] = useState<Ghost>()
  const [path, trace] = useState<Draft>()
  const active = !!m && !!mode
  const leave = () => preview(undefined)
  function stop() {
    setMode(undefined)
    leave()
    trace(undefined)
  }
  useEffect(() => {
    stop()
  }, [id, !!m])
  function draw(i: number, points: GridDot[]) {
    if (!m) return
    try {
      const { key, next } = addGridLine(m, i, points)
      editPart(key, next)
      stop()
    } catch (e) {
      warn((e as Error).message)
    }
  }
  function finish() {
    if (mode === 'line' && path && path.nodes.length > 1) draw(path.i, path.nodes)
    else stop()
  }
  function back() {
    trace(path && path.nodes.length > 1 ? { ...path, nodes: path.nodes.slice(0, -1) } : undefined)
    leave()
  }
  useEffect(() => {
    if (!active) return
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        (e.target instanceof Element &&
          e.target.closest('input,textarea,[role=combobox],[contenteditable=true],[role=dialog]'))
      )
        return
      if (e.key === 'Escape') stop()
      else if (e.key === 'Enter') finish()
      else if (
        path &&
        (e.key === 'Backspace' || e.key === 'Delete' || ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ'))
      )
        back()
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [active, path, m, mode])

  function plan(e: Press, start?: Ghost): Ghost | undefined {
    if (!m || !g || !origin || !mode) return
    const b = svg.getBoundingClientRect()
    const site = gridHit(
      g,
      { x: (e.clientX - b.left) / z - origin.x, y: (e.clientY - b.top) / z - origin.y },
      start?.site.i ?? path?.i,
      mode === 'line' || mode === 'target' || mode === 'road' ? 6 / z : 0,
    )
    if (!site) return
    const { location, cell } = site
    const snap =
      (mode === 'target' || mode === 'line') && !e.ctrlKey && !e.metaKey ? Math.min(g.unit * 0.25, 6 / z) : 0
    const point = mode === 'dot' && e.shiftKey ? { c: cell.c + 0.5, r: cell.r + 0.5 } : onGrid(g, location, snap)
    const q: Ghost = { site, point, at: g.at(point) }
    if (mode === 'fill') {
      q.cells = gridRange(start?.site.cell ?? cell, cell)
      q.ink = e.altKey ? '' : ink
    }
    if (mode === 'road') q.road = boundary(location, m, g.w, g.h)
    return q
  }
  function start(e: Press) {
    const first = plan(e)
    if (!m || !g || !first || !mode) return
    const { i } = first.site
    preview(first)
    const brush: Point[] = [first.at]
    function collect(event: Press) {
      const q = plan(event, first)
      if (q && mode === 'line' && !path) {
        const end = brush.at(-1)!
        if (Math.hypot(q.at.x - end.x, q.at.y - end.y) * z > 3) brush.push(q.at)
        if (brush.length > 1) q.trail = simplifyStroke(brush, 1.8 / z)
      }
      return q
    }
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, event: Press) => preview(collect(event)),
      finish: (_: number, __: number, event: Press) => {
        const q = collect(event)
        leave()
        if (!q) return
        try {
          if (mode === 'fill' && q.cells) editPart(cellKey(q.site.cell), paintCells(m, q.cells, { fill: q.ink }))
          if (mode === 'dot' || mode === 'target') {
            const { key, next } = addGridPoint(m, i, q.point, mode === 'target')
            editPart(key, next)
          }
          if (mode === 'road' && q.road) {
            editPart('gRoad', setRoad(m, q.road.axis, q.road.at))
            stop()
          }
          if (mode === 'line') {
            if (q.trail && q.trail.length > 1)
              return draw(
                i,
                q.trail.map((a) => onGrid(g, g.read(a))),
              )
            const nodes = path?.nodes ?? [],
              last = nodes.at(-1)
            if (!last || last.c !== q.point.c || last.r !== q.point.r) trace({ i, nodes: [...nodes, q.point] })
            else if (nodes.length > 1) finish()
          }
        } catch (err) {
          warn((err as Error).message)
        }
      },
    }
  }
  const bar = m && (
    <div
      className="float plot-ink grid-ink"
      data-slot="plot-ink"
      role="group"
      aria-label={t('격자 지도 도구')}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row">
        <button data-ui-hint="" aria-description={t('선택 · Esc')} aria-label={t('격자 선택')} aria-pressed={!mode} onClick={stop}>
          <MousePointer2 />
        </button>
        <i />
        {tools.map(([key, title, Icon, hint]) => (
          <button
            key={key}
            data-ui-hint="" aria-description={hint}
            aria-label={title}
            aria-pressed={mode === key}
            disabled={
              (key === 'road' && m.rows === 1 && m.columns === 1) ||
              (key === 'target' && !!m.targets?.length && m.targets.length >= maxGridDots)
            }
            onClick={() => {
              stop()
              setMode(key === mode ? undefined : key)
            }}
          >
            <Icon />
            <span>{title}</span>
          </button>
        ))}
        {path && (
          <button aria-label={t('마지막 제어점 취소')} data-ui-hint="" onClick={back}>
            <Undo2 />
          </button>
        )}
        {active && (
          <button className="plot-submit" aria-label={t('격자 도구 완료')} onClick={finish}>
            <Check />
            {t('완료')}
          </button>
        )}
      </div>
      {mode === 'fill' && <GridPalette fill={ink} set={shade} />}
      {active && <small>{tools.find((q) => q[0] === mode)?.[3]}</small>}
    </div>
  )
  const guide = () => {
    if (!active || !g || !m || !origin || (!ghost && !path)) return null
    const i = ghost?.site.i ?? path!.i,
      left = g.panels[i].x
    const curve = ghost?.trail ?? [...(path?.nodes.map(g.at) ?? []), ...(ghost ? [ghost.at] : [])]
    const line =
      mode === 'line' &&
      curve.length > 1 &&
      fieldLine(
        { type: 'isolineMap', x: 0, y: 0, width: g.X.size, height: g.height, lines: [] },
        { id: 'drawing', knots: curve },
      ).ruler.d
    const q = ghost?.road
    const d =
      q &&
      (q.axis === 'x' ? 'M' + g.X.position(q.at) + ',0V' + g.height : 'M0,' + g.Y.position(q.at) + 'H' + g.X.size)
    const hint =
      ghost &&
      (ghost.cells
        ? t('{0} · {1}칸', colors[ghost.ink ?? ''], ghost.cells.length)
        : q
          ? t('{0}{1} 뒤', q.at, (q.axis === 'x' ? t('열') : t('행')))
          : round(ghost.point.c) + ' · ' + round(ghost.point.r))
    const perPanel = mode === 'target' || mode === 'road'
    return (
      <g className="plot-ink-guide" pointerEvents="none">
        <g
          transform={'translate(' + origin.x * z + ' ' + origin.y * z + ') scale(' + z + ')'}
          fill="none"
          stroke="#0d99ff"
          strokeWidth={1.25 / z}
        >
          {g.panels.map(
            ({ x }, j) =>
              (perPanel || i === j) && (
                <g key={j} transform={'translate(' + x + ' 0)'}>
                  {d && <path d={d} strokeWidth={g.roadWidth} opacity={0.7} />}
                  {ghost?.cells?.map((c) => (
                    <rect
                      key={cellKey(c)}
                      x={g.X.start(c.c)}
                      y={g.Y.start(c.r)}
                      width={g.w}
                      height={g.h}
                      fill="#0d99ff30"
                    />
                  ))}
                  {line && <path d={line} />}
                  {path?.nodes.map((a, k) => (
                    <circle key={k} cx={g.at(a).x} cy={g.at(a).y} r={3.5 / z} fill="white" />
                  ))}
                  {ghost && !d && !ghost.cells && (
                    <circle
                      cx={ghost.at.x}
                      cy={ghost.at.y}
                      r={mode === 'line' ? 3.5 / z : mode === 'target' ? g.target : g.dot}
                      fill={mode === 'target' ? 'white' : '#0d99ff'}
                    />
                  )}
                  {mode === 'target' && ghost && <circle cx={ghost.at.x} cy={ghost.at.y} r={g.target * 0.45} />}
                </g>
              ),
          )}
        </g>
        {ghost && hint && (
          <Badge x={(origin.x + left + ghost.at.x) * z} y={(origin.y + ghost.at.y) * z - 30} text={hint} />
        )}
      </g>
    )
  }
  return { active, start, bar, leave, track: (e: Press) => preview(plan(e)), finish, guides: guide() }
}
