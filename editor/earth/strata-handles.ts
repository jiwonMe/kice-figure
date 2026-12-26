import { t as tr } from '../../src/i18n/index'
import type { StrataMark } from '../../src/earth/strata-types'
import { strataLayout } from '../../src/earth/strata-geometry'
import {
  shapeIntrusion,
  insertStation,
  slideFault,
  moveBoundaryPoint,
  changeContact,
  movedContact,
  resizeSection,
  splitContact,
} from '../../src/earth/strata-edit'
import type { Path } from '../model'
import { round } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'
import { patternHandles } from '../drawing/pattern-handles'
import { offsetGrip } from '../properties/label-handles'
import { dragAngle } from '../canvas/gizmo-alignment'

export function strataHandles(m: StrataMark, base: Path) {
  const { width, contacts, sections, pieces, fs, fault, lines, bodies } = strataLayout(m),
    cx = width / 2
  const faces: Handle[] = [],
    edges: Handle[] = [],
    detail: Handle[] = [],
    fragments: Handle[] = [],
    points: Handle[] = [],
    labels: Handle[] = [],
    paint: Handle[] = []
  const moveWhole: Drag = (x, y) => [
    [[...base, 'x'], round(m.x + x)],
    [[...base, 'y'], round(m.y + y)],
  ]
  for (const [i, { bed, faces: panels, center, origin, radius }] of sections.entries()) {
    const focus = 'beds:' + bed.id,
      name = bed.title ?? tr('{0}층', i + 1)
    const path = [...base, 'beds', i]
    for (const { d, clip } of panels)
      faces.push({
        ...center,
        focus,
        label: tr('{0} 면', name),
        cursor: 'move',
        drag: moveWhole,
        visual: { kind: 'contourPath', d, clip, ...center, filled: true },
      })
    if (bed.label) labels.push(offsetGrip(bed.label, center, fs, [...path, 'label'], focus, tr('{0} 표기', name)))
    if (bed.pattern)
      paint.push(...patternHandles(bed.pattern, [...path, 'pattern'], origin, radius, 'pattern:' + bed.id, name))
  }
  for (const [i, h] of contacts.entries()) {
    const focus = 'contact:' + i,
      name = i === 0 ? tr('지표면') : i === sections.length ? tr('단면 바닥') : tr('{0}번 경계', i)
    const y = h.at(cx)
    const drag: Drag = (_, dy, shift) => [
      [
        base,
        changeContact(m, i, (profile, t) => movedContact(profile, t * (shift ? Math.round(dy / 5) * 5 : dy))),
      ],
    ]
    const gap = Math.min(sections[i]?.thickness.min ?? Infinity, sections[i - 1]?.thickness.min ?? Infinity)
    for (const { d, clip, offset } of lines[i])
      edges.push({
        x: cx,
        y: y + offset,
        focus,
        label: name,
        cursor: 'ns-resize',
        drag,
        visual: { kind: 'bedLine', d, clip, gap, x: cx, y: y + offset },
      })
    const showFor = h.controls.slice(1, -1).map((_, j) => focus + ':' + j)
    showFor.push(focus)
    for (const [j, q] of h.controls.entries()) {
      const end = j === 0 || j === h.controls.length - 1,
        pos = fault ? fault.edgePoint(i, q.x) : { x: q.x, y: h.at(q.x) },
        yy = pos?.y
      const move: Drag = (x, y, shift) => [[base, moveBoundaryPoint(m, i, j - 1, shift ? 0 : x, y)]]
      if (yy !== undefined)
        points.push({
          x: pos!.x,
          y: yy,
          focus: end ? focus : focus + ':' + (j - 1),
          showFor,
          label: name + (end ? (j ? tr(' 오른쪽 높이') : tr(' 왼쪽 높이')) : tr(' {0}번 굴곡', j)),
          cursor: end ? 'ns-resize' : 'move',
          drag: move,
          visual: end
            ? { kind: 'bedEnd', right: !!j, value: yy }
            : { kind: 'curveKnot', smooth: h.profile.smooth !== false, index: j },
        })
      if (!j) continue
      const mid = (q.x + h.controls[j - 1].x) / 2
      const insert: Drag = (dx, dy) => {
        const result = splitContact(m, i, mid)
        return result ? [[base, dx || dy ? moveBoundaryPoint(result.next, i, j - 1, dx, dy) : result.next]] : []
      }
      const midPoint = fault ? fault.edgePoint(i, mid) : { x: mid, y: h.at(mid) },
        midY = midPoint?.y
      if (midY !== undefined)
        detail.push({
          x: midPoint!.x,
          y: midY,
          focus,
          showFor,
          label: tr('{0} {1}구간에 굴곡 추가', name, j),
          cursor: 'copy',
          visual: { kind: 'curveAdd', index: j },
          click: () => insert(0, 0),
          drag: insert,
        })
    }
  }
  for (const [i, { f, d, rx, ry, local }] of pieces.entries()) {
    const focus = 'fragments:' + f.id,
      name = tr('{0}번 암편', i + 1),
      target = [...base, 'fragments', i],
      angle = f.angle ?? 0,
      c = Math.cos((angle * Math.PI) / 180),
      s = Math.sin((angle * Math.PI) / 180)
    const update = (patch: Partial<typeof f>): ReturnType<Drag> => [[target, { ...f, ...patch }]]
    fragments.push({
      x: f.x,
      y: f.y,
      focus,
      label: name,
      cursor: 'move',
      visual: { kind: 'contourPath', d, x: f.x, y: f.y, filled: true },
      drag: (x, y) => update({ x: round(f.x + x), y: round(f.y + y) }),
    })
    const scale =
      (along: boolean): Drag =>
      (dx, dy, shift) => {
        const factor = Math.max(0.03, 1 + (along ? (dx * c - dy * s) / rx : (dx * s + dy * c) / ry))
        return update({
          width: round(f.width * (along || shift ? factor : 1)),
          height: round(f.height * (!along || shift ? factor : 1)),
        })
      }
    for (const along of [true, false])
      points.push({
        ...local(along ? rx : 0, along ? 0 : ry),
        focus,
        showFor: [focus],
        label: name + (along ? tr(' 너비') : tr(' 높이')),
        cursor: along ? 'ew-resize' : 'ns-resize',
        visual: { kind: 'deviceEdge', angle: (along ? 0 : 90) - angle, value: along ? f.width : f.height },
        drag: scale(along),
      })
    const top = local(0, -ry)
    const turn =
      (x: number, y: number): Drag =>
      (u, v, shift) =>
        update({ angle: round(dragAngle((-Math.atan2(y + v - f.y, x + u - f.x) * 180) / Math.PI - 90, shift)) })
    points.push({
      ...top,
      focus,
      showFor: [focus],
      label: tr('{0} 회전', name),
      cursor: 'grab',
      visual: { kind: 'rotate', angle: -90 - angle, value: angle },
      drag: turn(top.x, top.y),
      grab: (x, y) => turn(top.x + x, top.y + y),
      nudge: (x, y) => update({ angle: angle + x - y }),
    })
  }
  const rockFaces: Handle[] = [],
    bodyGrips: Handle[] = []
  for (const [i, body] of bodies.entries()) {
    const { spec, faces: plates, center, radius, anchor, at, displayed } = body
    const p = [...base, 'intrusions', i],
      focus = 'intrusions:' + spec.id,
      name = tr('{0}번 암맥', i + 1)
    const showFor = [focus, ...spec.sections.map((_, j) => 'station:' + i + ':' + j)]
    const move: Drag = (dx) => [[base, shapeIntrusion(m, i, -1, dx, 0)]]
    const plane = spec.faulted ? fragments : rockFaces
    for (const { d, clip, outer } of plates)
      plane.push({
        ...anchor,
        focus,
        label: name,
        cursor: 'ew-resize',
        drag: move,
        visual: { kind: 'contourPath', d, clip, outer, ...anchor, filled: true },
      })
    if (spec.label) labels.push(offsetGrip(spec.label, anchor, fs, [...p, 'label'], focus, tr('{0} 표기', name)))
    if (spec.pattern && !body.source)
      paint.push(...patternHandles(spec.pattern, [...p, 'pattern'], center, radius, 'texture:' + spec.id, name))
    for (const [j, q] of spec.sections.entries()) {
      const local = at(q.at),
        point = displayed(q.center, local.y),
        part = 'station:' + i + ':' + j
      const head = j === 0,
        tail = j === spec.sections.length - 1
      if (point.x < 0 || point.x > width) continue
      const stationDrag =
        (side: -1 | 0 | 1): Drag =>
        (dx, dy, shift) => [[base, shapeIntrusion(m, i, j, dx, dy, side, shift)]]
      const title = name + ' ' + (head ? tr('위쪽') : tail ? tr('아래쪽') : tr('{0}번 단면', j))
      for (const sign of [-1, 1] as const) {
        const x = point.x + (q.width / 2) * sign
        bodyGrips.push({
          x,
          y: point.y,
          focus: part,
          showFor,
          cursor: 'ew-resize',
          label: title + (sign < 0 ? tr(' 왼쪽 너비') : tr(' 오른쪽 너비')),
          visual: { kind: 'intrusionEdge', sign, width: q.width },
          drag: stationDrag(sign),
        })
      }
      bodyGrips.push({
        ...point,
        focus: part,
        showFor,
        label: tr('{0} 중심', title),
        cursor: (head || tail) && spec.faulted ? 'ew-resize' : 'move',
        visual: { kind: 'intrusionPin', width: q.width, edge: head || tail },
        drag: stationDrag(0),
      })
      if (tail) continue
      const mid = at((q.at + spec.sections[j + 1].at) * 0.5),
        v = displayed(mid.center, mid.y)
      if (v.x < 0 || v.x > width || Math.abs(v.y - point.y) < fs * 0.43) continue
      const insert: Drag = (dx, dy) => {
        const item = insertStation(m, i, j)
        return item ? [[base, dx || dy ? shapeIntrusion(item.next, i, j + 1, dx, dy) : item.next]] : []
      }
      detail.push({
        ...v,
        focus,
        showFor,
        label: tr('{0} {1}구간 너비점 추가', name, (j + 1)),
        cursor: 'copy',
        visual: { kind: 'curveAdd', index: j },
        click: () => insert(0, 0),
        drag: insert,
      })
    }
  }
  const breakHandles: Handle[] = []
  if (fault) {
    const { start, end, center, angle, len, dy, f, first, last } = fault
    const focus = 'fault',
      showFor = [focus],
      p = [...base, 'fault']
    breakHandles.push({
      ...center,
      focus,
      label: tr('단층'),
      cursor: 'ew-resize',
      visual: { kind: 'faultLine', angle, length: len },
      drag: (x) => [[base, slideFault(m, x)]],
    })
    for (const [side, anchor] of [
      ['startX', start],
      ['endX', end],
    ] as const) {
      const top = side === 'startX'
      points.push({
        ...anchor,
        focus,
        showFor,
        label: top ? tr('단층 위쪽 끝') : tr('단층 아래쪽 끝'),
        cursor: 'move',
        visual: { kind: 'faultPin', top, value: anchor.x },
        drag: (x, y, shift) => [[base, slideFault(m, x, side, shift, y)]],
      })
    }
    const dx = Math.max(4, Math.min(width - center.x - fs * 0.3, fs * 1.9)),
      span = Math.max(1, fault.bottom.hi - fault.top.lo)
    if (first !== last)
      points.push({
        x: center.x + dx,
        y: center.y + dy,
        focus,
        showFor,
        label: tr('오른쪽 지층 낙차'),
        cursor: 'ns-resize',
        visual: { kind: 'faultShift', value: dy, dx },
        drag: (_, v, shift, precise) => {
          const step = shift ? 5 : precise ? 0.001 : 0.1
          return [[[...p, 'throw'], round(Math.max(-span, Math.min(span, Math.round((dy + v) / step) * step)))]]
        },
      })
    if (f.label)
      labels.push(offsetGrip(f.label, start, fs, [...p, 'label'], focus, tr('단층 위쪽 표기'), 0, -fs * 0.66))
    if (f.endLabel)
      labels.push(
        offsetGrip(f.endLabel, end, fs, [...p, 'endLabel'], focus, tr('단층 아래쪽 표기'), fs * 0.45, fs * 0.62),
      )
  }
  const mid = (contacts[0].at(width) + contacts.at(-1)!.at(width)) / 2
  edges.push({
    x: width,
    y: mid,
    focus: 'strata',
    label: tr('지층 단면 너비'),
    cursor: 'ew-resize',
    visual: { kind: 'deviceEdge', angle: 0, value: width },
    drag: (dx) => [[base, resizeSection(m, Math.max(1, round(width + dx)))]],
  })
  return [
    ...faces,
    ...edges,
    ...fragments,
    ...breakHandles,
    ...rockFaces,
    ...detail,
    ...labels,
    ...points,
    ...bodyGrips,
    ...paint,
  ]
}
