import { t as tr } from '../../../src/i18n/index'
import { useEffect, useMemo, useState, type PointerEvent, type MouseEvent } from 'react'
import { Check, CircleDashed, Circle, CopyPlus, MapPin, Plus, Spline, Type, Undo2, X } from 'lucide-react'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { simplifyStroke } from '../../../src/drawing/free-drawing'
import type { IsolineMapMark as Field } from '../../../src/earth/isoline/types'
import { fieldLayout } from './cachedLayout'
import { positionDescription } from './SurveyPosition'
import { fieldLine } from '../../../src/earth/isoline/layout'
import { addStudyArea } from '../../../src/earth/isoline/areas'
import { contourRing } from '../../../src/earth/isoline/presets'
import {
  nextContour,
  nearestLine,
  addContourSite,
  siteLocation,
  addContourValue,
  insertContourPoint,
  isolinePart,
  duplicateContours,
  changeKnot,
  type FieldEdit,
} from '../../../src/earth/isoline/edit'
import { node, round, type Document } from '../../model'
import { ObservationButton } from './ObservationDialog'
import { Badge } from '../../canvas/GripPrimitives'
import { useLayerOrigin } from '../../canvas/useLayerOrigin'
import type { Handle } from '../../canvas/gizmo'

type Press = PointerEvent<HTMLDivElement>
type Props = {
  doc: Document
  id: string
  z: number
  svg: SVGSVGElement
  enabled: boolean
  focusPart?: string
  editPart: (key: string, m: Field) => void
}
const tools = [
  ['draw', tr('선 그리기'), Spline, tr('클릭으로 점을 잇거나 드래그로 그리세요. 첫 점을 누르면 고리가 됩니다.')],
  ['ring', tr('고리'), Circle, tr('중심에서 바깥으로 드래그하세요. Shift를 누르면 원이 됩니다.')],
  [
    'area',
    tr('비교 구역'),
    CircleDashed,
    tr('가운데에서 끌어 점선으로 둘러싸세요. 글자를 밖으로 옮기면 지시선이 이어집니다.'),
  ],
  ['node', tr('제어점'), Plus, tr('곡선을 눌러 모양을 유지한 채 점을 추가하세요.')],
  ['site', tr('관측점'), MapPin, tr('선을 누르면 연결되고 빈 곳을 누르면 자유 지점이 됩니다. Alt로 연결을 끕니다.')],
  ['label', tr('수치'), Type, tr('수치를 표시할 곳을 누르세요. 값을 바꾸려면 숫자를 더블클릭하세요.')],
] as const
type Mode = (typeof tools)[number][0]
type Ghost = {
  point: Point
  knots?: Point[]
  closed?: boolean
  text?: string
  linked?: number
  edit?: () => FieldEdit
}
const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
const fix = (p: Point) => ({ x: round(p.x), y: round(p.y) })

export function useIsolineInk({ doc, id, z, svg, enabled, focusPart, editPart }: Props) {
  const raw = enabled && id ? node(doc, id) : undefined
  const m = raw?.type === 'isolineMap' ? (raw as Field) : undefined
  const g = useMemo(() => (m ? fieldLayout(m) : undefined), [m])
  const origin = useLayerOrigin(m, id, svg, z)
  const [mode, set] = useState<Mode>()
  const [points, draft] = useState<Point[]>([])
  const [ghost, preview] = useState<Ghost>()
  const active = !!m && !!mode
  const leave = () => preview(undefined)
  function stop() {
    leave()
    draft([])
    set(undefined)
  }
  function save({ next, key }: FieldEdit) {
    stop()
    editPart(key, next)
  }
  function finish() {
    if (mode === 'draw' && m && points.length >= 2) save(nextContour(m, points))
    else stop()
  }
  function back() {
    leave()
    draft((prev) => prev.slice(0, -1))
  }
  useEffect(() => {
    stop()
  }, [id, !!m])
  useEffect(() => {
    if (!active) return
    function key(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        (e.target as Element)?.closest(
          'input,textarea,[role=combobox],[role=dialog],[role=menu],[contenteditable=true]',
        )
      )
        return
      if (e.key === 'Escape') stop()
      else if (e.key === 'Enter') finish()
      else if (
        mode === 'draw' &&
        (e.key === 'Backspace' || e.key === 'Delete' || ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ'))
      )
        back()
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [m, active, mode, points])
  function at(e: MouseEvent<HTMLDivElement>) {
    if (!origin) return
    const r = svg.getBoundingClientRect()
    return { x: (e.clientX - r.left) / z - origin.x, y: (e.clientY - r.top) / z - origin.y }
  }
  function edit(e: MouseEvent<HTMLDivElement>, h?: Handle) {
    if (!m || !g || !h) return false
    const part = isolinePart(m, h.focus),
      p = at(e)
    if (!part || !p) return false
    if (part.kind === 'isoNode' && h.visual?.kind === 'curveKnot') {
      save({ key: h.focus!, next: changeKnot(m, part.i, part.j, !g.lines[part.i].knots[part.j].smooth) })
    } else if (part.kind === 'iso' && h.visual?.kind === 'isoTrace') {
      save(insertContourPoint(m, part.i, g.lines[part.i].ruler.nearest(p).at, 5 / z))
    } else return false
    return true
  }
  function plan(e: Press, start?: Point, brush: Point[] = []): Ghost | undefined {
    const hit = at(e)
    if (!m || !hit || !g || !mode) return
    const { width: w, height: h } = m
    const p = fix(hit)
    if (!start && (p.x < -8 / z || p.y < -8 / z || p.x > w + 8 / z || p.y > h + 8 / z)) return
    const snap = (d: number, max: number) =>
      Math.max(
        0,
        Math.min(max, e.ctrlKey || e.metaKey ? d : Math.abs(d) * z < 6 ? 0 : Math.abs(d - max) * z < 6 ? max : d),
      )
    p.x = snap(p.x, w)
    p.y = snap(p.y, h)
    if (mode === 'ring' || mode === 'area') {
      const c = start ?? p
      const small = dist(c, p) * z < 4
      const rx = small ? w * 0.16 : Math.max(3 / z, Math.abs(p.x - c.x))
      const ry = e.shiftKey ? rx : small ? h * 0.16 : Math.max(3 / z, Math.abs(p.y - c.y))
      const knots = contourRing(c, rx, ry)
      return {
        point: c,
        knots,
        closed: true,
        text: round(rx * 2) + ' × ' + round(ry * 2),
        edit: () => (mode === 'area' ? addStudyArea(m, c, rx, ry) : nextContour(m, knots, true)),
      }
    }
    if (mode === 'draw') {
      const last = points.at(-1)
      const drag = start && (brush.length > 1 || dist(start, p) * z >= 5)
      if (!drag && last && e.shiftKey) {
        const a = (Math.round((Math.atan2(p.y - last.y, p.x - last.x) * 4) / Math.PI) * Math.PI) / 4,
          r = dist(last, p)
        p.x = snap(last.x + r * Math.cos(a), w)
        p.y = snap(last.y + r * Math.sin(a), h)
      }
      if (drag && dist(brush.at(-1) ?? start, p) * z > 2 && brush.length < 3000) brush.push(p)
      const closed = points.length >= 3 && dist(p, points[0]) * z < 10 && !drag
      let knots = closed ? points : last && dist(p, last) * z < 3 ? points : [...points, p]
      if (drag) {
        const stroke = simplifyStroke([start, ...brush, p], 1.8 / z)
        knots = [...points, ...stroke]
        const loop = knots.length > 3 && dist(knots[0], p) * z < 10
        if (loop) knots.pop()
        return {
          point: p,
          knots,
          closed: loop,
          text: knots.length + tr('점 · 놓아서 완료'),
          edit: () => nextContour(m, knots, loop),
        }
      }
      return {
        point: closed ? points[0] : p,
        knots,
        closed,
        text: closed ? tr('고리 닫기') : knots.length + tr('점 · Enter 완료'),
        edit: closed ? () => nextContour(m, knots, true) : undefined,
      }
    }
    const near = nearestLine(g, p)
    const valid = near && near.distance * z < (mode === 'site' ? 10 : 18) && !(mode === 'site' && e.altKey)
    if (!valid || !near) {
      return mode === 'site'
        ? { point: p, text: positionDescription(m, p) ?? tr('자유 지점'), edit: () => addContourSite(m, p) }
        : { point: p, text: tr('가까운 선을 선택하세요') }
    }
    const { iLine: i, at: f } = near,
      l = g.lines[i],
      point = l.ruler.at(f)
    const name = tr('{0}{1}번 선', (l.q.value ? l.q.value + ' · ' : ''), (i + 1))
    if (mode === 'site')
      return {
        point,
        linked: i,
        text: tr('{0}에 연결', name) + (m.grid?.geo ? ' · ' + positionDescription(m, point) : ''),
        edit: () => addContourSite(m, siteLocation(g, p, Infinity)),
      }
    if (mode === 'label') return { point, linked: i, text: name + tr(' 수치'), edit: () => addContourValue(m, i, f) }
    const nearPoint = l.knots.some((q) => dist(q, point) * z <= 5)
    return {
      point,
      linked: i,
      text: nearPoint ? tr('기존 제어점 선택') : name + tr('에 점 추가'),
      edit: () => insertContourPoint(m, i, f, 5 / z),
    }
  }
  const track = (e: Press) => preview(plan(e))
  function start(e: Press) {
    const first = plan(e)
    if (!first) return
    preview(first)
    const p = first.point,
      stroke: Point[] = []
    return {
      x: e.clientX,
      y: e.clientY,
      cancel: leave,
      move: (_: number, __: number, event: Press) => preview(plan(event, p, stroke)),
      finish: (_: number, __: number, event: Press) => {
        const a = plan(event, p, stroke)
        if (!a) return
        if (a.edit) return save(a.edit())
        if (mode === 'draw' && a.knots) {
          draft(a.knots)
          leave()
        }
      },
    }
  }
  const current = m && isolinePart(m, focusPart)
  const selected = current && 'q' in current ? current.i : undefined
  const bar = m && (
    <div
      className="float plot-ink iso-ink"
      data-slot="plot-ink"
      role="group"
      aria-label={tr('등치선 도구')}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="plot-ink-row">
        {tools.map(([key, label, Icon, hint]) => (
          <button
            key={key}
            aria-pressed={mode === key}
            data-ui-hint="" aria-description={hint}
            aria-label={label}
            disabled={!m.lines.length && (key === 'node' || key === 'label')}
            onClick={() => {
              stop()
              set(key === mode ? undefined : key)
            }}
          >
            <Icon />
            <span>{label}</span>
          </button>
        ))}
        {!mode && <ObservationButton compact m={m} save={save} typography={doc.typography} />}
        {selected != null && !mode && (
          <>
            <i />
            <button
              aria-label={tr('다음 등치선 복제')}
              data-ui-hint="" aria-description={tr('수치 간격을 적용해 다음 선 만들기')}
              onClick={() => save(duplicateContours(m, [selected]))}
            >
              <CopyPlus />
              <span>{tr('다음 선')}</span>
            </button>
          </>
        )}
        {mode === 'draw' && (
          <>
            <i />
            <button disabled={!points.length} data-ui-hint="" aria-label={tr('마지막 점 취소')} onClick={back}>
              <Undo2 />
            </button>
            <button className="plot-submit" disabled={points.length < 2} onClick={finish} data-ui-hint="" aria-description={tr('선 완성 · Enter')}>
              <Check />
              {tr('완료')}
            </button>
          </>
        )}
        {mode && (
          <button aria-label={tr('그리기 취소')} onClick={stop} data-ui-hint="" aria-description={tr('취소 · Esc')}>
            <X />
          </button>
        )}
      </div>
      {mode && <small>{tools.find((t) => t[0] === mode)?.[3]}</small>}
    </div>
  )
  const knots = ghost?.knots ?? points
  const guides = active && origin && g && (
    <g className="plot-ink-guide" pointerEvents="none">
      <g
        transform={'translate(' + origin.x * z + ' ' + origin.y * z + ') scale(' + z + ')'}
        stroke="#0d99ff"
        strokeWidth={1.5 / z}
        fill="none"
      >
        {ghost?.linked != null && <path d={g.lines[ghost.linked].ruler.d} />}
        {knots.length > 1 && (
          <path
            strokeDasharray={mode === 'area' ? 5 / z + ' ' + 3 / z : undefined}
            d={fieldLine(m!, { id: 'ink', knots, closed: ghost?.closed }).ruler.d}
            fill={ghost?.closed ? '#0d99ff16' : 'none'}
          />
        )}
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={(i === 0 ? 4.5 : 3) / z} fill="white" />
        ))}
        {ghost && (
          <circle
            cx={ghost.point.x}
            cy={ghost.point.y}
            r={4.4 / z}
            fill={ghost.linked == null ? 'white' : '#0d99ff'}
          />
        )}
      </g>
      {ghost?.text && (
        <Badge x={(origin.x + ghost.point.x) * z} y={(origin.y + ghost.point.y) * z - 26} text={ghost.text} />
      )}
    </g>
  )
  return { active, bar, start, track, leave, finish, guides, at, edit }
}
