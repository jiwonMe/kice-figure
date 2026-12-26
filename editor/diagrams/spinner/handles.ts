import { t } from '../../../src/i18n/index'
import type { Handle } from '../../canvas/gizmo'
import { round, type Path } from '../../model'
import type { ExamSpinnerMark as Spinner } from '../../../src/diagrams/spinner/types'
import {
  bearing,
  divideSpinner,
  onDial,
  resizeSpinner,
  spinnerLayout,
  turn,
} from '../../../src/diagrams/spinner/geometry'

export type SpinnerGripShape = {
  kind: 'spinnerGrip'
  part: 'radius' | 'disc' | 'pointer' | 'divider' | 'label'
  value: string
  tip: string
  angle: number
  length: number
  offset?: { x: number; y: number }
}
export function spinnerHandles(m: Spinner, base: Path, z: number, focused?: string[]): Handle[] {
  const { r, angle, pointer, pivot, sectors } = spinnerLayout(m)
  const handles: Handle[] = []
  const zoom = Math.max(0.025, z)
  const labelAt = (i: number) => 'slice:' + i
  const delta = (p: { x: number; y: number }, dx: number, dy: number) =>
    turn(bearing(p.x + dx, p.y + dy) - bearing(p.x, p.y))
  const snap = (v: number, step: number) => (step ? round(Math.round(v / step) * step) : round(v))
  // Keep the two global controls outside the rim, away from the fixed arrow.
  const outer = r + 25 / zoom
  const sizeAt = onDial(outer, 135)
  handles.push({
    ...sizeAt,
    label: t('회전판 크기'),
    cursor: 'nwse-resize',
    visual: {
      kind: 'spinnerGrip',
      part: 'radius',
      angle: 135,
      length: r,
      tip: t('가운데 고정 · Shift 10 px씩'),
      value: t('지름 {0}', round(2 * r)) + ' px',
    },
    drag(dx, dy, shift) {
      const next = snap(r + (dx + dy) * Math.SQRT1_2, shift ? 10 : 0)
      return [[base, resizeSpinner(m, Math.max(10, next))]]
    },
  })
  const ring = onDial(outer, 225)
  handles.push({
    ...ring,
    label: t('원판 돌리기'),
    cursor: 'grab',
    handlesAlt: true,
    visual: {
      kind: 'spinnerGrip',
      part: 'disc',
      angle: 225,
      length: r,
      tip: t('원판만 돌리기 · Shift 15°씩 · Alt 초기화'),
      value: round(angle) + '°',
    },
    drag(dx, dy, shift, _precise, alt) {
      return [[[...base, 'angle'], alt ? -90 : snap(turn(angle + delta(ring, dx, dy)), shift ? 15 : 0)]]
    },
  })
  if (m.showPointer !== false)
    handles.push({
      ...pivot,
      label: t('화살표 돌리기'),
      cursor: 'grab',
      handlesAlt: true,
      visual: {
        kind: 'spinnerGrip',
        part: 'pointer',
        angle: pointer,
        length: r * 1.089,
        tip: t('Shift 칸 중심에 맞추기 · Alt 12시 방향'),
        value: round(pointer) + '°',
      },
      drag(dx, dy, shift, _precise, alt) {
        const next = pointer + delta(pivot, dx, dy)
        const nearest = sectors.reduce((a, b) =>
          Math.abs(turn(a.mid - next)) <= Math.abs(turn(b.mid - next)) ? a : b,
        )
        return [[[...base, 'pointer'], alt ? 0 : round(turn(shift ? nearest.mid : next))]]
      },
    })
  for (const { i, start, span, mid, label, slice } of sectors) {
    const point = onDial(r, start)
    const prev = sectors[(i + sectors.length - 1) % sectors.length]
    const percent = Math.round((span / 3.6) * 10) / 10 + '%'
    handles.push({
      ...point,
      label: t('{0}번 칸 경계', i + 1),
      cursor: 'grab',
      handlesAlt: true,
      visual: {
        kind: 'spinnerGrip',
        part: 'divider',
        tip: t('양옆 칸 비율 조절 · Shift 5°씩 · Alt 양쪽 균등'),
        value: round(span) + '° · ' + percent,
        angle: start,
        length: r,
      },
      drag(dx, dy, shift, _precise, alt) {
        const d = alt ? (span - prev.span) / 2 : snap(delta(point, dx, dy), shift ? 5 : 0)
        return [[base, divideSpinner(m, i, d)]]
      },
    })
    // Put the type handle at the rim, leaving text itself open for double click.
    const focus = labelAt(i)
    const pin = onDial(r, mid)
    const visible = ((span * Math.PI) / 180) * r * zoom > 40 || focused?.includes(focus)
    if (visible)
      handles.push({
        ...pin,
        focus,
        label: t('{0}번 칸 문구', i + 1),
        cursor: 'move',
        handlesAlt: true,
        visual: {
          kind: 'spinnerGrip',
          part: 'label',
          angle: mid,
          length: r,
          offset: { x: label.x - pin.x, y: label.y - pin.y },
          tip: t('클릭해 문구 선택 · 드래그해 이동 · Alt 가운데'),
          value: (slice.title || t('{0}번', i + 1)) + ' · ' + percent,
        },
        drag(dx, dy, shift, _precise, alt) {
          const x = (slice.dx ?? 0) + (shift && Math.abs(dy) > Math.abs(dx) ? 0 : dx)
          const y = (slice.dy ?? 0) + (shift && Math.abs(dy) <= Math.abs(dx) ? 0 : dy)
          return [[[...base, 'slices', i], { ...slice, dx: alt ? 0 : round(x), dy: alt ? 0 : round(y) }]]
        },
      })
  }
  return handles
}
