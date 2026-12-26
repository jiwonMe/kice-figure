import { t as tr } from '../../../src/i18n/index'
import type { IsolineMapMark as Field } from '../../../src/earth/isoline/types'
import { fieldLayout } from './cachedLayout'
import { positionDescription } from './SurveyPosition'
import { labelsOf } from '../../../src/earth/isoline/layout'
import { areaHandles } from './area-handles'
import { mapDistance } from '../../../src/earth/isoline/survey'
import { barLayout } from '../../../src/earth/isoline/keys'
import {
  isoLine,
  isoSite,
  isoValue,
  siteLocation,
  translateContour,
  contourBounds,
  scaleContour,
} from '../../../src/earth/isoline/edit'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import type { Handle, Drag } from '../../canvas/gizmo'
import { round, type Path } from '../../model'
import { dragAngle } from '../../canvas/gizmo-alignment'
import { curveHandles } from '../../drawing/curve-handles'
import { offsetGrip } from '../../properties/label-handles'
import type { FieldGripShape } from './IsolineGrip'

const fix = (x: number) => +x.toFixed(6)
const clamp = (t: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, t))
const constrained = (x: number, y: number, shift?: boolean) =>
  !shift ? { x, y } : Math.abs(x) > Math.abs(y) ? { x, y: 0 } : { x: 0, y }
const shifted = (p: Point, x: number, y: number) => ({ x: p.x + x, y: p.y + y })
const radians = (a: number) => (a * Math.PI) / 180
const project = (x: number, y: number, a: number) => x * Math.cos(a) + y * Math.sin(a)
const angleAt = (x: number, y: number, shift?: boolean) =>
  round(dragAngle(((Math.atan2(y, x) * 180) / Math.PI + 450) % 360, shift) % 360)
const snap = (x: number, shift?: boolean) => (shift ? Math.round(x * 20) / 20 : fix(x))
const pointString = (p: Point) => [p.x, p.y].join(',')
const path = (...ps: Point[]) => 'M' + ps.map(pointString).join('L')
const dial = (
  focus: string,
  p: Point,
  label: string,
  tip: string,
  value: string,
  part: 'stretch' | 'width' | 'spacing' | 'rotate',
  angle: number,
  d: string,
  drag: Drag,
): Handle => ({
  ...p,
  focus,
  label,
  cursor: part === 'rotate' ? 'grab' : Math.abs(Math.sin(radians(angle))) > 0.74 ? 'ns-resize' : 'ew-resize',
  showFor: [focus],
  drag,
  keepSelection: true,
  visual: { kind: 'isoDial', part, d, angle, x: p.x, y: p.y, tip, value },
})
export function isolineHandles(m: Field, base: Path, z = 1, focused?: string[]): Handle[] {
  const g = fieldLayout(m)
  const details = focused && (focused.length > 1 && focused.every((f) => f.startsWith('iso:')) ? [] : focused)
  const active = details && new Set(details.map((f) => /^iso(?:Node)?:(\d+)/.exec(f)?.[1]))
  const traces: Handle[] = [],
    labels: Handle[] = [],
    nodes: Handle[] = [],
    dots: Handle[] = [],
    extras: Handle[] = []
  const write = (path: Path, value: unknown): ReturnType<Drag> => [[[...base, ...path], value]]
  const show = (
    p: Point,
    focus: string,
    label: string,
    visual: FieldGripShape,
    drag: Drag,
    cursor = 'move',
  ): Handle => ({ x: p.x, y: p.y, focus, label, visual, drag, cursor })
  for (const [i, l] of g.lines.entries()) {
    const { q, ruler, knots, fs } = l
    const name = tr('{0}번 등치선{1}', i + 1, (q.value ? ' ' + q.value : ''))
    const focus = isoLine(i),
      key = ['lines', i],
      where = [...key, 'knots']
    const move: Drag = (dx, dy, shift) => {
      const p = constrained(dx, dy, shift)
      return write(where, translateContour(q, p.x, p.y))
    }
    const center = ruler.at(0.5)
    const trace = show(
      center,
      focus,
      name,
      {
        kind: 'isoTrace',
        x: center.x,
        y: center.y,
        d: ruler.d,
        ink: l.ink.map((v) => ruler.slice(v.start, v.end)).join(''),
        nearest: (p) => ruler.nearest(p),
        tip: tr('선을 끌어 이동 · 더블클릭으로 점 추가 · 우클릭으로 선 편집'),
        value: q.value || tr('수치 없음'),
      },
      move,
    )
    traces.push(trace)
    if (!active || active.has(String(i))) {
      const c = curveHandles(knots, [...base, ...where], 'isoNode:' + i, name, { parent: focus })
      // Keep inferred controls adaptive until the author pulls a tangent.
      for (const [j, h] of c.knots.entries()) {
        h.drag = (u, v, shift) => {
          const k = q.knots[j],
            { x, y } = constrained(u, v, shift)
          return write([...where, j], { ...k, x: round(k.x + x), y: round(k.y + y) })
        }
        if (h.visual?.kind === 'curveKnot') {
          h.visual.dense = q.knots.length > 20
          h.visual.smooth = !!(knots[j].smooth || knots[j].out || knots[j].in)
        }
        nodes.push(h)
      }
      for (const h of c.tangents) {
        h.handlesAlt = true
        extras.push(h)
      }
    }
    for (const [j, v] of l.labels.entries()) {
      const k = isoValue(i, j),
        anchor = ruler.at(v.at)
      const text = show(
        v,
        k,
        tr('{0} 수치 {1}', name, (j + 1)),
        {
          kind: 'isoLabel',
          width: v.width,
          height: v.height,
          angle: v.angle,
          from: { x: anchor.x - v.x, y: anchor.y - v.y },
          tip: tr('선을 따라 이동 · Alt로 글자 위치 보정 · 더블클릭으로 값 편집'),
          value: q.value + ' · ' + round(v.at * 100) + '%',
        },
        (dx, dy, shift, _, alt) => {
          if (alt) {
            const { x, y } = constrained(dx, dy, shift)
            return [
              ...write([...key, 'dx'], round((q.dx ?? 0) + x)),
              ...write([...key, 'dy'], round((q.dy ?? 0) + y)),
            ]
          }
          const at = snap(ruler.nearest(shifted(anchor, dx, dy)).at, shift)
          return write(
            [...key, 'labels'],
            labelsOf(q).map((old, a) => (a === j ? at : old)),
          )
        },
      )
      text.handlesAlt = true
      text.nudge = (u, v) =>
        write(
          [...key, 'labels'],
          labelsOf(q).map((f, a) => (a === j ? fix(clamp(f + (u || v) / Math.max(1, ruler.length), 0, 1)) : f)),
        )
      labels.push(text)
      const a = radians(v.angle - 90),
        reach = v.height / 2 + 18 / z,
        delta = { x: Math.cos(a) * reach, y: Math.sin(a) * reach },
        p = shifted(v, delta.x, delta.y)
      extras.push(
        dial(
          k,
          p,
          tr('수치 회전'),
          tr('글자 방향 조절 · Shift 15°씩'),
          round(v.angle) + '°',
          'rotate',
          v.angle - 90,
          path(v, p),
          (dx, dy, shift) => [
            ...write([...key, 'follow'], false),
            ...write([...key, 'angle'], ((angleAt(delta.x + dx, delta.y + dy, shift) + 180) % 360) - 180),
          ],
        ),
      )
      const right = v.width / 2 + 11 / z,
        theta = radians(v.angle),
        end = shifted(v, Math.cos(theta) * right, Math.sin(theta) * right)
      extras.push(
        dial(
          k,
          end,
          tr('수치 글자 크기'),
          tr('글자 크기를 바꿉니다'),
          round(fs) + '',
          'width',
          v.angle,
          '',
          (dx, dy, shift) => {
            const size = clamp(fs * (1 + project(dx, dy, theta) / Math.max(1, right)), 1, 360)
            return write([...key, 'fontSize'], shift ? Math.round(size) : round(size))
          },
        ),
      )
    }
    const b = contourBounds(q)
    if (q.closed && b.width > 0 && b.height > 0) {
      const p = { x: b.x + b.width / 2 + 13 / z, y: b.y }
      extras.push(
        dial(
          focus,
          p,
          tr('닫힌 선 크기'),
          tr('중심을 고정하고 확대·축소 · Shift 가로만'),
          round(b.width) + ' × ' + round(b.height),
          'stretch',
          0,
          path(b, p),
          (dx, _, shift) => {
            const s = clamp(1 + (2 * dx) / b.width, 0.04, 20)
            return write(where, scaleContour(q, s, shift ? 1 : s))
          },
        ),
      )
    }
    const h = q.hachures
    if (h && ruler.length) {
      const start = ruler.at(0.4),
        a = radians(start.angle + 90),
        u = { x: Math.cos(a), y: Math.sin(a) }
      const p = shifted(start, h.length * u.x, h.length * u.y)
      extras.push(
        dial(
          focus,
          p,
          tr('빗금 길이'),
          tr('빗금과 수직인 방향으로 길이 조절'),
          round(h.length) + '',
          'width',
          start.angle + 90,
          path(start, p),
          (dx, dy) => write([...key, 'hachures', 'length'], round(Math.max(0.1, h.length + project(dx, dy, a)))),
        ),
      )
      const end = ruler.at(Math.min(1, 0.4 + h.spacing / ruler.length))
      extras.push(
        dial(
          focus,
          end,
          tr('빗금 간격'),
          tr('선을 따라 빗금 간격 조절'),
          round(h.spacing) + '',
          'spacing',
          end.angle,
          path(start, end),
          (dx, dy) =>
            write(
              [...key, 'hachures', 'spacing'],
              round(Math.max(0.25, h.spacing + project(dx, dy, radians(end.angle)))),
            ),
        ),
      )
    }
  }
  for (const [i, site] of g.sites.entries()) {
    const { s, radius: r } = site,
      focus = isoSite(i),
      title = s.label?.text || s.id
    const loc = s.position,
      attached = 'line' in loc ? g.lines.find((v) => v.q.id === loc.line) : undefined
    const key = ['stations', i]
    const h = show(
      site,
      focus,
      tr('{0} 관측점', title),
      {
        kind: 'isoSite',
        summit: s.symbol === 'summit',
        radius: r,
        attached: !!attached,
        tip: attached ? tr('선 위에서 이동 · Alt로 연결 해제') : tr('선에 가까이 끌어 연결 · Alt 자유 이동'),
        value:
          positionDescription(m, site) ?? (attached ? tr('{0} 선', (attached.q.value ?? attached.q.id)) : tr('자유 지점')),
      },
      (dx, dy, shift, precise, alt) => {
        const { x, y } = constrained(dx, dy, shift && !attached),
          point = shifted(site, x, y)
        return write(
          [...key, 'position'],
          siteLocation(g, point, alt || precise ? 0 : 8 / z, alt ? undefined : loc),
        )
      },
    )
    h.handlesAlt = true
    if (attached && 'line' in loc)
      h.nudge = (u, v) =>
        write([...key, 'position', 'at'], fix(clamp(loc.at + (u || v) / Math.max(1, attached.ruler.length), 0, 1)))
    dots.push(h)
    if (s.label) {
      const label = offsetGrip(
        s.label,
        site,
        g.fs,
        [...base, ...key, 'label'],
        focus,
        tr('{0} 지점 이름', title),
        0,
        -g.fs * 0.9,
      )
      label.showFor = undefined
      labels.push(label)
    }
    const p = shifted(site, r + 10 / z, 0)
    extras.push(
      dial(focus, p, tr('관측점 크기'), tr('좌우로 끌어 반지름 조절'), round(r) + '', 'width', 0, path(site, p), (dx) =>
        write([...key, 'radius'], Math.max(0, round(r + dx))),
      ),
    )
  }
  const keyGrips: Handle[] = []
  const keyDrag =
    (key: 'north' | 'scaleBar', p: Point): Drag =>
    (dx, dy, shift) => {
      const { x, y } = constrained(dx, dy, shift)
      return [...write([key, 'x'], round(p.x + x)), ...write([key, 'y'], round(p.y + y))]
    }
  if (m.north && g.north) {
    const n = m.north,
      { base: foot, tip, left, right } = g.north,
      f = 'isoNorth',
      a = n.angle ?? 0
    keyGrips.push(
      show(
        n,
        f,
        tr('방위표 이동'),
        {
          kind: 'isoKey',
          x: n.x,
          y: n.y,
          d: path(foot, tip, left, right),
          tip: tr('방위표를 이동합니다 · 화살촉으로 회전'),
          value: round(a) + '°',
        },
        keyDrag('north', n),
      ),
    )
    const { x, y } = tip,
      theta = radians(a - 90)
    extras.push(
      dial(
        f,
        tip,
        tr('방위표 회전'),
        tr('Shift 15°씩 회전'),
        round(a) + '°',
        'rotate',
        a - 90,
        path(foot, tip),
        (dx, dy, shift) => write(['north', 'angle'], angleAt(x + dx - n.x, y + dy - n.y, shift)),
      ),
    )
    extras.push(
      dial(
        f,
        foot,
        tr('방위표 높이'),
        tr('중심 기준으로 크기 조절'),
        round(n.height) + '',
        'stretch',
        a - 90,
        '',
        (dx, dy) => write(['north', 'height'], round(Math.max(3, n.height - 2 * project(dx, dy, theta)))),
      ),
    )
    extras.push(
      dial(
        f,
        left,
        tr('방위표 너비'),
        tr('가로 획 너비 조절'),
        round(n.width ?? n.height * 0.55) + '',
        'width',
        a,
        '',
        (dx, dy) =>
          write(
            ['north', 'width'],
            round(Math.max(2, (n.width ?? n.height * 0.55) - (project(dx, dy, radians(a)) * 0.461) / 0.334)),
          ),
      ),
    )
  }
  if (g.bar) {
    const s = g.bar,
      v = barLayout(s, m),
      end = shifted(s, s.width, 0),
      f = 'isoScale'
    keyGrips.push(
      show(
        s,
        f,
        tr('축척 이동'),
        {
          kind: 'isoKey',
          x: s.x,
          y: s.y,
          d: path(s, end),
          tip: tr('막대를 끌어 이동 · 오른쪽 끝에서 길이 조절'),
          value: s.text,
        },
        keyDrag('scaleBar', s),
      ),
    )
    keyGrips.push(
      show(
        { x: v.tx, y: v.baseline },
        f,
        tr('축척 글자'),
        {
          kind: 'isoLabel',
          width: v.fs * Math.max(1, s.text.length * 0.63),
          height: v.fs,
          angle: 0,
          tip: tr('더블클릭으로 축척 표기 수정'),
          value: s.text,
        },
        keyDrag('scaleBar', s),
      ),
    )
    extras.push(
      dial(
        f,
        end,
        tr('축척 막대 길이'),
        m.grid?.geo ? tr('거리 조절 · Shift 표준 거리') : tr('길이 조절 · Shift 10씩'),
        m.grid?.geo ? s.text : round(s.width) + '',
        'stretch',
        0,
        '',
        (dx, _, shift) =>
          m.grid?.geo
            ? write(['scaleBar'], { ...s, ...mapDistance(m, s.width + dx, shift) })
            : write(
                ['scaleBar', 'width'],
                Math.max(1, shift ? Math.round((s.width + dx) / 10) * 10 : round(s.width + dx)),
              ),
      ),
    )
  }
  return [...traces, ...labels, ...nodes, ...dots, ...areaHandles(g.study, base, z), ...keyGrips, ...extras]
}
