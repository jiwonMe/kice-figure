import { t } from '../../src/i18n/index'
import { dragNote, noteGrips, plateLabel, resizePlate } from '../../src/illustration/bitmap-edit'
import { plateGeometry } from '../../src/illustration/bitmap-geometry'
import type { BitmapPlateMark as Plate } from '../../src/illustration/bitmap-types'
import type { Handle, Drag } from '../canvas/gizmo'
import { round, type Path } from '../model'
export type BitmapGripShape = {
  kind: 'bitmapGrip'
  part: 'resize' | 'target' | 'bend' | 'caption' | 'distance' | 'edge' | 'route'
  tip: string
  value: string
  w?: number
  h?: number
  d?: string
  x?: number
  y?: number
}
export function bitmapHandles(m: Plate, base: Path): Handle[] {
  const handles: Handle[] = []
  const value = (p: { x: number; y: number }) => 'X ' + round(p.x) + '   Y ' + round(p.y)
  handles.push({
    x: m.width,
    y: m.height,
    cursor: 'nwse-resize',
    label: t('삽화 크기'),
    visual: {
      kind: 'bitmapGrip',
      part: 'resize',
      tip: t('비율 유지 · Shift 자유 조절 · 주석 크기 유지'),
      value: round(m.width) + ' × ' + round(m.height),
    },
    drag: (dx, dy, shift) => {
      const { width, height } = resizePlate(m, { x: m.width + dx, y: m.height + dy }, !shift)
      return [
        [[...base, 'width'], width],
        [[...base, 'height'], height],
      ]
    },
  })
  m.notes.forEach((n, i) => {
    if (n.hidden || n.locked) return
    const focus = 'note:' + i
    const path = [...base, 'notes', i],
      name = plateLabel(n)
    const move: Drag = (dx, dy, shift) => [[path, dragNote(m, n, 'move', dx, dy, shift)]]
    const { ink, bounds, label } = plateGeometry(m, n)
    if (ink.length && 'a' in n)
      handles.push({
        x: bounds.x,
        y: bounds.y,
        label: t('{0} 전체 이동', name),
        cursor: 'move',
        focus,
        drag: move,
        nudge: move,
        visual: {
          kind: 'bitmapGrip',
          part: 'route',
          d: ink.map((p) => p.d).join(''),
          x: bounds.x,
          y: bounds.y,
          value: value(bounds),
          tip: t('선을 끌어 주석 전체 이동 · Shift 한 축'),
        },
      })
    for (const { pt, key, name: title } of noteGrips(m, n)) {
      const caption = !!label && (n.kind === 'label' || (n.kind === 'leader' && key === 'b'))
      const part = caption
        ? 'caption'
        : key === 'via'
          ? 'bend'
          : key === 'offset'
            ? 'distance'
            : n.kind === 'leader' || n.kind === 'point'
              ? 'target'
              : 'edge'
      handles.push({
        ...pt,
        label: name + ' · ' + title,
        cursor: 'move',
        focus,
        nudge: move,
        visual: {
          kind: 'bitmapGrip',
          part,
          w: caption ? label.width : undefined,
          h: caption ? label.height : undefined,
          tip: t('{0} 조정 · Shift 방향 고정', title),
          value: value(pt),
        },
        drag: (dx, dy, shift) => [[path, dragNote(m, n, key, dx, dy, shift)]],
      })
    }
  })
  return handles
}
