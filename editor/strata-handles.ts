import type { StrataMark } from '../src/strata-types'
import { strataLayout } from '../src/strata-geometry'
import { moveBoundaryPoint, changeContact, movedContact, resizeSection, splitContact } from '../src/strata-edit'
import type { Path } from './model'
import { round } from './model'
import type { Handle, Drag } from './gizmo'
import { patternHandles } from './pattern-handles'
import { offsetGrip } from './label-handles'
import { dragAngle } from './gizmo-alignment'

export function strataHandles(m: StrataMark, base: Path) {
  const { width, contacts, sections, pieces, fs } = strataLayout(m),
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
  for (const [i, { bed, d, center, origin, radius }] of sections.entries()) {
    const focus = 'beds:' + bed.id,
      name = bed.title ?? i + 1 + '층'
    const path = [...base, 'beds', i]
    faces.push({
      ...center,
      focus,
      label: name + ' 면',
      cursor: 'move',
      drag: moveWhole,
      visual: { kind: 'contourPath', d, ...center, filled: true },
    })
    if (bed.label) labels.push(offsetGrip(bed.label, center, fs, [...path, 'label'], focus, name + ' 표기'))
    if (bed.pattern)
      paint.push(...patternHandles(bed.pattern, [...path, 'pattern'], origin, radius, 'pattern:' + bed.id, name))
  }
  for (const [i, h] of contacts.entries()) {
    const focus = 'contact:' + i,
      name = i === 0 ? '지표면' : i === sections.length ? '단면 바닥' : i + '번 경계'
    const y = h.at(cx)
    const drag: Drag = (_, dy, shift) => [
      [
        base,
        changeContact(m, i, (profile, t) => movedContact(profile, t * (shift ? Math.round(dy / 5) * 5 : dy))),
      ],
    ]
    edges.push({
      x: cx,
      y,
      focus,
      label: name,
      cursor: 'ns-resize',
      drag,
      visual: { kind: 'bedLine', d: h.d, x: cx, y },
    })
    const showFor = h.controls.slice(1, -1).map((_, j) => focus + ':' + j)
    showFor.push(focus)
    for (const [j, q] of h.controls.entries()) {
      const end = j === 0 || j === h.controls.length - 1,
        yy = h.at(q.x)
      const move: Drag = (x, y, shift) => [[base, moveBoundaryPoint(m, i, j - 1, shift ? 0 : x, y)]]
      points.push({
        x: q.x,
        y: yy,
        focus: end ? focus : focus + ':' + (j - 1),
        showFor,
        label: name + (end ? (j ? ' 오른쪽 높이' : ' 왼쪽 높이') : ' ' + j + '번 굴곡'),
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
      detail.push({
        x: mid,
        y: h.at(mid),
        focus,
        showFor,
        label: name + ' ' + j + '구간에 굴곡 추가',
        cursor: 'copy',
        visual: { kind: 'curveAdd', index: j },
        click: () => insert(0, 0),
        drag: insert,
      })
    }
  }
  for (const [i, { f, d, rx, ry, local }] of pieces.entries()) {
    const focus = 'fragments:' + f.id,
      name = i + 1 + '번 암편',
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
        label: name + (along ? ' 너비' : ' 높이'),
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
      label: name + ' 회전',
      cursor: 'grab',
      visual: { kind: 'rotate', angle: -90 - angle, value: angle },
      drag: turn(top.x, top.y),
      grab: (x, y) => turn(top.x + x, top.y + y),
      nudge: (x, y) => update({ angle: angle + x - y }),
    })
  }
  const mid = (contacts[0].at(width) + contacts.at(-1)!.at(width)) / 2
  edges.push({
    x: width,
    y: mid,
    focus: 'strata',
    label: '지층 단면 너비',
    cursor: 'ew-resize',
    visual: { kind: 'deviceEdge', angle: 0, value: width },
    drag: (dx) => [[base, resizeSection(m, Math.max(1, round(width + dx)))]],
  })
  return [...faces, ...edges, ...fragments, ...detail, ...labels, ...points, ...paint]
}
