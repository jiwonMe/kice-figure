import { t } from '../../../src/i18n/index'
import { isoArea } from '../../../src/earth/isoline/areas'
import type { StudyLayout } from '../../../src/graphics/study-area'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { polyline } from '../../../src/graphics/projected'
import type { Handle, Drag } from '../../canvas/gizmo'
import { round, type Path } from '../../model'
import { dragAngle } from '../../canvas/gizmo-alignment'

const constrain = (dx: number, dy: number, shift?: boolean) =>
  !shift ? { dx, dy } : Math.abs(dx) > Math.abs(dy) ? { dx, dy: 0 } : { dx: 0, dy }
const degrees = (theta: number) => (theta * 180) / Math.PI
const radians = (angle: number) => (angle * Math.PI) / 180
const pair = (x: number, y: number) => round(x) + ' × ' + round(y)
const coord = (p: Point) => round(p.x) + ', ' + round(p.y)

export function areaHandles(study: StudyLayout, base: Path, z: number) {
  const { rings, labels, leaders, hosts } = study
  const bodies: Handle[] = [],
    captions: Handle[] = [],
    knobs: Handle[] = []
  for (const [i, r] of rings.entries()) {
    const { area: a, x, y, angle } = r
    const key = [...base, 'areas', i],
      focus = isoArea(i)
    const name = t('{0} 비교 구역', a.id)
    const write = (p: Path, v: unknown): ReturnType<Drag> => [[[...key, ...p], v]]
    const move: Drag = (u, v, shift, _, independent) => {
      const { dx, dy } = constrain(u, v, shift)
      const moved = { ...a, x: round(x + dx), y: round(y + dy) }
      if (independent && a.label)
        moved.label = { ...a.label, dx: round((a.label.dx ?? 0) - dx), dy: round((a.label.dy ?? 0) - dy) }
      return write([], moved)
    }
    bodies.push({
      focus,
      label: name,
      x,
      y,
      cursor: 'move',
      drag: move,
      handlesAlt: true,
      visual: {
        kind: 'isoArea',
        x,
        y,
        d: r.d,
        width: r.width,
        height: r.height,
        stroke: r.stroke,
        tip: t('테두리로 이동 · Alt는 이름표 고정 · Shift로 여러 구역 선택'),
        value: pair(2 * a.rx, 2 * a.ry) + ' · ' + round(angle) + '°',
      },
    })
    function knob(
      pt: Point,
      title: string,
      tip: string,
      value: string,
      part: 'rotate' | 'stretch' | 'width' | 'attach',
      rot: number,
      drag: Drag,
      d = '',
      showFor = [focus],
    ) {
      const cursor =
        part === 'rotate' || part === 'attach'
          ? 'grab'
          : Math.abs(Math.sin(radians(rot))) > 0.72
            ? 'ns-resize'
            : 'ew-resize'
      knobs.push({
        x: pt.x,
        y: pt.y,
        focus,
        showFor,
        keepSelection: true,
        cursor,
        label: name + ' ' + title,
        drag,
        visual: { kind: 'isoDial', part, x: pt.x, y: pt.y, angle: rot, d, tip, value },
      })
    }
    const caption = labels.find((b) => b.i === i)
    if (caption) {
      const { label: l, size, width, height } = caption
      captions.push({
        x: caption.x,
        y: caption.y,
        focus,
        label: t('{0} 이름표', name),
        cursor: 'move',
        visual: {
          kind: 'isoLabel',
          width,
          height,
          angle: 0,
          tip: t('드래그로 지시선 연결 · 더블클릭으로 문구 수정'),
          value: l.text,
        },
        drag: (u, v, shift) => {
          const { dx, dy } = constrain(u, v, shift)
          return write(['label'], { ...l, dx: round((l.dx ?? 0) + dx), dy: round((l.dy ?? 0) + dy) })
        },
      })
      const along = { x: caption.x + width / 2 + 11 / z, y: caption.y }
      if (Math.hypot(caption.x - x, caption.y - y) > Math.max(a.rx, a.ry) + 6 / z || a.rx > width / 2 + 32 / z)
        knob(along, t('글자 크기'), t('좌우로 끌어 이름표 크기 조절'), String(round(size)), 'width', 0, (u, _, shift) =>
          write(['label', 'fontSize'], Math.max(2, shift ? Math.round(size + u * 0.5) : round(size + u * 0.5))),
        )
      const joint = caption.joint
      if (l.leader !== false && joint && caption.members.length > 1)
        knob(
          joint,
          t('지시선 분기점'),
          t('여러 선이 만나는 점 조절'),
          coord(joint),
          'attach',
          0,
          (u, v, shift) => {
            const { dx, dy } = constrain(u, v, shift)
            return write(['label', 'joint'], {
              dx: round(joint.x + dx - caption.x),
              dy: round(joint.y + dy - caption.y),
            })
          },
          polyline(joint, caption),
        )
    }
    const radius = (axis: 'rx' | 'ry', direction: 1 | -1) => {
      const horiz = axis === 'rx',
        theta = angle + (horiz ? 0 : 90)
      const tip = r.pos(horiz ? direction : 0, horiz ? 0 : direction)
      if (link && Math.hypot(link.dock.x - tip.x, link.dock.y - tip.y) * z < 19) return
      const v = a[axis]
      const title = (horiz ? t('가로') : t('세로')) + (direction === 1 ? ' +' : ' −')
      knob(
        tip,
        title,
        t('드래그해 크기 조절 · Shift는 비율 유지'),
        round(2 * v) + '',
        'stretch',
        theta,
        (u, w, shift) => {
          const value = Math.max(
            2 / z,
            v + direction * (u * Math.cos(radians(theta)) + w * Math.sin(radians(theta))),
          )
          return shift
            ? write([], { ...a, rx: round((a.rx * value) / v), ry: round((a.ry * value) / v) })
            : write([axis], round(value))
        },
        polyline(a, tip),
      )
    }
    const link = leaders.find((v) => v.i === i)
    // Put the attachment exactly on the ellipse. If it occupies a sizing
    // handle, the opposite handle remains available for that dimension.
    for (const sign of [1, -1] as const) {
      radius('rx', sign)
      radius('ry', sign)
    }
    const corner = (sx: number, sy: number) =>
      r.pos(sx * Math.SQRT1_2 * (1 + 26 / z / a.rx), sy * Math.SQRT1_2 * (1 + 26 / z / a.ry))
    const corners = [
      [1, -1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]
    const [sx, sy] =
      corners.find(([cx, cy]) => {
        const p = corner(cx, cy)
        return (
          (!link || Math.hypot(link.dock.x - p.x, link.dock.y - p.y) * z >= 22) &&
          !labels.some(
            (b) => Math.abs(p.x - b.x) < b.width / 2 + 18 / z && Math.abs(p.y - b.y) < b.height / 2 + 15 / z,
          )
        )
      }) ?? corners[0]
    const rotate = corner(sx, sy)
    const baseAngle = degrees(Math.atan2(rotate.y - y, rotate.x - x))
    knob(
      rotate,
      t('회전'),
      t('회전 · Shift는 15°씩'),
      round(angle) + '°',
      'rotate',
      angle + 90 + degrees(Math.atan2(sy, sx)),
      (u, v, shift) => {
        const turn = degrees(Math.atan2(rotate.y + v - y, rotate.x + u - x)) - baseAngle
        return write(['angle'], round(dragAngle(((angle + turn + 540) % 360) - 180, shift)))
      },
      polyline(r.pos(sx * Math.SQRT1_2, sy * Math.SQRT1_2), rotate),
    )
    if (link) {
      const { dock, end } = link
      const port = ({ x, y }: Point) => {
        const p = r.param({ x, y })
        return degrees(Math.atan2(p.v, p.u))
      }
      knob(
        dock,
        t('지시선 연결점'),
        t('테두리를 따라 지시선 끝 이동 · Shift 15°씩'),
        round(port(dock)) + '°',
        'attach',
        0,
        (u, v, shift) => write(['port'], round(dragAngle(port({ x: dock.x + u, y: dock.y + v }), shift))),
        polyline(dock, end),
        hosts[i] === i ? [focus] : [focus, isoArea(hosts[i])],
      )
    }
  }
  return [...bodies, ...captions, ...knobs]
}
