import { t } from '../../src/i18n/index'
import { offsetPoint, directionOf } from '../../src/graphics/diagram-vector'
import { degrees, rad } from '../../src/earth/orbit-geometry'
import { dragAngle } from '../canvas/gizmo-alignment'
import { moved } from '../properties/measurement-handles'
import type { ApparatusSceneMark } from '../../src/apparatus/apparatus-types'
import type { ApparatusFrame } from '../../src/apparatus/apparatus-geometry'
import { companionIndex, moveUnit } from '../../src/apparatus/apparatus-edit'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'

export function rigHandles(m: ApparatusSceneMark, units: ApparatusFrame[], i: number, base: Path, fs: number) {
  const {
    unit: u,
    rig: r,
    base: { x, y },
    suspension: s,
  } = units[i]
  const p = [...base, 'units', i],
    name = u.id,
    focus = 'units:' + name,
    showFor = [focus]
  const { width: w, height: h } = u
  const items: Handle[] = [],
    labels: Handle[] = []
  const j = companionIndex(m, i),
    peer = units[j]?.suspension
  const move: Drag = (dx, dy) => [[[...base, 'units'], moveUnit(m, i, round(u.x + dx), round(u.y + dy))]]
  if (s && u.hang) {
    const { a, b, d, mid, radius, angle, coils, length } = s
    if (s.length > 0 || u.hang.at !== 'hook') {
      const grip: Handle = {
        ...b,
        label: t('{0} 매단 길이', name),
        focus,
        cursor: 'ns-resize',
        visual: {
          kind: 'hanger',
          dx: a.x - b.x,
          dy: a.y - b.y,
          value: u.y,
          peer: peer ? { x: peer.b.x - b.x, y: peer.b.y - b.y, length: units[j].unit.y } : undefined,
        },
        drag: (_, dy) => move(0, dy),
      }
      if (u.hang.kind === 'spring') {
        const rad = (angle * Math.PI) / 180
        items.push({
          ...mid,
          focus,
          showFor,
          label: t('{0} 용수철 폭', name),
          cursor: 'ew-resize',
          visual: { kind: 'spring', radius, coils, length, angle: -angle, d, ...mid },
          drag: (dx, dy) => [
            [[...p, 'hang', 'radius'], Math.max(0.1, round(radius - dx * Math.sin(rad) - dy * Math.cos(rad)))],
          ],
        })
      }
      items.push(grip)
    }
    if (u.hang.label)
      labels.push(
        offsetGrip(
          u.hang.label,
          mid,
          fs,
          [...p, 'hang', 'label'],
          focus,
          t('{0} 연결 표기', name),
          (u.hang.kind === 'spring' ? s.radius : 0) + fs * 0.72,
          0,
        ),
      )
  }
  const positive = (n: number) => Math.max(0.1, round(n))
  if (r)
    switch (r.kind) {
      case 'metalSphere':
      case 'chargingRod': {
        if (u.charge && r.signs.length) {
          const { pos, normal } = r.signs[Math.floor((r.signs.length - 1) / 2)],
            c = [...p, 'charge']
          const sites = r.signs.map(({ pos: q }) => ({ x: q.x - pos.x, y: q.y - pos.y }))
          items.push({
            ...pos,
            focus,
            label: t('{0} 전하 부호', name),
            cursor: 'grab',
            visual: { kind: 'surfaceCharge', positive: r.positive, spacing: r.spacing, normal, sites },
            click: () => [[[...c, 'sign'], r.positive ? 'negative' : 'positive']],
            drag: (dx, dy) => [
              [
                [...c, 'spacing'],
                Math.max(0, round(r.spacing + dx * Math.cos(rad * normal) - dy * Math.sin(rad * normal))),
              ],
            ],
          })
        }
        if (r.kind === 'chargingRod') {
          const { angle: a, tip } = r,
            pivot = { x, y }
          const turn =
            (u: number, v: number): Drag =>
            (dx, dy, shift) => {
              const origin = moved(tip, u, v)
              const delta = directionOf(pivot, moved(origin, dx, dy)) - directionOf(pivot, origin)
              return [[[...p, 'angle'], round(degrees(dragAngle(a + delta, shift)))]]
            }
          items.push(
            {
              ...tip,
              focus,
              showFor,
              label: t('{0} 막대 회전', name),
              cursor: 'grab',
              visual: { kind: 'rotate', angle: -a, value: a },
              drag: turn(0, 0),
              grab: turn,
            },
            {
              ...tip,
              focus,
              showFor,
              label: t('{0} 막대 길이', name),
              cursor: 'grab',
              visual: { kind: 'deviceEdge', angle: -a, value: w },
              drag: (dx, dy) => [[[...p, 'width'], positive(w + dx * Math.cos(a * rad) - dy * Math.sin(a * rad))]],
            },
            {
              ...r.at(w * 0.35, r.r),
              focus,
              showFor,
              label: t('{0} 막대 굵기', name),
              cursor: 'grab',
              visual: { kind: 'deviceEdge', angle: -a - 90, value: h },
              drag: (dx, dy) => [
                [[...p, 'height'], positive(h - 2 * (dx * Math.sin(a * rad) + dy * Math.cos(a * rad)))],
              ],
            },
          )
        } else {
          const at = offsetPoint(r.center, 45, r.r)
          items.push({
            ...at,
            focus,
            showFor,
            label: t('{0} 구 반지름', name),
            cursor: 'crosshair',
            visual: { kind: 'radius', radius: r.r, angle: -45 },
            drag: (dx, dy) => {
              const q = moved(at, dx, dy),
                width = positive(2 * Math.hypot(q.x - r.center.x, q.y - r.center.y))
              return [[p, { ...u, width, height: round(width + r.stand) }]]
            },
          })
          if (r.stand)
            items.push(
              {
                x,
                y: y - r.stand / 2,
                focus,
                showFor,
                label: t('{0} 받침 높이', name),
                cursor: 'ns-resize',
                visual: { kind: 'clamp', up: r.stand / 2, down: r.stand / 2 },
                drag: (_, dy) => [[[...p, 'height'], Math.max(w, round(h - dy))]],
              },
              {
                x: x + r.foot / 2,
                y: y - r.ledge / 2,
                focus,
                showFor,
                label: t('{0} 받침 너비', name),
                cursor: 'ew-resize',
                visual: { kind: 'deviceEdge', angle: 0, value: r.foot },
                drag: (dx) => [[[...p, 'pedestal', 'foot'], positive(r.foot + dx * 2)]],
              },
            )
        }
        break
      }
      case 'solenoid': {
        const { a, b, pitch, turns, left, depth } = r
        const knob = r.point(turns > 1 ? 5 : 1)
        const count = (n: number) => Math.max(1, Math.min(400, Math.round(n)))
        if (r.rim) items.push({
          x: r.right, y: r.center.y, focus,
          label: t('{0} 코일 감은 수', name),
          cursor: 'ns-resize',
          drag: (_, dy) => [[[...p, 'coil', 'turns'], count(turns - dy * Math.max(1, turns / h))]],
          nudge: (dx, dy) => [[[...p, 'coil', 'turns'], count(turns + dx - dy)]],
        })
        else items.push({
          ...knob,
          focus,
          label: t('{0} 코일 감은 수', name),
          cursor: 'ew-resize',
          visual: { kind: 'coilPitch', pitch, turns, left: left - knob.x, right: r.right - knob.x },
          drag: (dx) => [[[...p, 'coil', 'turns'], count(0.5 + (w - depth * 2) / Math.max(0.1, pitch + dx))]],
          nudge: (dx, dy) => [[[...p, 'coil', 'turns'], count(turns + dx - dy)]],
        })
        for (const [tip, key, title] of [
          [a, 'startLead', t('왼쪽')],
          [b, 'endLead', t('오른쪽')],
        ] as const) {
          items.push({
            ...tip,
            focus,
            showFor,
            label: t('{0} {1} 단자', name, title),
            cursor: 'ns-resize',
            visual: { kind: 'cablePlug', linked: false, angle: 90 },
            drag: (_, dy) => [[[...p, 'coil', key], Math.max(0, round(r[key] + dy))]],
          })
        }
        break
      }
      case 'stand': {
        const { hook, reach, rail, start, end, altitude, foot } = r
        items.push({
          ...hook,
          focus,
          cursor: 'ew-resize',
          label: t('{0} 걸이 위치', name),
          visual: { kind: 'standHook', left: hook.x - start, right: end - hook.x, reach },
          drag: (dx) => [[[...p, 'stand', 'reach'], round(Math.max(x - end, Math.min(x - start, reach - dx)))]],
        })
        items.push({
          x,
          y: rail,
          focus,
          cursor: 'ns-resize',
          label: t('{0} 고정쇠 높이', name),
          visual: { kind: 'clamp', up: h - altitude, down: altitude },
          drag: (_, dy) => [[[...p, 'stand', 'altitude'], Math.max(r.bar, Math.min(h, round(altitude - dy)))]],
        })
        items.push({
          x: x + foot / 2,
          y,
          focus,
          showFor,
          label: t('{0} 받침 너비', name),
          cursor: 'ew-resize',
          visual: { kind: 'platform', width: foot },
          drag: (dx) => [[[...p, 'stand', 'foot'], positive(foot + dx * 2)]],
        })
        items.push({
          x: start,
          y: rail,
          focus,
          showFor,
          label: t('{0} 가로대 길이', name),
          cursor: 'ew-resize',
          visual: { kind: 'deviceEdge', angle: 0, value: w },
          drag: (dx) => [
            [[...p, 'width'], Math.max(positive(w - dx), reach + end - x)],
            [[...p, 'stand', 'overhang'], end - x],
            [[...p, 'stand', 'reach'], reach],
          ],
        })
        break
      }
      case 'pulley': {
        items.push({
          x,
          y,
          focus,
          showFor,
          label: t('{0} 도르래 반지름과 연동', name),
          cursor: 'ns-resize',
          visual: { kind: 'pulleyRim', linked: !!u.coupled, radius: r.r },
          click: () => [[[...p, 'coupled'], !u.coupled]],
          drag: (_, dy) => {
            const radius = positive(r.r + dy)
            const Y = u.hang ? u.y : u.y + radius - r.r
            return [
              [[...p, 'width'], 2 * radius],
              [[...p, 'height'], positive(h + radius - r.r)],
              [[...p, 'y'], round(Y)],
            ]
          },
        })
        break
      }
      case 'springScale': {
        items.push({
          x,
          y: r.edge,
          focus,
          cursor: 'ns-resize',
          label: t('{0} 저울 늘어난 길이', name),
          visual: { kind: 'springEnd', width: w, travel: r.extension },
          drag: (_, dy) => [[[...p, 'gauge', 'extension'], Math.max(0, round(r.extension + dy))]],
        })
        break
      }
      case 'scale': {
        const { style, plate, readout, displayWidth, displayHeight, columnX, columnHeight } = r
        const column = style === 'column'
        if (style !== 'pan')
          items.push({
            x: x + plate * w * 0.5,
            y: y - h,
            focus,
            showFor,
            label: t('{0} 저울판 너비', name),
            cursor: 'ew-resize',
            visual: { kind: 'platform', width: w * plate },
            drag: (dx) => [[[...p, 'scale', 'plate'], Math.min(1, Math.max(0.01, round(plate + (dx * 2) / w)))]],
          })
        items.push({
          x: readout.x + (column ? 0 : displayWidth * 0.5),
          y: readout.y,
          focus,
          showFor,
          label: name + (column ? t(' 표시창 위치') : t(' 표시창 너비')),
          cursor: column ? 'move' : 'ew-resize',
          visual: { kind: 'scalePanel', movable: column, width: displayWidth, height: displayHeight },
          drag: (dx, dy) =>
            column
              ? [
                  [[...p, 'scale', 'columnX'], round(columnX + dx)],
                  [[...p, 'scale', 'columnHeight'], positive(columnHeight - dy)],
                ]
              : [[[...p, 'scale', 'screen'], Math.min(1, Math.max(0.01, round((displayWidth + 2 * dx) / w)))]],
        })
        if (u.scale?.reading && !column)
          labels.push(
            offsetGrip(
              u.scale.reading,
              readout,
              displayHeight * 0.815,
              [...p, 'scale', 'reading'],
              focus,
              t('{0} 측정값', name),
            ),
          )
        break
      }
      case 'magnet':
      case 'cylinder': {
        const { cyl, magnet, horizontal, width, length, first, split, arc, at } = r
        if (magnet) {
          const seam = at(split),
            offset = cyl ? arc : 0
          items.push({
            x: seam.x + (horizontal ? offset : 0),
            y: seam.y + (horizontal ? 0 : offset),
            focus,
            showFor,
            label: t('{0} 자석 극 전환', name),
            cursor: horizontal ? 'ew-resize' : 'ns-resize',
            visual: { kind: 'magnetSplit', vertical: !horizontal, span: width, value: split, first },
            click: [[[...p, 'magnet', 'first'], first === 'N' ? 'S' : 'N']],
            drag: (dx, dy) => [
              [
                [...p, 'magnet', 'split'],
                Math.max(0.01, Math.min(0.99, round(split + (horizontal ? dx : dy) / length))),
              ],
            ],
          })
        }
        if (cyl)
          items.push({
            x: horizontal ? x + w / 2 + arc : x,
            y: horizontal ? y - h / 2 : y - h - arc,
            focus,
            showFor,
            label: t('{0} 단면 깊이', name),
            cursor: horizontal ? 'ew-resize' : 'ns-resize',
            visual: { kind: 'endCap', horizontal, width, arc },
            drag: (dx, dy) => [[[...p, 'cylinder', 'arc'], positive(arc + (horizontal ? dx : -dy))]],
          })
        break
      }
    }
  return { items, labels, move }
}
