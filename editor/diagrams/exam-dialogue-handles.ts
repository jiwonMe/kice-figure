import type { ExamDialogueMark } from '../../src/diagrams/exam-dialogue-types'
import { dialogueLayout } from '../../src/diagrams/exam-dialogue-layout'
import { moveTurn } from '../../src/diagrams/exam-dialogue-edit'
import { round, type Path } from '../model'
import type { Handle } from '../canvas/gizmo'

export type DialogueGripShape = {
  kind: 'dialogueGrip'
  part: 'turn' | 'slot' | 'indent' | 'leading'
  tip: string
  value: string
  w: number
  h: number
}

export function examDialogueHandles(m: ExamDialogueMark, base: Path): Handle[] {
  const { width, height, blocks, slot, fs, leading, minWidth, speakerWidth, indent, hasColon } = dialogueLayout(m)
  const list: Handle[] = []
  const text = (n: number) => round(n) + ' px'
  const move = (dx: number, dy: number, shift = false): ReturnType<Handle['drag']> => {
    if (shift) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0
      else dx = 0
    }
    return [
      [[...base, 'x'], round(m.x + dx)],
      [[...base, 'y'], round(m.y + dy)],
    ]
  }
  list.push({
    x: width / 2,
    y: height / 2,
    label: '대화문 테두리 이동',
    focus: 'body',
    cursor: 'move',
    visual: {
      kind: 'paperGrip',
      part: 'body',
      w: width,
      h: height,
      value: text(width) + ' × ' + text(height),
      tip: '테두리를 끌어 대화문 이동',
    },
    drag: move,
  })
  for (const right of [false, true]) {
    const dir = right ? 1 : -1
    list.push({
      x: right ? width : 0,
      y: height / 2,
      focus: 'body',
      label: '대화문 ' + (right ? '오른쪽' : '왼쪽') + ' 너비',
      cursor: 'ew-resize',
      visual: { kind: 'deviceEdge', angle: right ? 0 : 180, value: width },
      drag: (dx, _, shift, _free, alt) => {
        const v = width + dir * dx * (alt ? 2 : 1)
        const w = Math.max(minWidth, shift ? fs * Math.round(v / fs) : v)
        const x = m.x + (width - w) * (alt ? 0.5 : right ? 0 : 1)
        return [[base, { ...m, x: round(x), width: round(w) }]]
      },
    })
  }
  if (indent > 0) {
    const x = blocks.find((q) => q.speaker)!.x + indent
    list.push({
      x,
      y: 0,
      focus: 'body',
      label: '발언 시작 위치',
      cursor: 'ew-resize',
      visual: {
        kind: 'dialogueGrip',
        part: 'indent',
        w: indent,
        h: height,
        value: text(indent),
        tip: '화자와 본문 간격 · Shift 한 글자씩',
      },
      drag: (dx, _, shift) => [
        [
          [...base, 'indent'],
          round(
            Math.max(
              speakerWidth + fs * (hasColon ? 0.86 : 0.42),
              Math.min(width - minWidth + indent, shift ? fs * Math.round((indent + dx) / fs) : indent + dx),
            ),
          ),
        ],
      ],
    })
  }
  const count = blocks.reduce((n, t) => n + t.rows.length, 0)
  if (count > 1)
    list.push({
      x: width * 0.5,
      y: height,
      focus: 'body',
      label: '대화문 줄 간격',
      cursor: 'ns-resize',
      visual: {
        kind: 'dialogueGrip',
        part: 'leading',
        w: width,
        h: leading,
        value: text(leading),
        tip: '전체 줄 간격 조절 · Shift 반 글자씩',
      },
      drag: (_, dy, shift) => {
        const step = leading + dy / (count - 1)
        return [[[...base, 'leading'], round(Math.max(fs, shift ? (Math.round((2 * step) / fs) * fs) / 2 : step))]]
      },
    })
  for (const { i, y, speaker, bottom } of blocks) {
    const step = (j: number): ReturnType<Handle['drag']> =>
      j === i || !blocks[j] ? [] : [[base, moveTurn(m, i, j)]]
    const side = slot?.side === 'left' && y < slot.y + slot.height + fs * 0.66
    list.push({
      x: side ? width : 0,
      y,
      focus: 'turn:' + i,
      label: i + 1 + '번 발언 순서',
      cursor: 'ns-resize',
      visual: {
        kind: 'dialogueGrip',
        part: 'turn',
        w: side ? -width : width,
        h: bottom - y + fs * 0.5,
        value: i + 1 + ' · ' + (speaker || '본문'),
        tip: '화자와 발언을 함께 이동 · 클릭해서 편집',
      },
      drag: (_, dy) => {
        const target = blocks.reduce(
          (near, q) => (Math.abs(q.y - y - dy) < Math.abs(near.y - y - dy) ? q : near),
          blocks[i],
        )
        return step(target.i)
      },
      nudge: (_, dy) => step(i + Math.sign(dy)),
    })
  }
  if (slot) {
    const dir = slot.side === 'left' ? 1 : -1
    list.push({
      x: slot.x + (dir > 0 ? slot.width : 0),
      y: slot.y + slot.height,
      cursor: dir > 0 ? 'nwse-resize' : 'nesw-resize',
      focus: 'slot',
      label: '그림 자리 크기',
      visual: {
        kind: 'dialogueGrip',
        part: 'slot',
        w: -dir * slot.width,
        h: slot.height,
        tip: '그림 주위로 글 흐르기 · Shift 비율 유지 · Ctrl/⌘ 자유 조절',
        value: text(slot.width) + ' × ' + text(slot.height),
      },
      drag: (dx, dy, shift, free) => {
        const max = width - minWidth + slot.width
        const snap = (v: number, step: number) => {
          const a = step * Math.round(v / step)
          return !free && Math.abs(a - v) < 3 ? a : v
        }
        let w = Math.min(max, Math.max(fs, snap(slot.width + dx * dir, fs))),
          h = Math.max(fs, snap(slot.height + dy, leading))
        if (shift) {
          const k = Math.min(
            max / slot.width,
            Math.max(
              fs / slot.width,
              fs / slot.height,
              1 + (dir * dx * slot.width + dy * slot.height) / (slot.width ** 2 + slot.height ** 2),
            ),
          )
          w = k * slot.width
          h = k * slot.height
        }
        return [
          [[...base, 'slot', 'width'], round(w)],
          [[...base, 'slot', 'height'], round(h)],
        ]
      },
    })
  }
  return list
}
