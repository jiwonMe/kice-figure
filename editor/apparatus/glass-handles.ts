import { t as tr } from '../../src/i18n/index'
import type { GlasswareMark } from '../../src/apparatus/glass-types'
import { glassLayout, glassNames } from '../../src/apparatus/glass-geometry'
import { dragGlassLevel } from '../../src/apparatus/glass-edit'
import type { Handle, Drag } from '../canvas/gizmo'
import { naturalHandles } from '../earth/natural-handles'
import { particleHandles } from '../chemistry/particle-handles'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'

const fraction = (v: number) => Math.max(0, Math.min(1, +v.toFixed(5)))
const positive = (v: number) => Math.max(0.1, round(v))
export function glassHandles(m: GlasswareMark, base: Path) {
  const { vessels, bridges, fs } = glassLayout(m)
  const bodies: Handle[] = [],
    controls: Handle[] = [],
    levels: Handle[] = [],
    labels: Handle[] = []
  for (const [i, t] of vessels.entries()) {
    const {
      x,
      y,
      q,
      r,
      w,
      h,
      top,
      depth,
      base: bottomDepth,
      bottom,
      neck,
      nr,
      wall,
      flask,
      bulb,
      cy,
      addition,
      measure,
    } = t
    const p = [...base, 'vessels', i],
      focus = 'vessels:' + i,
      showFor = [focus],
      name = q.id + ' ' + tr(glassNames[q.kind])
    if (q.contents) {
      const mark = q.contents.mark,
        path = [...p, 'contents', 'mark'],
        prefix = 'contents:' + i + ':'
      const child = mark.type === 'particleScene' ? particleHandles(mark, path) : naturalHandles(mark, path)
      const visible = [prefix + 'diagram', ...new Set(child.map((h) => prefix + (h.focus ?? 'diagram')))]
      for (const h of child)
        controls.push({
          ...h,
          focus: prefix + (h.focus ?? 'diagram'),
          x: h.x + mark.x + t.anchor.x,
          y: h.y + mark.y + t.anchor.y,
          label: q.id + ' · ' + h.label,
          showFor: h.showFor ? h.showFor.map((k) => prefix + (k || 'diagram')) : visible,
        })
    }
    const move: Drag = (dx, dy) => [
      [[...p, 'x'], round(x + dx)],
      [[...p, 'y'], round(y + dy)],
    ]
    bodies.push({
      x,
      y: cy,
      focus,
      label: name,
      cursor: 'move',
      drag: move,
      visual: { kind: 'glassBody', x, y: cy, d: t.outline, w, h: h + neck },
    })
    const size: Drag = (dx) => {
      const width = positive(w + dx * 2)
      const changes: ReturnType<Drag> = [[[...p, 'width'], width]]
      if (bulb) changes.push([[...p, 'height'], width])
      return changes
    }
    controls.push({
      x: x + r,
      y: t.cone ? bottom : cy,
      focus,
      showFor,
      label: tr('{0} 지름', name),
      cursor: 'ew-resize',
      drag: size,
      visual: { kind: 'glassWidth', r, h: flask ? 0 : h, wall: false, side: 1 },
    })
    if (flask)
      controls.push({
        x: x + nr,
        y: y + neck * 0.56,
        focus,
        showFor,
        cursor: 'ew-resize',
        label: tr('{0} 목 지름', name),
        visual: { kind: 'glassWidth', r: nr, h: neck * 0.63, wall: false, side: 1 },
        drag: (dx) => [[[...p, 'neckWidth'], Math.min(w * 0.86, positive(nr * 2 + dx * 2))]],
      })
    else
      controls.push({
        x: x - r + wall,
        y: y + h * 0.24,
        focus,
        showFor,
        cursor: 'ew-resize',
        label: tr('{0} 유리 두께', name),
        visual: { kind: 'glassWidth', r: wall, h: h * 0.18, wall: true, side: -1 },
        drag: (dx) => [[[...p, 'wall'], Math.min(r * 0.4, Math.max(0, round(wall + dx)))]],
      })
    const rim = flask ? neck : h
    controls.push({
      x,
      y: y - depth,
      focus,
      showFor,
      label: name + (flask ? tr(' 목 길이') : tr(' 입구 높이')),
      cursor: 'ns-resize',
      visual: { kind: 'glassRim', width: nr * 2, neck: flask, dy: rim },
      drag: (_, dy) => {
        const v = positive(rim - dy)
        return [
          [[...p, 'y'], round(y + rim - v)],
          [[...p, flask ? 'neck' : 'height'], v],
        ]
      },
    })
    controls.push({
      x,
      y: y + depth,
      focus,
      showFor,
      label: tr('{0} 원근', name),
      cursor: 'ns-resize',
      visual: { kind: 'glassDepth', r: t.rim, depth },
      drag: (_, dy) => [[[...p, 'depth'], Math.min(nr * 0.98, positive(depth + dy))]],
    })
    if (!bulb)
      controls.push({
        x,
        y: (t.thermal?.base ?? bottom) + bottomDepth,
        focus,
        showFor,
        label: tr('{0} 바닥', name),
        cursor: 'ns-resize',
        visual: { kind: 'glassBase', r, depth: bottomDepth, h },
        drag: (_, dy) => [[[...p, 'height'], positive(h + dy)]],
      })
    for (const bed of [false, true]) {
      if (bed && !q.bed) continue
      const at = bed ? t.floor : t.surface,
        value = bed ? t.sediment : t.level
      const radius = bed ? t.ri : t.liquidRadius
      const peer = vessels.find(
        (a) =>
          a !== t &&
          (bed ? !!a.q.bed : a.q.level !== undefined) &&
          Math.abs((bed ? a.floor : a.surface) - at) < 0.001,
      )
      const adjust = (dy: number, snap: number): ReturnType<Drag> => [
        [[...p, ...(bed ? ['bed'] : []), 'level'], dragGlassLevel(t, vessels, bed, dy, snap)],
      ]
      levels.push({
        x: x + (bed ? 1 : -1) * radius,
        y: at,
        focus,
        showFor: value || bed ? ['', 'diagram', focus] : showFor,
        label: name + (bed ? tr(' 퇴적층 높이') : tr(' 수면')),
        cursor: 'ns-resize',
        visual: {
          kind: 'glassLevel',
          r: radius,
          depth: bed ? t.di : t.liquidDepth,
          low: bottom - at,
          high: top - at,
          value,
          bed,
          peer: peer && peer.x - x + (bed ? 1 : -1) * (peer.r - radius),
        },
        drag: (_, dy, shift) => adjust(dy, shift ? 0 : 4),
        nudge: (_, dy) => adjust(dy, 0),
      })
    }
    if (q.bed && q.bed.texture !== 'solid')
      controls.push({
        x: x - r * 0.57,
        y: t.bed.y,
        focus,
        showFor,
        cursor: 'ew-resize',
        label: tr('{0} 알갱이 크기', name),
        visual: { kind: 'glassBed', size: t.bedSize },
        drag: (dx) => [[[...p, 'bed', 'size'], Math.min(w, Math.max(w / 67, round(t.bedSize + dx)))]],
      })
    if (t.thermal) {
      const path = [...p, 'thermal']
      for (const part of ['probe', 'stirrer'] as const) {
        const a = t.thermal[part]
        if (!a) continue
        const stir = part === 'stirrer'
        const title = name + (stir ? tr(' 젓개') : tr(' 온도계'))
        controls.push(
          {
            x: a.x,
            y: a.top,
            focus,
            showFor,
            cursor: 'move',
            label: tr('{0} 위치', title),
            visual: { kind: 'cupStem', height: a.bottom - a.top, stir, lift: a.lift },
            drag: (dx, dy) => [
              [[...path, part + 'Offset'], Math.max(-0.8, Math.min(0.8, round(a.offset + dx / t.ri)))],
              [[...path, part + 'Lift'], Math.max(0.12, Math.min(1.5, round(a.lift - dy / h)))],
            ],
          },
          {
            x: a.x,
            y: a.bottom,
            focus,
            showFor,
            cursor: 'ns-resize',
            label: tr('{0} 깊이', title),
            visual: { kind: 'cupTip', depth: a.depth, stir, immersed: a.immersed },
            drag: (_, dy) => [
              [[...path, part + 'Depth'], Math.max(0.15, Math.min(0.99, round(a.depth + dy / h)))],
            ],
          },
        )
        if (!stir)
          controls.push({
            x: a.x,
            y: a.reading,
            focus,
            showFor,
            cursor: 'ns-resize',
            label: tr('{0} 액주', title),
            visual: { kind: 'cupReading', high: a.high - a.reading, low: a.low - a.reading, value: a.column },
            drag: (_, dy) => [[[...path, 'column'], fraction(a.column - dy / (a.low - a.high))]],
          })
      }
    }
    if (t.burette) {
      const b = t.burette,
        k = [...p, 'burette'],
        { s, cx, low, top, tap, r, divisions, stand } = b
      const shift: Drag = (dx, dy) => [
        [[...k, 'lift'], round(s.lift - dy)],
        [[...k, 'offset'], round((s.offset ?? 0) + dx)],
      ]
      controls.push({
        x: cx,
        y: (top + low) * 0.5,
        focus,
        label: tr('{0} 뷰렛', name),
        cursor: 'move',
        drag: shift,
        visual: { kind: 'glassBody', x: cx, y: (top + low) * 0.5, d: b.d, w: r * 2, h: b.h },
      })
      controls.push({
        x: cx,
        y: top,
        focus,
        showFor,
        label: tr('{0} 뷰렛 길이', name),
        cursor: 'ns-resize',
        visual: { kind: 'glassRim', width: r * 2, neck: false, dy: b.h },
        drag: (_, dy) => [[[...k, 'height'], positive(b.h - dy)]],
      })
      controls.push({
        x: cx + r,
        y: top + (low - top) * 0.75,
        focus,
        showFor,
        label: tr('{0} 뷰렛 지름', name),
        cursor: 'ew-resize',
        visual: { kind: 'glassWidth', r, h: (low - top) * 0.44, wall: false, side: 1 },
        drag: (dx) => [[[...k, 'width'], positive(s.width + dx * 2)]],
      })
      controls.push({
        x: cx,
        y: tap,
        focus,
        label: tr('{0} 꼭지', name),
        cursor: 'move',
        drag: shift,
        click: [[[...k, 'closed'], !s.closed]],
        visual: {
          kind: 'glassTap',
          closed: !!s.closed,
          size: r * 0.92,
          left: -b.valveWidth * 0.5,
          right: b.valveWidth * 0.5,
          high: top - tap,
          low: b.end - tap,
          value: b.level,
        },
      })
      controls.push({
        x: cx - r,
        y: b.line,
        focus,
        showFor,
        label: tr('{0} 뷰렛 액면', name),
        cursor: 'ns-resize',
        visual: {
          kind: 'glassLevel',
          r,
          depth: r * 0.076,
          low: low - b.line,
          high: top - b.line,
          value: b.level,
          bed: false,
        },
        drag: (_, dy) => [[[...k, 'level'], fraction(b.level - dy / (low - top))]],
      })
      const ticks = (d: number): ReturnType<Drag> => [
        [[...k, 'divisions'], Math.max(1, Math.min(256, divisions + Math.round(d)))],
      ]
      controls.push({
        x: cx + r,
        y: top + (low - top) * 0.26,
        focus,
        showFor,
        cursor: 'ns-resize',
        label: tr('{0} 눈금 수', name),
        visual: { kind: 'glassGraduations', count: divisions, h: low - top, side: 1 },
        drag: (_, dy) => ticks(dy / 2),
        nudge: (_, dy) => ticks(dy),
      })
      if (stand)
        controls.push({
          x: stand.x,
          y: stand.y,
          focus,
          showFor,
          label: tr('{0} 고정대', name),
          cursor: 'move',
          visual: { kind: 'glassClamp', width: cx - stand.x },
          drag: (dx, dy) => [
            [[...k, 'stand', 'offset'], round(stand.x + dx - cx)],
            [[...k, 'stand', 'at'], fraction(stand.at + dy / (low - top))],
          ],
        })
    }
    if (measure && q.measure)
      controls.push({
        ...measure,
        focus,
        showFor,
        label: tr('{0} 치수선', name),
        cursor: 'ew-resize',
        visual: { kind: 'glassRuler', height: measure.low - measure.high, offset: q.measure.offset },
        drag: (dx) => [[[...p, 'measure', 'offset'], round(q.measure!.offset + dx)]],
      })
    if (addition && q.addition)
      controls.push({
        ...addition,
        focus,
        showFor,
        label: tr('{0} 첨가물 높이', name),
        cursor: 'ns-resize',
        visual: { kind: 'glassLift', w: addition.w, lift: q.addition.lift },
        drag: (_, dy) => [[[...p, 'addition', 'lift'], positive(q.addition!.lift - dy)]],
      })
    for (const { value, at, path, title, dx, dy } of t.labels)
      if (value) labels.push(offsetGrip(value, at, fs, [...p, ...path], focus, name + ' ' + title, dx, dy))
  }
  for (const b of bridges) {
    const { q, i, x, y, from, to, top, bottom, bore, delta } = b
    const focus = 'bridges:' + i,
      p = [...base, 'bridges', i],
      name = tr('연결관 {0}', (i + 1))
    const move: Drag = (dx, dy) => {
      const changes: ReturnType<Drag> = []
      if (from !== to) changes.push([[...p, 'tap'], fraction((x + dx - from) / (to - from))])
      if (top !== bottom) changes.push([[...p, 'at'], fraction((bottom - y - dy) / (bottom - top))])
      return changes
    }
    controls.push({
      x,
      y,
      focus,
      label: tr('{0} 밸브', name),
      cursor: 'move',
      drag: move,
      visual: {
        kind: 'glassTap',
        low: bottom - y,
        high: top - y,
        left: from - x,
        right: to - x,
        size: bore,
        value: q.tap ?? 0.5,
      },
    })
    if (q.label) labels.push(offsetGrip(q.label, b, fs, [...p, 'label'], focus, tr('{0} 표기', name), 0, -bore * 1.89))
    if (q.difference)
      labels.push(offsetGrip(q.difference, delta, fs, [...p, 'difference'], focus, tr('{0} 수위차', name), fs * 1.19))
  }
  return [...bodies, ...levels, ...labels, ...controls]
}
