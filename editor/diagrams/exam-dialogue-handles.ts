import { t as tr } from '../../src/i18n/index'
import type { ExamDialogueMark } from '../../src/diagrams/exam-dialogue-types'
import { dialogueLayout } from '../../src/diagrams/exam-dialogue-layout'
import { moveTurn, isPassage } from '../../src/diagrams/exam-dialogue-edit'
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
  const passage = isPassage(m)
  const noun = passage ? tr('설명문') : tr('대화문')
  const { width, height, blocks, slot, fs, leading, minWidth, speakerWidth, indent, firstIndent, hasColon } =
    dialogueLayout(m)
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
    label: tr('{0} 테두리 이동', noun),
    focus: 'body',
    cursor: 'move',
    visual: {
      kind: 'paperGrip',
      part: 'body',
      w: width,
      h: height,
      value: text(width) + ' × ' + text(height),
      tip: tr('테두리를 끌어 {0} 이동', noun),
    },
    drag: move,
  })
  for (const right of [false, true]) {
    const dir = right ? 1 : -1
    list.push({
      x: right ? width : 0,
      y: height / 2,
      focus: 'body',
      label: tr('{0} {1} 너비', noun, (right ? tr('오른쪽') : tr('왼쪽'))),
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
  if (passage) {
    const marker = blocks[0]?.rows[0]
    if (marker)
      list.push({
        x: marker.x,
        y: 0,
        focus: 'body',
        label: tr('첫 줄 들여쓰기'),
        cursor: 'ew-resize',
        visual: {
          kind: 'dialogueGrip',
          part: 'indent',
          w: firstIndent,
          h: height,
          value: text(firstIndent),
          tip: tr('각 문단 첫 줄만 이동 · Shift 한 글자씩'),
        },
        drag: (dx, _dy, shift) => {
          const next = shift ? fs * Math.round((firstIndent + dx) / fs) : firstIndent + dx
          return [[[...base, 'firstIndent'], round(Math.max(0, Math.min(width - minWidth + firstIndent, next)))]]
        },
      })
  }
  if (indent > 0) {
    const x = blocks.find((q) => q.speaker)!.x + indent
    list.push({
      x,
      y: 0,
      focus: 'body',
      label: tr('발언 시작 위치'),
      cursor: 'ew-resize',
      visual: {
        kind: 'dialogueGrip',
        part: 'indent',
        w: indent,
        h: height,
        value: text(indent),
        tip: tr('화자와 본문 간격 · Shift 한 글자씩'),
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
      label: tr('{0} 줄 간격', noun),
      cursor: 'ns-resize',
      visual: {
        kind: 'dialogueGrip',
        part: 'leading',
        w: width,
        h: leading,
        value: text(leading),
        tip: tr('전체 줄 간격 조절 · Shift 반 글자씩'),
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
      label: i + 1 + (passage ? tr('번 문단 순서') : tr('번 발언 순서')),
      cursor: 'ns-resize',
      visual: {
        kind: 'dialogueGrip',
        part: 'turn',
        w: side ? -width : width,
        h: bottom - y + fs * 0.5,
        value: i + 1 + ' · ' + (speaker || tr('본문')),
        tip: passage ? tr('문단 이동 · 클릭해서 편집') : tr('화자와 발언을 함께 이동 · 클릭해서 편집'),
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
      label: tr('그림 자리 크기'),
      visual: {
        kind: 'dialogueGrip',
        part: 'slot',
        w: -dir * slot.width,
        h: slot.height,
        tip: tr('그림 주위로 글 흐르기 · Shift 비율 유지 · Ctrl/⌘ 자유 조절'),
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
