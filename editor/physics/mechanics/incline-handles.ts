import { t as tr } from '../../../src/i18n/index'
import type { InclineTrackMark } from '../../../src/physics/mechanics/incline-types'
import { inclineLayout } from '../../../src/physics/mechanics/incline-geometry'
import { resizeInclineBody, slopeOf, moveInclineBody, splitIncline } from '../../../src/physics/mechanics/incline-edit'
import { offsetPoint, directionOf, between } from '../../../src/graphics/diagram-vector'
import { distance } from '../../../src/graphics/routed-path'
import { markTranslation } from '../../../src/workspace/layer-geometry'
import type { Handle, Drag } from '../../canvas/gizmo'
import { round, type Path } from '../../model'
import { measurementHandles, moved } from '../../properties/measurement-handles'
import { offsetGrip } from '../../properties/label-handles'
import { curveHandles } from '../../drawing/curve-handles'

const positive = (v: number) => Math.max(0.1, round(v))
const along = (angle: number, x: number, y: number) =>
  x * Math.cos((angle * Math.PI) / 180) - y * Math.sin((angle * Math.PI) / 180)

export function inclineHandles(m: InclineTrackMark, base: Path): Handle[] {
  const { fs, profile, bodies, bands, wheels, cords, stations, guides, angles, anchor } = inclineLayout(m)
  const { paths, ends } = measurementHandles(base, fs, guides, angles, (ref, x, y) => moved(anchor(ref), x, y))
  guides.forEach(({ guide: g, normal }, i) => {
    if (g.kind === 'dimension' || (typeof g.from !== 'string' && typeof g.to !== 'string')) return
    const offset = g.normalOffset ?? 0
    paths[i].cursor = 'grab'
    paths[i].drag = (x, y, lock) => [
      [[...base, 'guides', i, 'normalOffset'], lock ? 0 : round(offset + along(normal, x, y))],
    ]
  })
  const controls: Handle[] = [],
    labels: Handle[] = []
  const curve = curveHandles(m.knots, [...base, 'knots'], 'knots', tr('경로'), {
    parent: 'profile',
    always: true,
    drag: markTranslation(m, base),
  })
  // The long surface hit region sits behind the connectors resting on it.
  paths.unshift(curve.trace)
  for (const [i, seg] of profile.segments.entries()) {
    const focus = 'knots:' + (i + 1),
      showFor = ['profile', 'knots:' + i, focus],
      n = i + 1
    const { angle, length, at } = slopeOf(m, i)
    const mid = seg.at(0.5),
      knob = seg.at(0.76)
    const split: Drag = (dx, dy) => {
      const q = splitIncline(m, i),
        p = q.knots[n]
      q.knots[n] = { ...p, ...moved(p, dx, dy) }
      return [[base, q]]
    }
    controls.push({
      ...mid,
      label: tr('경로 {0}구간 나누기', n),
      focus: 'profile',
      showFor,
      cursor: 'copy',
      visual: { kind: 'curveAdd', index: i },
      drag: split,
      click: () => split(0, 0),
    })
    if (!seg.a.out && !seg.b.in && length > fs * 2)
      controls.push({
        ...knob,
        focus,
        label: tr('경로 {0}구간 기울기', n),
        showFor,
        cursor: 'crosshair',
        visual: { kind: 'slopeGrade', angle, length },
        drag: (dx, dy, shift) => {
          const theta = directionOf(seg.a, moved(knob, dx, dy))
          return [[[...base, 'knots', n], at(shift ? 15 * Math.round(theta / 15) : theta)]]
        },
      })
  }
  for (const [i, { mid, d, c, paths: spans }] of cords.entries()) {
    const p = [...base, 'cords', i],
      focus = 'cords:' + c.id
    paths.push({
      ...mid,
      focus,
      label: tr('{0} 실 선택', c.id),
      cursor: 'pointer',
      visual: { kind: 'curveTrace', d, ...mid },
      drag: () => [],
    })
    const cut = c.cut
    if (cut) {
      const span = spans[cut.segment]
      if (span.cut)
        for (const side of ['start', 'end'] as const) {
          const start = side === 'start'
          controls.push({
            ...span.cut[side],
            focus,
            showFor: [focus],
            label: c.id + (start ? tr(' 앞쪽 실 끝') : tr(' 뒤쪽 실 끝')),
            cursor: 'move',
            visual: { kind: 'slopeCut', angle: span.dir + (start ? 0 : 180), value: cut[side] },
            drag: (x, y) => {
              const v = cut[side] + along(span.dir, x, y) / Math.max(0.001, span.length)
              return [[[...p, 'cut', side], Math.max(start ? 0 : cut.start, Math.min(start ? cut.end : 1, v))]]
            },
          })
        }
    }
    if (c.label)
      labels.push(offsetGrip(c.label, mid, fs, [...p, 'label'], focus, tr('{0} 실 표기', c.id), 0, -fs * 0.61))
  }
  for (const [i, { a, b, d, point, mid, band, offset }] of bands.entries()) {
    const name = tr('마찰 구간 {0}', (i + 1)),
      p = [...base, 'bands', i],
      focus = 'bands:' + i,
      showFor = [focus]
    const index = (band.from + band.to) / 2
    const here = between(point, mid.a)
    paths.push({
      ...here,
      focus,
      label: name,
      cursor: 'move',
      visual: { kind: 'slopeStrip', d, angle: mid.angle, ...here, value: band.thickness },
      drag: (dx, dy) => {
        const t = profile.closest(moved(mid.a, dx, dy)).at - index
        const shift = Math.max(
          -Math.min(band.from, band.to),
          Math.min(t, profile.last - Math.max(band.from, band.to)),
        )
        return [[p, { ...band, from: band.from + shift, to: band.to + shift }]]
      },
    })
    for (const [key, q] of [
      ['from', a],
      ['to', b],
    ] as const)
      controls.push({
        ...q.a,
        focus,
        label: name + (key === 'from' ? tr(' 시작') : tr(' 끝')),
        showFor,
        cursor: 'ew-resize',
        visual: { kind: 'slopeSize', mode: 'width', value: band[key], angle: q.angle },
        drag: (dx, dy) => [[[...p, key], profile.closest(moved(q.a, dx, dy)).at]],
      })
    const angle = mid.angle + (band.above ? 90 : -90)
    controls.push({
      ...point,
      focus,
      label: tr('{0} 두께', name),
      cursor: 'ns-resize',
      showFor,
      visual: { kind: 'slopeSize', mode: 'depth', value: band.thickness, angle },
      drag: (dx, dy) => [[[...p, 'thickness'], positive(band.thickness + along(angle, dx, dy))]],
    })
    if (band.label)
      labels.push(offsetGrip(band.label, point, fs, [...p, 'label'], focus, tr('{0} 표기', name), offset.x, offset.y))
  }
  for (const [i, { s, a, angle, offset }] of stations.entries()) {
    const p = [...base, 'stations', i],
      focus = 'stations:' + i,
      label = tr('위치점 {0}', (i + 1))
    paths.push({
      ...a,
      focus,
      label,
      cursor: 'move',
      visual: { kind: 'slopeNode', angle, r: s.radius ?? fs * 0.13 },
      drag: (dx, dy) => [[[...p, 'at'], profile.closest(moved(a, dx, dy)).at]],
    })
    if (s.label)
      labels.push(offsetGrip(s.label, a, fs, [...p, 'label'], focus, tr('{0} 표기', label), offset.x, offset.y))
  }
  for (const [i, { center, base: pin, w, angle }] of wheels.entries()) {
    const name = tr('{0} 도르래', w.id),
      focus = 'wheels:' + w.id,
      p = [...base, 'wheels', i],
      showFor = [focus]
    paths.push({
      ...center,
      focus,
      label: tr('{0} 중심', name),
      cursor: 'move',
      visual: {
        kind: 'slopeWheel',
        r: w.radius,
        contact: w.radius * (w.groove ?? 1),
        angle,
        dx: -w.dx,
        dy: -w.dy,
      },
      drag: (x, y, shift) =>
        shift && typeof w.at === 'number'
          ? [[[...p, 'at'], profile.closest(moved(pin, x, y)).at]]
          : [
              [[...p, 'dx'], round(w.dx + x)],
              [[...p, 'dy'], round(w.dy + y)],
            ],
    })
    const edge = offsetPoint(center, 45, w.radius)
    controls.push({
      ...edge,
      focus,
      showFor,
      label: tr('{0} 반지름', name),
      cursor: 'nesw-resize',
      visual: { kind: 'slopeSize', angle: 45, value: w.radius, mode: 'radius' },
      drag: (x, y) => [[[...p, 'radius'], positive(distance(center, moved(edge, x, y)))]],
    })
    if (w.label)
      labels.push(offsetGrip(w.label, center, fs, [...p, 'label'], focus, tr('{0} 표기', name), 0, -w.radius - fs * 0.7))
  }
  for (const [i, b] of bodies.entries()) {
    const { q, width, height, center, angle, local, hang, attached, arrow, ball } = b
    const p = [...base, 'bodies', i],
      focus = 'bodies:' + q.id,
      showFor = [focus]
    const mode = hang ? 'rope' : attached ? 'rail' : 'air'
    paths.push({
      ...center,
      focus,
      label: tr('{0} 물체 이동', q.id),
      cursor: hang ? 'ns-resize' : 'move',
      visual: {
        kind: 'slopeBody',
        d: b.outline,
        ...center,
        w: width,
        h: height,
        mode,
        angle,
        value: typeof q.at === 'number' ? q.at : (hang?.length ?? 0),
      },
      drag: (x, y, shift) => [[p, moveInclineBody(m, i, x, y, shift)]],
    })
    const contact = attached && !ball ? (q.contact === 'left' ? -1 : q.contact === 'right' ? 1 : 0) : 0
    if (attached && !ball) {
      const choose = (c: number) =>
        [[[...p, 'contact'], c < -0.5 ? 'left' : c > 0.5 ? 'right' : 'center']] satisfies ReturnType<Drag>
      controls.push({
        ...attached.a,
        focus,
        showFor,
        label: tr('{0} 바닥 기준점', q.id),
        cursor: 'grab',
        visual: { kind: 'slopeContact', angle, value: contact, w: width },
        drag: (x, y) => choose(contact + (2 * along(angle, x, y)) / width),
        nudge: (x, y) => choose(contact + x - y),
        click: () => choose(contact === 1 ? -1 : contact + 1),
      })
    }
    const gripSide = contact > 0 ? -1 : 1
    controls.push({
      ...local((width / 2) * gripSide, 0),
      focus,
      showFor,
      label: q.id + (ball ? tr(' 지름') : tr(' 너비')),
      cursor: 'ew-resize',
      visual: { kind: 'slopeSize', mode: 'width', value: width, angle },
      drag: (dx, dy, shift) => [
        [
          p,
          resizeInclineBody(
            q,
            'width',
            positive(width + gripSide * (contact ? 1 : 2) * along(angle, dx, dy)),
            shift,
          ),
        ],
      ],
    })
    if (!ball)
      controls.push({
        ...local(0, hang ? -height / 2 : height / 2),
        focus,
        showFor,
        label: tr('{0} 높이', q.id),
        cursor: 'ns-resize',
        visual: { kind: 'slopeSize', mode: 'height', value: height, angle: angle + 90 },
        drag: (dx, dy, shift) => [
          [
            p,
            resizeInclineBody(
              q,
              'height',
              positive(height + along(angle + 90, dx, dy) * (hang ? -1 : attached ? 1 : 2)),
              shift,
            ),
          ],
        ],
      })
    if (q.caption)
      labels.push(
        offsetGrip(q.caption, center, fs, [...p, 'caption'], focus, tr('{0} 이름', q.id), 0, -height / 2 - fs * 0.68),
      )
    if (q.label && (q.label.dx || q.label.dy))
      labels.push(offsetGrip(q.label, center, fs, [...p, 'label'], focus, tr('{0} 내부 글자', q.id)))
    if (q.arrow && arrow) {
      const { a, b: tip, dir, mid } = arrow,
        force = q.arrow
      controls.push({
        ...tip,
        focus,
        label: tr('{0} 화살표 길이', q.id),
        cursor: 'crosshair',
        visual: { kind: 'slopeSize', mode: 'force', value: force.length, angle: dir },
        drag: (dx, dy) => [
          [[...p, 'arrow', 'length'], round(along(dir, dx, dy) + distance(a, tip)) * (force.length < 0 ? -1 : 1)],
        ],
      })
      if (force.label)
        labels.push(
          offsetGrip(force.label, mid, fs, [...p, 'arrow', 'label'], focus, tr('{0} 화살표 표기', q.id), 0, -fs * 0.7),
        )
    }
  }
  return [...paths, ...curve.knots, ...curve.tangents, ...labels, ...ends, ...controls]
}
