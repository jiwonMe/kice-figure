import { t } from '../../src/i18n/index'
import type { WindFieldMark, WindSample } from '../../src/earth/wind-types'
import { windLayout } from '../../src/earth/wind-geometry'
import { directionOf, offsetPoint } from '../../src/graphics/diagram-vector'
import { dragAngle } from '../canvas/gizmo-alignment'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'

export function windHandles(m: WindFieldMark, base: Path) {
  const {
    cells,
    rows,
    cols,
    width,
    height,
    barb,
    anchor,
    scale,
    fs,
    headSize,
    radius,
    divisions,
    barbUnit,
    reference,
  } = windLayout(m)
  const vectors: Handle[] = [],
    grips: Handle[] = []
  for (const q of cells) {
    const { r, c, center, s, angle, speed, length, b, a, count } = q
    const focus = 'cell:' + r + ':' + c,
      showFor = [focus],
      label = t('{0}행 {1}열', r + 1, (c + 1))
    const path = [...base, 'samples', r, c]
    const pivot = barb ? 0 : anchor,
      back = pivot > 0.5
    const point = back ? a : b
    const reach = Math.max(pivot, 1 - pivot)
    const change = (deg: number, value: number): ReturnType<Drag> => [
      [path, [round(deg), Math.max(0, round(value)), ...s.slice(2)]],
    ]
    const drag: Drag = (dx, dy, shift) => {
      const p = { x: point.x + dx, y: point.y + dy }
      const d = Math.hypot(p.x - center.x, p.y - center.y)
      const next = d < 0.001 ? angle : back ? directionOf(p, center) : directionOf(center, p)
      return change(dragAngle(next, shift), barb ? speed : d / (reach * scale))
    }
    vectors.push({
      ...center,
      focus,
      label: label + (barb ? t(' 풍향') : t(' 방향과 세기')),
      cursor: 'crosshair',
      visual: { kind: 'windArrow', angle, value: speed, length, barb, anchor: pivot, radius, head: headSize },
      drag,
      nudge: (x, y) => change(angle - x, speed - y * (barb ? barbUnit / divisions : 1 / scale)),
    })
    const dx = s[3] ?? 0,
      dy = s[4] ?? 0
    grips.push({
      ...center,
      focus,
      showFor,
      label: t('{0} 관측점', label),
      cursor: 'move',
      visual: { kind: 'windSite', radius: barb ? radius : 1, dx, dy },
      drag: (x, y, shift) => {
        const nx = round(dx + x),
          ny = round(dy + y)
        const sample: WindSample = [
          angle,
          speed,
          s[2] ?? 0,
          !shift && Math.abs(nx) < 3 ? 0 : nx,
          !shift && Math.abs(ny) < 3 ? 0 : ny,
        ]
        return [[path, sample]]
      },
      nudge: (x, y) => [[path, [angle, speed, s[2] ?? 0, round(dx + x), round(dy + y)]]],
    })
    if (barb) {
      const dir = offsetPoint({ x: 0, y: 0 }, angle, 1)
      const set = (v: number) => change(angle, (Math.max(0, Math.min(32 * divisions, v)) * barbUnit) / divisions)
      grips.push({
        ...b,
        focus,
        showFor,
        label: t('{0} 깃 개수', label),
        cursor: 'grab',
        visual: { kind: 'windSpeed', angle, value: speed, count, divisions },
        drag: (x, y) => set(count - Math.round((x * dir.x + y * dir.y) / 5)),
        nudge: (x, y) => set(count + x - y),
      })
    }
  }
  for (const vertical of [false, true]) {
    const count = vertical ? rows : cols
    if (count < 2) continue
    const key = vertical ? 'pitchY' : 'pitchX',
      value = m[key]
    grips.push({
      x: vertical ? 0 : width,
      y: vertical ? height : 0,
      focus: 'diagram',
      label: vertical ? t('관측 행 간격') : t('관측 열 간격'),
      cursor: vertical ? 'ns-resize' : 'ew-resize',
      visual: {
        kind: 'windPitch',
        vertical,
        value,
        count,
        length: vertical ? height : width,
        span: vertical ? width : height,
      },
      drag: (x, y) => [[[...base, key], Math.max(0.1, round(value + (vertical ? y : x) / (count - 1)))]],
    })
  }
  if (reference) {
    const { item, b, length } = reference,
      path = [...base, 'reference'],
      focus = 'reference'
    grips.push({
      x: item.x,
      y: item.y,
      focus,
      label: t('기준 화살표'),
      cursor: 'move',
      visual: { kind: 'windScale', tip: false, length, scale },
      drag: (x, y) => [
        [[...path, 'x'], round(item.x + x)],
        [[...path, 'y'], round(item.y + y)],
      ],
    })
    grips.push({
      ...b,
      focus,
      label: t('풍속 배율'),
      cursor: 'ew-resize',
      visual: { kind: 'windScale', tip: true, length, scale },
      drag: (x) => [[[...base, 'scale'], Math.max(0.01, round(scale + x / item.speed))]],
    })
    if (item.label) grips.push(offsetGrip(item.label, b, fs, [...path, 'label'], focus, t('기준값 표기'), fs * 1.7))
  }
  return [...vectors, ...grips]
}
