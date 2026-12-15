import type { ExamCardMark } from '../../src/diagrams/card-types'
import { cardDock, dockGrip, moveDock } from '../../src/diagrams/card-dock'
import { adjustTitleGap, cardLayout } from '../../src/diagrams/card-layout'
import { round, type Path } from '../model'
import type { Handle } from '../canvas/gizmo'

export type CardGripShape = {
  kind: 'cardGrip'
  part: 'pointer' | 'badge' | 'corner' | 'dock' | 'heading'
  angle?: number
  radius: number
  tip: string
  value: string
}
export function cardHandles(m: ExamCardMark, base: Path): Handle[] {
  const box = cardLayout(m, m.text, m.fontSize)
  const { width, height, badge } = box
  const out: Handle[] = []
  const point = m.pointer
  out.push({
    x: 0,
    y: 0,
    label: '설명 상자 이동',
    cursor: 'move',
    focus: 'body',
    visual: { kind: 'annotation', width, height },
    drag: (dx, dy, shift, _precise, alt) => {
      if (shift) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0
        else dx = 0
      }
      const pointer = point && !alt ? { ...point, x: round(point.x - dx), y: round(point.y - dy) } : point
      return [[base, { ...m, x: round(m.x + dx), y: round(m.y + dy), ...(pointer && { pointer }) }]]
    },
  })
  if (point)
    out.push({
      x: point.x,
      y: point.y,
      label: '설명 지시점',
      cursor: 'crosshair',
      focus: 'pointer',
      visual: {
        kind: 'cardGrip',
        part: 'pointer',
        tip: '지시선 끝 이동 · Shift 15°씩',
        radius: point.radius ?? 3.25,
        value: round(Math.hypot(point.x, point.y)) + ' px',
      },
      drag: (dx, dy, shift) => {
        const x = point.x + dx,
          y = point.y + dy,
          dist = Math.hypot(x, y),
          rad = Math.PI / 12,
          a = Math.round(Math.atan2(y, x) / rad) * rad
        return [
          [
            [...base, 'pointer'],
            { ...point, x: round(shift ? dist * Math.cos(a) : x), y: round(shift ? dist * Math.sin(a) : y) },
          ],
        ]
      },
    })
  if (badge)
    out.push({
      x: badge.x,
      y: badge.y,
      label: '순서 번호 이동',
      cursor: 'move',
      focus: 'badge',
      visual: {
        kind: 'cardGrip',
        part: 'badge',
        tip: '번호 이동 · Shift로 가장 가까운 모서리에 맞춤',
        radius: badge.r,
        value: m.badge!,
      },
      drag: (dx, dy, shift) => [
        [[...base, 'badgeX'], round(shift ? (badge.x + dx > 0 ? width : 0) : badge.x + width / 2 + dx)],
        [[...base, 'badgeY'], round(shift ? (badge.y + dy > 0 ? height : 0) : badge.y + height / 2 + dy)],
      ],
    })
  if (box.titleGrip) {
    const { x, y, gap } = box.titleGrip
    out.push({
      x,
      y,
      label: '제목 아래 간격',
      cursor: 'ns-resize',
      focus: 'body',
      handlesAlt: true,
      visual: {
        kind: 'cardGrip',
        part: 'heading',
        radius: gap,
        value: String(round(gap)),
        tip: '위아래로 끌어 제목 간격 · Shift 정수 · Alt 초기화',
      },
      drag: (_dx, dy, shift, _precise, alt) => [[base, adjustTitleGap(m, box.fs, dy, !!shift, alt)]],
    })
  }
  for (const sign of [-1, 1]) {
    out.push({
      x: (sign * width) / 2,
      y: 0,
      cursor: 'ew-resize',
      label: sign < 0 ? '카드 왼쪽 너비' : '카드 오른쪽 너비',
      focus: 'body',
      visual: { kind: 'deviceEdge', angle: sign < 0 ? 180 : 0, value: width },
      drag: (dx, _dy, _shift, _precise, alt) => {
        const next = Math.max((m.fontSize ?? 18) * 2, round(width + dx * sign * (alt ? 2 : 1)))
        const shift = alt ? 0 : ((next - width) * sign) / 2
        return [
          [
            base,
            {
              ...m,
              width: next,
              x: round(m.x + shift),
              ...(point && { pointer: { ...point, x: round(point.x - shift) } }),
            },
          ],
        ]
      },
    })
  }
  out.push({
    x: 0,
    y: height / 2,
    cursor: 'ns-resize',
    label: '카드 최소 높이',
    focus: 'body',
    visual: { kind: 'deviceEdge', angle: 90, value: height },
    drag: (_, dy) => [[[...base, 'height'], Math.max(1, round(height + 2 * dy))]],
  })
  const radius = Math.min(m.corner ?? 0, width / 2, height / 2)
  out.push({
    x: width / 2 - radius - 6,
    y: -height / 2 + radius + 6,
    cursor: 'nesw-resize',
    label: '카드 모서리 반경',
    focus: 'body',
    visual: {
      kind: 'cardGrip',
      part: 'corner',
      radius,
      tip: '안으로 끌어 모서리를 둥글게',
      value: round(radius) + ' px',
    },
    drag: (dx, dy) => [
      [[...base, 'corner'], round(Math.max(0, Math.min(width / 2, height / 2, radius + (dy - dx) / 2)))],
    ],
  })
  const dock = point && cardDock(m, box, point)
  if (point && dock) {
    const { x, y, angle } = dockGrip(dock, point, box.fs * 0.78)
    out.push({
      x,
      y,
      label: '지시선 연결 위치',
      cursor: 'grab',
      focus: 'attachment',
      visual: {
        kind: 'cardGrip',
        part: 'dock',
        radius: 4,
        angle,
        tip: '변을 따라 옮기기 · Shift ¼씩 · Alt 자동',
        value: round(dock.at * 100) + '%',
      },
      drag: (dx, dy, shift, _precise, alt) => [
        [[...base, 'attachment'], alt ? undefined : moveDock(m, box, point, dx, dy, shift)],
      ],
    })
  }
  return out
}
