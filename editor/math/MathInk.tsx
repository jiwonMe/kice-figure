import { t } from '../../src/i18n/index'
import { domainGrip } from '../../src/math/function-grips'
import { rimLayout } from '../../src/math/spatial/rims'
import { fillOffsets } from '../../src/math/fill-handles'
import { pointStack } from '../../src/math/motion/stack'
import { automaticPoints, type ControlDisplay } from '../../src/math/motion/visibility'
import { radialControl } from '../../src/math/lighting'
import { relationPick } from '../../src/math/relations/edit'
import { RelationGuides } from './relations/RelationGuides'
import { MathStyleGrips } from './MathStyleGrips'
import { memo, useId, useMemo, Fragment } from 'react'
import { type Source } from '../../src/math/source'
import { linkedPoints, kindTitle } from '../../src/math/edit'
import { motionCursor, motionHint, PointTrace, PointGlyph } from './PointTrace'
import type { Motions } from '../../src/math/motion/inputs'
import { unitFor, type Handle } from '../../src/math/manipulate'
import { coordinates, length } from '../../src/math/coordinates'
import type { Vec, MathScene } from '../../src/math/types'
import type { Hit, Tool } from '../../src/math/construction'
import type { Output } from './math-runtime'

export const MathInk = memo(({ scene }: { scene: MathScene }) => {
  const tag = useId()
  return (
    <g pointerEvents="none" aria-hidden>
      {scene.items.map((q, i) =>
        q.kind === 'path' ? (
          <Fragment key={i}>
            {q.gradient && (
              <defs>
                <radialGradient id={tag + 'light' + i} cx={q.gradient.x2} cy={q.gradient.y2} r={q.gradient.r2}>
                  {q.gradient.stops.map((v, j) => (
                    <stop key={j} offset={v.offset} stopColor={v.color} />
                  ))}
                </radialGradient>
              </defs>
            )}
            <path
              d={q.d}
              stroke={q.stroke ?? 'none'}
              fill={q.gradient ? 'url(#' + tag + 'light' + i + ')' : (q.fill ?? 'none')}
              strokeWidth={q.sw}
              strokeDasharray={q.dash?.join(' ')}
              strokeOpacity={q.strokeOpacity}
              fillOpacity={q.fillOpacity}
            />
          </Fragment>
        ) : (
          <text
            key={i}
            x={q.x}
            y={q.y}
            fontFamily="Times New Roman, Times, Batang, serif"
            fontSize={q.size}
            fontStyle={q.italic ? 'italic' : undefined}
            fill={q.fill ?? 'black'}
            transform={q.angle ? 'rotate(' + [q.angle, q.x, q.y].join(' ') + ')' : undefined}
            dominantBaseline={
              q.baseline === 'bottom' ? 'text-after-edge' : q.baseline === 'top' ? 'hanging' : q.baseline
            }
            textAnchor={q.align === 'center' ? 'middle' : q.align === 'right' ? 'end' : 'start'}
          >
            {q.value}
          </text>
        ),
      )}
    </g>
  )
})

export const blue = '#0d99ff',
  violet = '#9747ff'
export function Sketch({
  tool,
  hits,
  cursor,
  output,
  z,
}: {
  tool: Tool
  hits: Hit[]
  cursor?: Vec
  output: Output
  z: number
}) {
  const frame = output.inspection.frame
  if (!frame || tool === 'select' || tool === 'intersect') return null
  const c = coordinates(frame, output.scene)
  const points = hits.map(c.canvas),
    origin = points[0]
  const path = cursor ? [...points, cursor] : points
  if (tool === 'cylinder' && path.length > 1) {
    const { x, y, width: rx, depth: ry, height } = rimLayout(path[0], path[1], path[2], true)
    const top = y - height
    return (
      <g pointerEvents="none" stroke={blue} strokeWidth={1.45 / z} fill="none">
        <ellipse cx={x} cy={top} rx={rx} ry={ry} fill="#0d99ff0e" />
        <path d={`M${x - rx} ${top}V${y}A${rx} ${ry} 0 0 0 ${x + rx} ${y}V${top}`} />
        <path d={`M${x - rx} ${y}A${rx} ${ry} 0 0 1 ${x + rx} ${y}`} strokeDasharray={4 / z} />
        {path.slice(0, 2).map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={4 / z} fill={i === hits.length ? 'white' : blue} />
        ))}
        {hits.length === 2 && <circle cx={x} cy={y + ry} r={5 / z} fill="white" />}
      </g>
    )
  }
  const circle = ['circle', 'arc'].includes(tool)
  return (
    <g pointerEvents="none" stroke={blue} strokeWidth={1.3 / z} fill="none">
      {origin && cursor && circle && <circle cx={origin.x} cy={origin.y} r={length(origin, cursor)} />}
      {origin && cursor && (
        <polyline
          points={path.map((p) => p.x + ',' + p.y).join(' ')}
          strokeDasharray={circle ? [4 / z, 3 / z].join(' ') : undefined}
        />
      )}
      {path.length >= 3 && ['triangle', 'polygon'].includes(tool) && (
        <polygon
          points={path.map((p) => p.x + ',' + p.y).join(' ')}
          fill="#0d99ff12"
          strokeDasharray={[4 / z, 3 / z].join(' ')}
        />
      )}
      {path.map(({ x, y }, i) => (
        <circle key={i} cx={x} cy={y} r={4 / z} fill={i === points.length ? 'white' : blue} />
      ))}
    </g>
  )
}

function specialHandles(
  s: Source,
  result: Output,
  active: Set<string>,
  direct: boolean,
  shifts: Map<string, Vec>,
) {
  const { inspection: ins, scene } = result,
    { frame, points: pts } = ins
  const marks: (Handle & Vec & { title: string; link?: Vec })[] = []
  if (!frame) return marks
  const c = coordinates(frame, scene)
  for (const q of s.rows) {
    const { fields: f, id } = q
    const push = (part: Handle['part'], p: Vec, title: string, link?: Vec) => {
      if (Number.isFinite(p.x + p.y)) marks.push({ ...p, id, part, title, link })
    }
    const seed = ins.seeds?.[id]
    if (q.kind === 'FillRegion' && seed) {
      const v = shifts.get(id)
      const linked = !Number.isFinite(+f.seedX + +f.seedY)
      push(
        'seed',
        v ? { x: seed.x + v.x, y: seed.y + v.y } : seed,
        linked
          ? t('음영 기준점 · 수식 유지 · 우클릭으로 채움 조절')
          : t('음영 기준점 · 끌어 이동 · 우클릭으로 채움 조절'),
        v ? seed : undefined,
      )
    }
    if (q.kind === 'Scene3D' && Number.isFinite(+f.azimuth + +f.elevation))
      push('azimuth', { x: scene.width * 0.91, y: scene.height * 0.11 }, t('시점 회전 · 좌우 방위각, 위아래 고도'))
    if (q.kind === 'Plane' && f.at?.startsWith('[')) {
      const a = f.at.slice(1, -1).split(',').map(Number)
      if (a.length === 3 && a.every(Number.isFinite))
        push('height', { x: scene.width * 0.91, y: scene.height * 0.57 - a[2] * c.scale }, t('절단면 높이'))
    }
    const radius = radialControl(s, q)
    if (radius && pts[f.center]) {
      const p = pts[f.center]
      push('radius', { x: p.x + c.scale * radius.value, y: p.y }, t('반지름'), p)
    }
    if (q.kind === 'AngleAnnotation' && (direct || active.has(id))) {
      const [a, b, d] = q.positional.map((k) => pts[k])
      if (a && b && d) {
        const x = (a.x - b.x) / length(a, b) + (d.x - b.x) / length(d, b)
        const y = (a.y - b.y) / length(a, b) + (d.y - b.y) / length(d, b)
        const r = (+(f.radius ?? 34) * unitFor(scene)) / Math.hypot(x, y)
        push('angle', { x: b.x + r * x, y: b.y + r * y }, t('각 표시 크기'), b)
      }
    }
    if (q.kind === 'Function' && (direct || active.has(id)) && Number.isFinite(+f.xMin + +f.xMax)) {
      const d = ins.paths[id]
      if (!d) continue
      for (const side of ['xMin', 'xMax'] as const) {
        const start = side === 'xMin'
        const pt = domainGrip(d, start, c.canvas({ x: +f[side], y: 0 }).x, scene)
        if (pt) push(side, pt, start ? t('정의역 시작') : t('정의역 끝'))
      }
    }
  }
  return marks
}

export function MathGizmos({
  source: s,
  output: o,
  basis,
  z,
  selected,
  hover,
  allow,
  direct,
  drill,
  mode = 'auto',
  motions,
  drivers,
  picking,
  tool,
}: {
  source: Source
  output: Output
  basis: Output
  z: number
  selected: string[]
  hover?: string
  allow: (id: string) => boolean
  direct: boolean
  drill: boolean
  mode?: ControlDisplay
  motions: Motions
  picking: boolean
  drivers: ReadonlyMap<string, string>
  tool: Tool
}) {
  const { points, paths, labels } = o.inspection
  const shifts = useMemo(() => fillOffsets(basis.inspection, basis.scene, z), [basis, z])
  const automatic = useMemo(
    () => (direct && mode === 'auto' ? automaticPoints(s, basis.inspection, motions, z) : undefined),
    [s, basis, motions, z, direct, mode],
  )
  const isolate = direct && mode === 'selection' && !drill && !picking
  const active = new Set(selected),
    related = new Set(linkedPoints(s, selected))
  const on = (id: string) => active.has(id) || id === hover
  const targets = new Set([
    selected.find((key) => points[key]),
    selected.find((key) => paths[key]),
    selected.find((key) => labels[key]),
  ])
  const highlight = hover && points[hover] ? hover : selected.length === 1 ? selected[0] : undefined
  const trace = highlight && motions.get(highlight)
  // Keep a chosen hidden construction point above a coincident visible one.
  const rank = (id: string) => (active.has(id) ? 2 : id === hover ? 1 : 0)
  const ordered = Object.entries(points).sort(([a], [b]) => rank(a) - rank(b))
  return (
    <g className="mc-gizmos" pointerEvents="none">
      {Object.entries(paths).map(([id, d]) => {
        const row = s.byId.get(id)
        if (!row) return null
        const enabled = !picking && (!direct || drill || active.has(id)) && allow(id)
        return (
          <g key={id}>
            {on(id) && (
              <path
                d={d}
                stroke={blue}
                strokeWidth={(active.has(id) ? 1.75 : 1.35) / z}
                opacity={0.98}
                fill="none"
              />
            )}
            {enabled && (
              <path
                data-mid={id}
                data-part="body"
                d={d}
                stroke="transparent"
                strokeWidth={12 / z}
                fill="none"
                pointerEvents="stroke"
                style={{ cursor: tool === 'select' ? 'move' : 'crosshair' }}
                aria-label={id + ' · ' + kindTitle(row)}
                aria-description={t('끌어서 이동 · Shift 방향 고정')}
              />
            )}
          </g>
        )
      })}
      {!picking && tool === 'select' && (
        <RelationGuides view={o} basis={basis} z={z} selected={relationPick(s, selected)?.ids ?? selected} />
      )}
      {!picking && trace && tool === 'select' && (
        <PointTrace
          source={s}
          q={s.byId.get(trace.id)!}
          motion={trace}
          interactive={!drill && selected.length === 1 && selected[0] === trace.id}
          ins={o.inspection}
          z={z}
          drive={drivers.get(trace.id)}
        />
      )}
      {!picking &&
        tool === 'select' &&
        Object.entries(labels).map(([id, b]) => (
          <rect
            key={id}
            data-mid={id}
            data-part="label"
            x={b.x - 3 / z}
            y={b.y - 3 / z}
            width={b.width + 6 / z}
            height={b.height + 6 / z}
            rx={1 / z}
            pointerEvents="all"
            fill={on(id) ? '#0d99ff0c' : 'transparent'}
            stroke={on(id) ? blue : 'none'}
            strokeWidth={1 / z}
            style={{ cursor: 'text' }}
            aria-label={t('{0} 라벨', id)}
            aria-description={t('끌어서 이동 · 두 번 클릭해 편집')}
          />
        ))}
      {!picking &&
        tool === 'select' &&
        specialHandles(s, o, active, direct, shifts).map(({ x, y, part, id, title, link }) => {
          if (isolate && !on(id)) return null
          const ink = part === 'seed' || part === 'azimuth' || part === 'height' ? violet : blue
          return (
            <g key={id + ':' + part}>
              {link && (on(id) || part === 'seed') && (
                <line
                  opacity={on(id) ? 1 : 0.55}
                  x1={x}
                  y1={y}
                  x2={link.x}
                  y2={link.y}
                  stroke={ink}
                  strokeWidth={1 / z}
                  strokeDasharray={3 / z}
                />
              )}
              <g
                data-mid={id}
                data-part={part}
                className={active.has(id) ? 'is-active' : undefined}
                transform={'translate(' + x + ' ' + y + ') scale(' + 1 / z + ')'}
                style={{
                  cursor:
                    part === 'azimuth'
                      ? 'grab'
                      : part === 'height'
                        ? 'ns-resize'
                        : part === 'seed'
                          ? 'move'
                          : 'ew-resize',
                }}
                pointerEvents="all"
                tabIndex={part === 'seed' ? 0 : undefined}
                role={part === 'seed' ? 'button' : undefined}
                aria-pressed={part === 'seed' ? active.has(id) : undefined}
                aria-label={part === 'seed' ? t('음영 기준점 {0}', id) : title.split(' · ')[0]}
                aria-description={title}
              >
                <circle r={12} fill="transparent" />
                <g className="action-knob" style={{ color: ink }}>
                  <circle r={part === 'seed' ? 6 : 8} fill="white" stroke={ink} strokeWidth={1.25} />
                  <path
                    stroke={ink}
                    fill="none"
                    strokeWidth={1.45}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d={
                      part === 'seed'
                        ? 'M0 -4L4 0 0 4 -4 0Z'
                        : part === 'height'
                          ? 'M0 -5V5M-2 -3L0 -5 2 -3M-2 3L0 5 2 3'
                          : part === 'azimuth'
                            ? 'M-5 0A5 5 0 1 1 0 5M-5 -3V1H-2'
                            : part === 'angle'
                              ? 'M-4 4H5M-4 4L1 -4M2 4Q2 0 -1 -1'
                              : 'M-5 0H5M-3 -2L-5 0 -3 2M3 -2L5 0 3 2'
                    }
                  />
                </g>
              </g>
            </g>
          )
        })}
      {ordered.map(([id, p]) => {
        const q = s.byId.get(id)
        if (!q || !allow(id)) return null
        const motion = motions.get(id)
        if (!motion) return null
        const drag = !motion.fixed || !!motion.prospective,
          picked = picking ? active.has(id) : on(id),
          ink = drag ? blue : violet
        if (isolate && !picked) return null
        if (direct && !drill && !picking && !picked && !related.has(id) && automatic && !automatic.has(id))
          return null
        const [name, tip] = motionHint(motion, q, drivers.get(id))
        const stacked = (picked || related.has(id)) && pointStack(points, p, z).length > 1
        return (
          <g
            key={id}
            data-mid={id}
            data-part="point"
            data-motion={
              motion.local ??
              (motion.prospective
                ? 'coefficient'
                : motion.fixed
                  ? motion.branches
                    ? 'branch'
                    : 'fixed'
                  : 'linked')
            }
            role="button"
            tabIndex={tool === 'select' ? 0 : undefined}
            aria-pressed={active.has(id)}
            transform={'translate(' + p.x + ' ' + p.y + ') scale(' + 1 / z + ')'}
            pointerEvents="all"
            style={{
              cursor:
                tool !== 'select'
                  ? 'crosshair'
                  : picking || !drag
                    ? 'pointer'
                    : motionCursor(motion, drivers.get(id)),
            }}
            aria-label={id + ' · ' + name}
            aria-description={tip + (stacked ? t(' · Alt 클릭으로 겹친 점 전환') : '')}
          >
            <circle className="mc-hit-point" r={10} fill="transparent" />
            {(picked || related.has(id)) && <circle r={8} fill={ink} opacity={0.13} />}
            <PointGlyph motion={motion} active={picked} ink={ink} />
          </g>
        )
      })}
      {!picking &&
        tool === 'select' &&
        [...targets].map((id) => id && <MathStyleGrips key={id} id={id} s={s} v={o} z={z} />)}
    </g>
  )
}
