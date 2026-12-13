import type { MotionTrackMark, MotionBody } from '../src/motion-types'
import { motionBox, motionLayout } from '../src/motion-geometry'
import { soundHandles } from './sound-handles'
import { motionBody } from '../src/motion-body'
import { canAttach, intervalEdge, motionRoot, placeBody, sweepArrow } from '../src/motion-edit'
import type { Drag, Handle } from './gizmo'
import { round, type Path } from './model'
import { offsetGrip } from './label-handles'

function outlines(b: MotionBody, w: number, h: number) {
  const paths: string[] = []
  motionBody({ path: (d) => paths.push(d), circle: () => {}, strokeWidth: 1 }, b, motionBox(0, 0, w, h))
  return paths
}
export function motionHandles(m: MotionTrackMark, base: Path): Handle[] {
  const { positions, fontSize: fs, intervals, walls, ticks, springs, guides } = motionLayout(m)
  const ground: Handle[] = [],
    items: Handle[] = [],
    arrows: Handle[] = [],
    edges: Handle[] = [],
    labels: Handle[] = []
  const w = m.length
  const move: Drag = (dx, dy) => [
    [[...base, 'x'], round(m.x + dx)],
    [[...base, 'y'], round(m.y + dy)],
  ]
  ground.push({
    x: w / 2,
    y: 0,
    label: '수평면 이동',
    cursor: 'move',
    focus: 'track',
    visual: { kind: 'track', length: w },
    drag: move,
  })
  const length = (
    x: number,
    y: number,
    vertical: boolean,
    value: number,
    focus: string,
    label: string,
    drag: Drag,
    always = false,
  ) => {
    edges.push({
      x,
      y,
      label,
      cursor: vertical ? 'ns-resize' : 'ew-resize',
      focus,
      showFor: always ? undefined : [focus],
      visual: { kind: 'length', vertical, value },
      drag,
    })
  }
  length(w, 0, false, w, 'track', '수평면 길이', (u) => [[[...base, 'length'], Math.max(1, round(w + u))]], true)
  if (m.turnRadius) {
    const r = m.turnRadius
    items.push({
      x: w + r,
      y: -r,
      label: '회전 구간 반지름',
      cursor: 'ew-resize',
      focus: 'track',
      visual: { kind: 'turn', radius: r },
      drag: (u) => [[[...base, 'turnRadius'], Math.max(1, round(r + u))]],
    })
  }
  if (m.road) {
    const { height, skew = 0 } = m.road
    length(
      w / 2 + skew * height,
      -height,
      true,
      height,
      'track',
      '도로 폭',
      (_, v) => [[[...base, 'road', 'height'], Math.max(1, round(height - v))]],
      true,
    )
  }
  if (m.surface)
    labels.push(
      offsetGrip(
        m.surface,
        { x: w, y: 0 },
        fs * 0.86,
        [...base, 'surface'],
        'track',
        '수평면 이름',
        -1.32 * fs,
        fs * 0.68,
      ),
    )
  if (m.caption)
    labels.push(
      offsetGrip(m.caption, { x: w / 2, y: 0 }, fs, [...base, 'caption'], 'track', '그림 설명', 0, fs * 2.1),
    )
  for (const [i, { guide, a, b }] of guides.entries()) {
    if (guide.kind !== 'dimension') continue
    const vertical = guide.axis === 'y',
      baseline = guide.baseline ?? (vertical ? Math.min(a.x, b.x) - fs * 2 : Math.max(a.y, b.y) + fs * 2)
    ground.push({
      x: vertical ? baseline : (a.x + b.x) / 2,
      y: vertical ? (a.y + b.y) / 2 : baseline,
      focus: 'guides:' + i,
      label: '거리 ' + (i + 1),
      visual: {
        kind: 'transfer',
        angle: vertical ? 90 : 0,
        length: vertical ? Math.abs(a.y - b.y) : Math.abs(a.x - b.x),
      },
      cursor: vertical ? 'ew-resize' : 'ns-resize',
      drag: (u, v) => [[[...base, 'guides', i, 'baseline'], round(baseline + (vertical ? u : v))]],
    })
  }
  for (const [i, { item, box: b }] of intervals.entries()) {
    const path = [...base, 'intervals', i],
      focus = 'intervals:' + i
    ground.push({
      x: b.x,
      y: b.y,
      focus,
      label: '구간 ' + (i + 1),
      cursor: 'ew-resize',
      visual: { kind: 'motionInterval', width: b.width, height: b.height },
      drag: (u) => [
        [[...path, 'from'], round(item.from + u)],
        [[...path, 'to'], round(item.to + u)],
      ],
    })
    for (const k of ['from', 'to'] as const)
      length(
        item[k],
        b.y,
        false,
        item[k],
        focus,
        '구간 ' + (i + 1) + (k === 'from' ? ' 시작' : ' 끝'),
        (u) => [[[...path, k], intervalEdge(item.from, item.to, k === 'from', round(item[k] + u))]],
        true,
      )
    if (item.label)
      labels.push(
        offsetGrip(item.label, b, fs * 0.86, [...path, 'label'], focus, '구간 설명', 0, b.height / 2 + fs * 0.65),
      )
  }
  for (const [i, { tick, start, end }] of ticks.entries()) {
    const path = [...base, 'ticks', i],
      focus = 'ticks:' + i,
      gate = tick.kind === 'gate'
    ground.push({
      ...start,
      focus,
      label: '눈금 ' + (i + 1),
      cursor: 'ew-resize',
      visual: {
        kind: 'trackTick',
        value: tick.at,
        length: gate ? end.y : (tick.size ?? 8),
        skew: gate ? end.x - start.x : 0,
      },
      drag: (u) => [[[...path, 'at'], round(tick.at + u)]],
    })
    if (tick.label)
      labels.push(offsetGrip(tick.label, start, fs, [...path, 'label'], focus, '눈금 표기', 0, fs * 0.9))
  }
  for (const [i, { wall, box: b }] of walls.entries()) {
    const path = [...base, 'walls', i],
      focus = 'walls:' + i,
      left = wall.side === 'left'
    items.push({
      x: b.x,
      y: b.y,
      label: '벽 ' + (i + 1),
      cursor: 'ew-resize',
      focus,
      visual: { kind: 'wall', left, width: b.width, height: b.height },
      drag: (u) => [[[...path, 'width'], Math.max(1, round(b.width + (left ? u : -u)))]],
    })
    length(b.x, b.top, true, b.height, focus, '벽 높이', (_, v) => [
      [[...path, 'height'], Math.max(1, round(b.height - v))],
    ])
    if (wall.label) labels.push(offsetGrip(wall.label, b, fs * 0.88, [...path, 'label'], focus, '벽 이름'))
  }
  for (const [i, { body, box: b, arrow }] of positions.entries()) {
    const path = [...base, 'bodies', i],
      focus = 'bodies:' + body.id
    const root = motionRoot(m, i)
    const drag: Drag = (u) => [[[...base, 'bodies', root.i, 'at'], round(root.at + u)]]
    const { x, y, width, height } = b
    items.push({
      x,
      y,
      label: '물체 ' + body.id,
      cursor: 'ew-resize',
      focus,
      visual: {
        kind: 'sliderBody',
        paths: outlines(body, width, height),
        at: x,
        width,
        height,
        linked: root.i !== i,
        group: m.bodies[root.i].id,
      },
      drag,
    })
    const lift = body.lift ?? 0
    const soundBody = body.shape === 'speaker' || body.shape === 'soundMeter'
    edges.push({
      x: soundBody ? b.left : x - width * 0.29,
      y: soundBody ? b.bottom - height * 0.12 : b.top,
      focus,
      showFor: [focus],
      cursor: 'ns-resize',
      label: body.id + ' 높이 이동',
      visual: { kind: 'lift', amount: lift },
      drag: (_, v) => [[[...path, 'lift'], round(lift - v)]],
    })
    if (body.shape === 'ball') {
      const r = width / 2,
        angle = -45,
        t = Math.SQRT1_2
      edges.push({
        x: x + r * t,
        y: y - r * t,
        focus,
        showFor: [focus],
        label: body.id + ' 반지름',
        cursor: 'nesw-resize',
        visual: { kind: 'radius', radius: r, angle },
        drag: (u, v) => {
          const diameter = Math.max(2, round(width + (2 * (u - v) * t) / (1 + t)))
          return [
            [[...path, 'width'], diameter],
            [[...path, 'height'], diameter],
          ]
        },
      })
    } else {
      const side = typeof body.at === 'number' || body.at.side === 'top' ? 0 : body.at.side === 'right' ? 1 : -1
      length(
        side < 0 ? b.left : b.right,
        soundBody ? b.bottom - height * 0.09 : y,
        false,
        width,
        focus,
        body.id + ' 너비',
        (u) => [
          [[...path, 'width'], Math.max(1, round(width + (side || 2) * u))],
          [[...path, 'height'], height],
        ],
      )
      length(x, b.top, true, height, focus, body.id + ' 세로 크기', (_, v) => [
        [[...path, 'height'], Math.max(1, round(height - v))],
      ])
    }
    const placement = body.at
    if (typeof placement !== 'number') {
      const side = placement.side
      edges.push({
        x: side === 'top' ? x : side === 'left' ? b.right : b.left,
        y: side === 'top' ? b.bottom : y,
        focus,
        showFor: [focus],
        label: body.id + ' 접촉 해제',
        cursor: 'pointer',
        visual: { kind: 'contact', side },
        click: () => [[base, placeBody(m, i)]],
        drag,
      })
    } else {
      const neighbor = positions.find(
        ({ body: q, box: other }) =>
          canAttach(m, i, q.id) &&
          Math.abs(other.bottom - b.bottom) < 0.02 &&
          (Math.abs(other.left - b.right) < 0.02 || Math.abs(other.right - b.left) < 0.02),
      )
      if (neighbor) {
        const onLeft = b.x < neighbor.box.x,
          side = onLeft ? 'left' : 'right'
        edges.push({
          x: onLeft ? b.right : b.left,
          y: b.y,
          focus,
          showFor: [focus],
          label: body.id + ' 접촉 고정',
          cursor: 'pointer',
          visual: { kind: 'contact', side },
          click: () => [[base, placeBody(m, i, { body: neighbor.body.id, side })]],
          drag,
        })
      }
    }
    if (body.shape === 'speaker' || body.shape === 'soundMeter') {
      const sound = soundHandles(body, b, focus, path, fs)
      edges.push(...sound.grips)
      labels.push(...sound.labels)
    }
    if (body.title)
      labels.push(
        offsetGrip(
          body.title,
          b,
          fs,
          [...path, 'title'],
          focus,
          body.id + ' 위쪽 표기',
          0,
          -height / 2 - fs * 0.6,
        ),
      )
    if (body.label && (body.label.dx || body.label.dy))
      labels.push(offsetGrip(body.label, b, fs, [...path, 'label'], focus, body.id + ' 안쪽 표기'))
    if (arrow && body.arrow) {
      const { tip, mid, gap, vertical } = arrow,
        v = body.arrow,
        p = [...path, 'arrow'],
        focus = 'arrows:' + body.id
      const apply = (value: number) => [[[...p, 'length'], value]] satisfies ReturnType<Drag>
      arrows.push({
        ...tip,
        focus,
        cursor: vertical ? 'ns-resize' : 'ew-resize',
        label: body.id + ' 화살표',
        visual: { kind: 'motionArrow', length: v.length, vertical, inward: !!v.inward },
        click: apply(-v.length),
        drag: (u, t) => apply(round(sweepArrow(v.length, vertical ? height : width, gap, vertical ? -t : u))),
        nudge: (u, t) => apply(round(v.length + u - t) || Math.sign(u - t)),
      })
      if (v.label)
        labels.push(
          offsetGrip(
            v.label,
            mid,
            fs,
            [...p, 'label'],
            focus,
            body.id + ' 화살표 표기',
            vertical ? fs * 0.8 : 0,
            vertical ? 0 : -fs * 0.69,
          ),
        )
    }
  }
  for (const [i, { item, mid, a, b, length }] of springs.entries()) {
    const p = [...base, 'springs', i],
      angle = Math.atan2(b.y - a.y, b.x - a.x),
      coils = item.coils ?? 6
    const drag: Drag = (u, v) => [
      [[...p, 'radius'], Math.max(0.1, round(item.radius + u * Math.sin(angle) - v * Math.cos(angle)))],
    ]
    items.push({
      ...mid,
      label: '용수철 ' + (i + 1),
      focus: 'springs:' + i,
      cursor: Math.abs(Math.sin(angle)) > 0.7 ? 'ew-resize' : 'ns-resize',
      visual: { kind: 'spring', radius: item.radius, length, angle: (angle * 180) / Math.PI, coils },
      drag,
      nudge: (u, v) => [[[...p, 'coils'], Math.max(1, Math.min(256, coils + u - v))]],
    })
  }
  return [...ground, ...items, ...labels, ...arrows, ...edges]
}
