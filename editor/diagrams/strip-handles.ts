import { t as tr } from '../../src/i18n/index'
import type { IntervalStripMark } from '../../src/diagrams/strip-types'
import { stripLayout } from '../../src/diagrams/strip-geometry'
import { stripLimit, stripSnap, toggleReading } from '../../src/diagrams/strip-edit'
import { between } from '../../src/graphics/diagram-vector'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'

export function stripHandles(m: IntervalStripMark, base: Path) {
  const { rows, fs, unit, spans, sites, center, ladders } = stripLayout(m)
  const lines: Handle[] = [],
    spreads: Handle[] = [],
    parts: Handle[] = [],
    sitesUI: Handle[] = [],
    stops: Handle[] = [],
    notes: Handle[] = []
  const env = m.envelope
  if (env) {
    const focus = 'envelope',
      p = [...base, 'envelope']
    lines.push({
      ...center,
      focus,
      label: tr('바깥 타원'),
      cursor: 'move',
      visual: { kind: 'orbit', rx: env.rx, ry: env.ry, rotation: 0 },
      drag: (x, y) => [
        [[...base, 'x'], round(m.x + x)],
        [[...base, 'y'], round(m.y + y)],
      ],
    })
    for (const axis of ['x', 'y'] as const) {
      const x = axis === 'x',
        length = x ? env.rx : env.ry,
        k = x ? 'rx' : 'ry'
      stops.push({
        x: center.x + (x ? length : 0),
        y: center.y + (x ? 0 : -length),
        focus,
        showFor: [focus],
        label: tr('타원 {0} 반지름', (x ? tr('가로') : tr('세로'))),
        cursor: x ? 'ew-resize' : 'ns-resize',
        visual: { kind: 'semiaxis', axis, length, angle: x ? 0 : -90 },
        drag: (u, v) => [[[...p, k], Math.max(1, round(length + (x ? u : -v)))]],
      })
    }
    if (env.label)
      notes.push(
        offsetGrip(
          env.label,
          { x: center.x, y: center.y + env.ry },
          fs,
          [...p, 'label'],
          focus,
          tr('타원 표기'),
          0,
          fs * 0.8,
        ),
      )
  }
  for (const [i, g] of rows.entries()) {
    const { r, bands, h, mid, left, edges, half, at, style, center, end } = g,
      p = [...base, 'rows', i],
      row = 'rows:' + r.id
    const keys = bands.map((_, j) => 'bands:' + i + ':' + j)
    const showFor = [row, ...keys],
      axis = style === 'axis'
    const move: Drag = (_, y) => [[[...p, 'y'], round(r.y + y)]]
    for (const [j, t] of bands.entries()) {
      const focus = axis ? row : keys[j],
        name = axis ? tr('{0} 시간축', r.id) : tr('{0} 띠 {1}', r.id, (j + 1))
      lines.push({
        ...t.mid,
        focus,
        label: name,
        cursor: 'ns-resize',
        drag: move,
        visual: { kind: 'stripBand', ...t.mid, d: t.d, axis, from: edges[j], to: edges[j + 1] },
      })
      if (t.spec.label)
        notes.push(offsetGrip(t.spec.label, t.mid, fs, [...p, 'bands', j, 'label'], focus, tr('{0} 표기', name)))
    }
    if (!axis)
      parts.push({
        x: left - g.cap,
        y: r.y,
        focus: row,
        label: tr('{0} 행 이동', r.id),
        cursor: 'ns-resize',
        drag: move,
        visual: { kind: 'fiberLine', width: 0, radius: 4, ruler: true },
        showFor,
      })
    if (r.label) {
      const q = axis ? end : at(mid.x, half)
      notes.push({
        ...offsetGrip(r.label, q, fs, [...p, 'label'], row, tr('{0} 행 표기', r.id), axis ? -fs * 0.8 : 0, fs * 0.98),
        showFor,
      })
    }
    if (g.output && r.output) {
      const { start, end, mid, gap, dy, length } = g.output,
        q = r.output,
        k = [...p, 'output']
      parts.push({
        ...mid,
        focus: row,
        label: tr('{0} 결과 화살표', r.id),
        cursor: 'move',
        visual: { kind: 'transfer', angle: 0, length },
        drag: (u, v) => [
          [[...k, 'gap'], round(gap + u)],
          [[...k, 'dy'], round(dy + v)],
        ],
      })
      for (const a of [true, false]) {
        const resize: Drag = (x) => {
          const v = round(Math.max(0.1, length + (a ? -x : x)))
          const result: ReturnType<Drag> = [[[...k, 'length'], v]]
          if (a) result.push([[...k, 'gap'], round(gap + length - v)])
          return result
        }
        stops.push({
          ...(a ? start : end),
          focus: row,
          label: tr('{0} 결과 {1}', r.id, (a ? tr('시작점') : tr('끝점'))),
          cursor: 'ew-resize',
          showFor,
          visual: { kind: 'noteEnd', angle: 0, arrow: !a, length },
          drag: resize,
        })
      }
      if (q.label)
        notes.push({
          ...offsetGrip(q.label, mid, fs, [...k, 'label'], row, tr('{0} 과정 표기', r.id), 0, -fs * 0.75),
          showFor: undefined,
        })
      if (q.target)
        notes.push({
          ...offsetGrip(q.target, end, fs, [...k, 'target'], row, tr('{0} 결과 표기', r.id), fs * 2.49),
          showFor: undefined,
        })
    }
    const step = (v: number) =>
      stripLimit(m, h, v, (n, x) => {
        n.rows[i].height = x
      })
    parts.push({
      ...at(mid.x, -half),
      focus: row,
      label: tr('{0} 두께', r.id),
      cursor: 'ns-resize',
      showFor,
      visual: { kind: 'deviceEdge', angle: 90, value: h },
      drag: (_, y) => [[[...p, 'height'], step(Math.max(0.15, h - 2 * y))]],
    })
    for (const [j, value] of edges.entries()) {
      const terminal = j === 0 || j === edges.length - 1,
        pos = at(value * unit)
      const path = j ? [...p, 'bands', j - 1, 'end'] : [...p, 'start']
      const drag: Drag = (x, _y, snap) => {
        const desired = value + x / unit
        const v = stripLimit(m, value, snap ? Math.round(desired) : desired, (next, u) => {
          const q = next.rows[i]
          if (j === 0) q.start = u
          else q.bands[j - 1].end = u
        })
        return [[path, v]]
      }
      parts.push({
        ...pos,
        focus: j && !axis ? keys[j - 1] : row,
        label: tr('{0} 경계 {1}', r.id, j),
        cursor: 'ew-resize',
        showFor: terminal ? showFor : undefined,
        visual: {
          kind: 'stripEdge',
          ...pos,
          value,
          h,
          end: terminal,
          guide: j < bands.length && !axis ? bands[j].divider : undefined,
        },
        drag,
      })
    }
    if (r.curve) {
      const { out, in: incoming, end } = r.curve
      for (const k of ['out', 'in', 'end'] as const) {
        const a = k === 'out' ? center.a : center.b,
          b = k === 'out' ? center.c : k === 'in' ? center.d : center.b
        const y = k === 'out' ? out : k === 'in' ? incoming : end
        stops.push({
          x: b.x,
          y: b.y,
          focus: row,
          showFor: [row],
          cursor: 'ns-resize',
          label: r.id + { out: tr(' 왼쪽 접선'), in: tr(' 오른쪽 접선'), end: tr(' 끝 높이') }[k],
          visual:
            k === 'end'
              ? { kind: 'deviceEdge', angle: 90, value: y }
              : { kind: 'curveTangent', dx: b.x - a.x, dy: b.y - a.y, angle: 0 },
          drag: (_, v) => [[[...p, 'curve', k], round(y + v)]],
        })
      }
    }
    for (const key of ['left', 'right'] as const) {
      const q = r[key]
      if (!q) continue
      const l = key === 'left',
        s = l ? -1 : 1,
        c = l ? g.start : g.end
      parts.push({
        x: c.x + s * q.length,
        y: c.y,
        focus: row,
        showFor,
        label: tr('{0}{1} 꼬임 길이', r.id, (l ? tr(' 왼쪽') : tr(' 오른쪽'))),
        cursor: 'ew-resize',
        visual: { kind: 'deviceEdge', value: q.length, angle: l ? 180 : 0 },
        drag: (x) => [[[...p, key, 'length'], Math.max(1, round(q.length + s * x))]],
      })
    }
  }
  for (const { row, other, spec, positions, a, b } of ladders) {
    const focus = 'rows:' + row.r.id,
      x = positions[positions.length - 1]
    const start = row.at(x),
      finish = other.at(x),
      pitch = (b - a) / spec.count
    const i = rows.indexOf(row),
      path = [...base, 'rows', i, 'rungs', 'count']
    const change = (d: number) => Math.max(1, Math.min(256, Math.round(spec.count + d)))
    parts.push({
      ...between(start, finish),
      focus,
      showFor: [focus],
      label: tr('{0} 연결선 수', row.r.id),
      cursor: 'ew-resize',
      visual: { kind: 'stripRungs', count: spec.count, pitch, height: finish.y - start.y },
      drag: (x) => [[path, change(x / Math.max(2, pitch * 0.48))]],
      nudge: (x, y) => [[path, change(x - y)]],
    })
  }
  for (const [i, g] of spans.entries()) {
    const { spec: s, a, b, d, mid, gap, sign, dy, row } = g,
      p = [...base, 'spans', i],
      focus = 'spans:' + i,
      name = tr('구간 {0}', (i + 1))
    spreads.push({
      ...mid,
      focus,
      label: tr('{0} 간격', name),
      cursor: 'ns-resize',
      visual: { kind: 'stripSpan', ...mid, d, gap, sign },
      drag: (_, y) => [[[...p, 'gap'], Math.max(0, round(gap + sign * y))]],
    })
    for (const side of ['from', 'to'] as const) {
      const q = side === 'from' ? a : b,
        at = g[side],
        bound = typeof s[side] !== 'number'
      stops.push({
        ...q,
        focus,
        showFor: [focus],
        label: name + (side === 'from' ? tr(' 시작점') : tr(' 끝점')),
        cursor: 'ew-resize',
        visual: { kind: 'stripEnd', value: at, bound, dy: row.at(at * unit, sign * row.half).y - q.y, sign },
        drag: (x, _, free) => [[[...p, side], stripSnap(m, i, side, at + x / unit, !free)]],
        nudge: (x) => [[[...p, side], stripSnap(m, i, side, at + x / unit, false)]],
      })
    }
    if (s.label) notes.push(offsetGrip(s.label, mid, fs, [...p, 'label'], focus, tr('{0} 표기', name), 0, dy))
  }
  for (const [i, { spec: s, row, pos, tick, tail, top, bottom, sign, stripes }] of sites.entries()) {
    const focus = 'sites:' + s.id,
      p = [...base, 'sites', i]
    const drag: Drag = (x, _y, lock) => {
      const a = s.at + x / unit
      const v = stripLimit(m, s.at, lock ? Math.round(a) : a, (n, t) => {
        n.sites![i].at = t
      })
      return [[[...p, 'at'], v]]
    }
    if (s.reading) {
      const reading = s.reading
      for (const stripe of stripes) {
        const { x, y } = stripe.mid
        sitesUI.push({
          x,
          y,
          focus,
          cursor: 'ew-resize',
          label: tr('{0} · {1} 판독선', s.id, stripe.row),
          drag,
          visual: { kind: 'stripReading', x, y, d: stripe.path, enabled: stripe.enabled, value: s.at },
          click: [[[...p, 'reading', 'rows'], toggleReading(reading.rows, stripe.row)]],
        })
      }
      stops.push({
        x: pos.x + reading.width / 2,
        y: pos.y + row.half,
        focus,
        label: tr('{0} 판독선 폭', s.id),
        showFor: [focus],
        cursor: 'ew-resize',
        visual: { kind: 'deviceEdge', angle: 0, value: reading.width },
        drag: (u) => [[[...p, 'reading', 'width'], Math.max(0.1, round(reading.width + 2 * u))]],
      })
    }
    if (s.arrow && (s.arrowFrom === 'top' || s.reading)) {
      const distance = -sign * (row.half + s.arrow / 2)
      sitesUI.push({
        x: pos.x,
        y: pos.y - distance,
        focus,
        label: tr('{0} 지점', s.id),
        cursor: 'ew-resize',
        drag,
        visual: { kind: 'stripPointer', distance, length: s.arrow, value: s.at },
      })
    } else if (!s.reading)
      sitesUI.push({
        ...pos,
        focus,
        label: tr('{0} 지점', s.id),
        cursor: 'ew-resize',
        drag,
        visual: { kind: 'stripSite', radius: s.radius ?? 0, value: s.at, tick, tail },
      })
    if (s.arrow)
      stops.push({
        x: pos.x,
        y: pos.y + tail,
        focus,
        showFor: [focus],
        label: tr('{0} 지시선 길이', s.id),
        cursor: 'ns-resize',
        visual: { kind: 'deviceEdge', angle: sign * 90, value: s.arrow },
        drag: (_, v) => [[[...p, 'arrow'], Math.max(1, round(s.arrow! + sign * v))]],
      })
    if (s.label) notes.push(offsetGrip(s.label, pos, fs, [...p, 'label'], focus, tr('{0} 윗글', s.id), 0, top))
    if (s.caption)
      notes.push(offsetGrip(s.caption, pos, fs, [...p, 'caption'], focus, tr('{0} 아랫글', s.id), 0, bottom))
  }
  return [...lines, ...spreads, ...notes, ...parts, ...sitesUI, ...stops]
}
