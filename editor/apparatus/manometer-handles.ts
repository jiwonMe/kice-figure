import { t as tr } from '../../src/i18n/index'
import { manometerLayout } from '../../src/apparatus/manometer-geometry'
import type { ManometerMark, TubeAnchor } from '../../src/apparatus/manometer-types'
import type { DiagramPoint } from '../../src/graphics/diagram-types'
import { levelRange, otherSide, setTubeLevel } from '../../src/apparatus/manometer-edit'
import { delta, dot } from '../../src/graphics/geometry-clip'
import { measurementHandles } from '../properties/measurement-handles'
import { offsetGrip } from '../properties/label-handles'
import { round, type Path } from '../model'
import type { Handle } from '../canvas/gizmo'

export function manometerHandles(m: ManometerMark, base: Path) {
  const { fs, flasks, tubes, bridges, guides } = manometerLayout(m)
  const shapes: Handle[] = [],
    ends: Handle[] = [],
    levels: Handle[] = [],
    labels: Handle[] = [],
    valves: Handle[] = []
  const measures = measurementHandles(base, fs, guides, [], (a: TubeAnchor, x, y) =>
    typeof a === 'object' && 'tube' in a ? { ...a, dx: round((a.dx ?? 0) + x), dy: round((a.dy ?? 0) + y) } : a,
  )
  function valve(
    path: Path,
    focus: string,
    label: string,
    p: DiagramPoint,
    a: DiagramPoint,
    b: DiagramPoint,
    spec: { at?: number; closed?: boolean },
    size: number,
  ) {
    const dir = delta(b, a),
      sq = dot(dir, dir),
      angle = (Math.atan2(dir.y, dir.x) * 180) / Math.PI
    valves.push({
      ...p,
      focus,
      label,
      cursor: 'pointer',
      visual: { kind: 'valve', angle, size, open: !spec.closed },
      click: [[[...path, 'closed'], !spec.closed]],
      drag: (x, y) => [
        [[...path, 'at'], Math.min(1, Math.max(0, round((spec.at ?? 0.5) + (sq ? dot(dir, { x, y }) / sq : 0))))],
      ],
    })
  }
  for (const [i, f] of flasks.entries()) {
    const { flask: u, x, y, w, h, r, outline, gas, liquid, stop } = f
    const path = [...base, 'flasks', i],
      focus = 'flasks:' + u.id,
      name = tr('플라스크 {0}', u.id),
      showFor = [focus]
    shapes.push({
      x,
      y,
      focus,
      label: name,
      cursor: 'move',
      visual: { kind: 'deviceBody', x, y, d: outline, width: w, height: h },
      drag: (dx, dy) => [
        [[...path, 'x'], round(x + dx)],
        [[...path, 'y'], round(y + dy)],
      ],
    })
    ends.push({
      x: x + r,
      y,
      focus,
      label: tr('{0} 지름', name),
      showFor,
      cursor: 'ew-resize',
      visual: { kind: 'radius', angle: 0, radius: r },
      drag: (dx) => [[[...path, 'width'], Math.max(1, round(w + 2 * dx))]],
    })
    if (u.kind !== 'round')
      ends.push({
        x,
        y: stop,
        focus,
        showFor,
        label: tr('{0} 목 길이', name),
        cursor: 'ns-resize',
        visual: { kind: 'tubeMouth', width: f.neckWidth, rim: true, height: f.neck },
        drag: (_, dy) => [[[...path, 'neck'], Math.max(0.1, round(f.neck - dy))]],
      })
    if (u.funnel) {
      const { height, width, label, closed } = u.funnel
      const q = f.funnel
      ends.push({
        ...q,
        focus,
        showFor,
        label: tr('{0} 깔때기 높이', name),
        cursor: 'ns-resize',
        visual: { kind: 'tubeMouth', width, rim: true, height },
        drag: (_, dy) => [[[...path, 'funnel', 'height'], Math.max(0.1, round(height - dy))]],
      })
      ends.push({
        x: q.x + width / 2,
        y: q.y + height * 0.25,
        focus,
        showFor,
        label: tr('{0} 깔때기 너비', name),
        cursor: 'ew-resize',
        visual: { kind: 'deviceEdge', angle: 0, value: width },
        drag: (dx) => [[[...path, 'funnel', 'width'], Math.max(0.1, round(width + 2 * dx))]],
      })
      valves.push({
        x: q.x,
        y: q.y + height * 0.557,
        focus,
        label: tr('{0} 깔때기 꼭지', name),
        cursor: 'pointer',
        visual: { kind: 'valve', angle: 90, size: w * 0.086, open: !closed },
        drag: () => [],
        click: [[[...path, 'funnel', 'closed'], !closed]],
      })
      if (label)
        labels.push(
          offsetGrip(
            label,
            { x: q.x + width / 2, y: q.y + height * 0.21 },
            fs,
            [...path, 'funnel', 'label'],
            focus,
            tr('{0} 깔때기 표기', name),
            fs * 1.62,
            0,
          ),
        )
    }
    if (u.level !== undefined) {
      const width =
        u.kind === 'cone'
          ? u.level * f.neckWidth + (1 - u.level) * w
          : 2 * Math.sqrt(Math.max(0, r * r - (y - f.surface) ** 2))
      levels.push({
        x,
        y: f.surface,
        focus,
        showFor,
        label: tr('{0} 액면', name),
        cursor: 'ns-resize',
        visual: {
          kind: 'liquidLevel',
          fraction: true,
          width,
          value: u.level,
          up: f.surface - f.top,
          down: f.bottom - f.surface,
        },
        drag: (_, dy) => [[[...path, 'level'], Math.max(0, Math.min(1, round(u.level! - dy / h)))]],
      })
    }
    if (u.gas) labels.push(offsetGrip(u.gas, gas, fs, [...path, 'gas'], focus, tr('{0} 기체 표기', name)))
    if (u.liquid) labels.push(offsetGrip(u.liquid, liquid, fs, [...path, 'liquid'], focus, tr('{0} 액체 표기', name)))
  }
  for (const [i, f] of tubes.entries()) {
    const { tube: t, d, pins, rx, ry, x, y, r } = f
    const p = [...base, 'tubes', i],
      focus = 'tubes:' + t.id,
      showFor = [focus, 'left:' + t.id, 'right:' + t.id],
      name = tr('U자관 {0}', t.id)
    shapes.push({
      ...pins.middle,
      focus,
      label: name,
      cursor: 'move',
      visual: {
        kind: 'deviceBody',
        d,
        ...pins.middle,
        width: t.span + t.bore,
        height: ry + Math.max(t.left.height, t.right.height),
      },
      drag: (dx, dy) => [
        [[...p, 'x'], round(x + dx)],
        [[...p, 'y'], round(y + dy)],
      ],
    })
    ends.push({
      ...pins.bottom,
      focus,
      showFor,
      label: tr('{0} 굽은 부분 깊이', name),
      cursor: 'ns-resize',
      visual: { kind: 'tubeBend', width: t.span + t.bore, depth: ry + r },
      drag: (_, dy) => [[[...p, 'drop'], Math.max(r + 0.05, round(ry + dy))]],
    })
    if (t.label)
      labels.push(
        offsetGrip(t.label, pins.bottom, fs * 0.89, [...p, 'label'], focus, tr('{0} 설명', name), 0, fs * 1.13),
      )
    for (const a of f.arms) {
      const { side, arm, link, surface, top } = a,
        sign = side === 'left' ? -1 : 1,
        n = t.id + (sign < 0 ? tr(' 왼쪽') : tr(' 오른쪽'))
      const key = side + ':' + t.id,
        path = [...p, side]
      const { lo, hi } = levelRange(t, side)
      levels.push({
        ...surface,
        focus: key,
        label: tr('{0} 액면', n),
        cursor: 'ns-resize',
        visual: {
          kind: 'liquidLevel',
          width: t.bore,
          value: arm.level,
          up: hi - arm.level,
          down: arm.level - lo,
          peer: t.coupled ? delta(pins[otherSide(side)], surface) : undefined,
        },
        drag: (_, dy, shift) => [
          [p, setTubeLevel(t, side, shift ? Math.round(arm.level - dy) : round(arm.level - dy))],
        ],
      })
      ends.push({
        x: a.x,
        y,
        focus,
        showFor,
        label: tr('{0} 관 간격', n),
        cursor: 'ew-resize',
        visual: { kind: 'tubeSpan', width: t.bore, other: -sign * t.span },
        drag: (dx) => {
          const span = Math.max(t.bore + 0.1, round(t.span + dx * sign))
          return [
            [[...p, 'span'], span],
            [[...p, 'x'], round(x + (span - t.span) * sign * 0.5)],
          ]
        },
      })
      if (!link || link.frame.flask.kind !== 'round')
        ends.push({
          ...top,
          focus: key,
          showFor,
          label: tr('{0} 관 높이', n),
          cursor: 'ns-resize',
          visual: { kind: 'tubeMouth', width: t.bore, rim: arm.end === 'rim', height: arm.height },
          drag: (_, dy) => [[[...path, 'height'], Math.max(0.1, arm.level, round(arm.height - dy))]],
        })
      if (sign > 0)
        ends.push({
          x: a.x + r,
          y: y - arm.height * 0.235,
          focus,
          showFor,
          label: tr('{0} 관 굵기', name),
          cursor: 'ew-resize',
          visual: { kind: 'tubeBore', width: t.bore },
          drag: (dx) => [
            [[...p, 'bore'], Math.max(0.01, Math.min(2 * Math.min(rx, ry) - 0.01, round(t.bore + 2 * dx)))],
          ],
        })
      if (link?.spec.valve) {
        valve([...path, 'link'], key, tr('{0} 꼭지', n), link.valve, link.a, link.b, link.spec, r * 2)
        if (link.spec.label)
          labels.push(
            offsetGrip(
              link.spec.label,
              link.valve,
              fs * 0.84,
              [...path, 'link', 'label'],
              key,
              tr('{0} 꼭지 표기', n),
              0,
              fs * 1.63,
            ),
          )
      }
      if (arm.label)
        labels.push(offsetGrip(arm.label, top, fs, [...path, 'label'], key, tr('{0} 표기', n), 0, -fs * 0.87))
    }
  }
  for (const [i, f] of bridges.entries()) {
    const p = [...base, 'bridges', i],
      focus = 'bridges:' + f.bridge.id,
      name = tr('연결 꼭지 {0}', f.bridge.id)
    valve(p, focus, name, f.valve, f.a, f.b, f.bridge, f.bridge.width * 1.4)
    if (f.bridge.label)
      labels.push(
        offsetGrip(f.bridge.label, f.valve, fs * 0.86, [...p, 'label'], focus, tr('{0} 표기', name), 0, fs * 1.6),
      )
  }
  return [...shapes, ...measures.paths, ...ends, ...labels, ...measures.ends, ...levels, ...valves]
}
