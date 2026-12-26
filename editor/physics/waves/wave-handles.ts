import { t as tr } from '../../../src/i18n/index'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import type { WavefrontMark, WaveIndex, WaveSource, WaveAnchor } from '../../../src/physics/waves/wave-types'
import { frontFraction, waveLayout } from '../../../src/physics/waves/wave-geometry'
import { moveWaveSource, nearestWaveSite, waveAttachment, waveRange } from '../../../src/physics/waves/wave-edit'
import { spacingScale, crossingAxis } from '../../../src/physics/waves/wave-layers'
import { directionOf, offsetPoint } from '../../../src/graphics/diagram-vector'
import { degrees } from '../../../src/earth/orbit-geometry'
import { delta } from '../../../src/graphics/geometry-clip'
import { offsetGrip } from '../../properties/label-handles'
import { measurementHandles, moved } from '../../properties/measurement-handles'
import { dragAngle } from '../../canvas/gizmo-alignment'
import { round, type Path } from '../../model'
import type { Handle, Drag } from '../../canvas/gizmo'

const length = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y)
const axis = (a: number) =>
  Math.abs(Math.sin((a * Math.PI) / 180)) < 0.4
    ? 'ew-resize'
    : Math.abs(Math.cos((a * Math.PI) / 180)) < 0.4
      ? 'ns-resize'
      : 'grab'

export function waveHandles(m: WavefrontMark, base: Path) {
  const layout = waveLayout(m)
  const { positions, sources, regions, guides, angles, fs } = layout
  const lines: Handle[] = [],
    markers: Handle[] = [],
    ends: Handle[] = [],
    areaHandles: Handle[] = []
  const slide = (a: WaveAnchor, u: number, v: number): WaveAnchor => {
    if (typeof a === 'string' || !('crossing' in a) || !a.crossing) return a
    const s = m.sources.find((s) => s.id === a.source)!
    const angle = crossingAxis(s, a.crossing)
    const before = { x: 0, y: 0 },
      after = { x: u, y: v }
    return {
      ...a,
      crossing: {
        ...a.crossing,
        along: round((a.crossing.along ?? 0) + spacingScale(before, after, angle)),
        across: round((a.crossing.across ?? 0) + spacingScale(before, after, angle + 90)),
      },
    }
  }
  const measurement = measurementHandles(base, fs, guides, angles, slide)
  const { width, height } = m
  const visible = (p: Point) => p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height
  for (const [i, { area, center }] of regions.entries()) {
    const focus = 'media:' + area.id,
      path = [...base, 'media', i]
    areaHandles.push({
      ...center,
      focus,
      label: tr('매질 {0}', area.id),
      cursor: 'move',
      visual: { kind: 'region', corners: area.polygon.map((q) => delta(q, center)) },
      drag: (u, v) => [[[...path, 'polygon'], area.polygon.map((p) => moved(p, u, v))]],
    })
    area.polygon.forEach((pt, j) =>
      ends.push({
        ...pt,
        focus,
        showFor: [focus],
        label: tr('매질 {0} 꼭짓점 {1}', area.id, (j + 1)),
        cursor: 'crosshair',
        visual: { kind: 'opticalPoint' },
        drag: (u, v) => [[[...path, 'polygon', j], moved(pt, u, v)]],
      }),
    )
    if (area.label)
      ends.push(offsetGrip(area.label, center, fs, [...path, 'label'], focus, tr('매질 {0} 표기', area.id)))
  }
  for (const [i, { source: s, layers }] of sources.entries()) {
    const focus = 'sources:' + s.id,
      path = [...base, 'sources', i]
    const edit = (next: (t: number) => WaveSource) =>
      [[path, moveWaveSource(m, i, next)]] satisfies ReturnType<Drag>
    const move: Drag = (u, v) => edit((t) => ({ ...s, ...moved(s, t * u, t * v) }))
    const origin = s.generator ? offsetPoint(s, s.angle ?? 0, -s.generator.distance) : { x: s.x, y: s.y }
    const onBoard = visible(origin) || s.kind === 'circular' || !!s.generator
    markers.push({
      ...origin,
      focus,
      label: tr('파원 {0}', s.id),
      cursor: 'move',
      drag: move,
      showFor: onBoard ? undefined : [],
      visual: {
        kind: 'waveSource',
        angle: s.kind === 'plane' ? -(s.angle ?? 0) : undefined,
        span: s.generator?.length,
        thickness: s.generator?.thickness,
      },
    })
    if (s.label) ends.push(offsetGrip(s.label, s, fs, [...path, 'label'], focus, tr('{0} 파원 표기', s.id), 0, fs * 0.8))
    if (s.generator) {
      const g = s.generator,
        a = s.angle ?? 0
      ends.push({
        ...offsetPoint(origin, a + 90, g.length / 2),
        focus,
        showFor: [focus],
        label: tr('{0} 파동 발생기 길이', s.id),
        cursor: axis(a + 90),
        visual: { kind: 'normalEnd', angle: -a - 90, length: g.length },
        drag: (u, v) => [
          [
            [...path, 'generator', 'length'],
            Math.max(1, round(g.length + 2 * spacingScale({ x: 0, y: 0 }, { x: u, y: v }, a + 90))),
          ],
        ],
      })
    }
    for (const [j, { source: layer, fronts, border }] of layers.entries()) {
      const r = s.refraction,
        dir = layer.angle ?? 0
      const ratio = layer.wavelength / s.wavelength
      const primary = fronts.findIndex(
        ({ f, mid }) =>
          mid &&
          visible(mid) &&
          frontFraction(s, f.index) >= 1 &&
          (layer.kind === 'plane' || Math.abs(mid.x - width / 2) > width * 0.1),
      )
      for (const [k, { f, d, mid: q }] of fronts.entries()) {
        const mid = q ?? f.center
        const fraction = frontFraction(s, k),
          translate = Math.abs(fraction) < 1e-7
        const label =
          tr('{0} {1}{2}번째 {3}', s.id, (j ? tr('매질 {0} · ', (j + 1)) : ''), (k + 1), (f.crest ? tr('마루') : tr('골')))
        const adjust = (v: number, lock?: boolean) => {
          if (translate) {
            const vec = offsetPoint({ x: 0, y: 0 }, s.angle ?? 0, v / ratio)
            return move(vec.x, vec.y)
          }
          const target = s.wavelength + v / (fraction * ratio)
          const step = lock ? Math.round(target) : target
          return edit((t) => ({
            ...s,
            wavelength: Math.max(0.1, round(s.wavelength + t * (step - s.wavelength))),
          }))
        }
        const grab = (u: number, v: number): Drag => {
          const start = moved(mid, u, v)
          return (dx, dy, shift) => {
            const end = moved(start, dx, dy)
            return adjust(
              f.kind === 'plane' ? spacingScale(start, end, dir) : length(f.center, end) - length(f.center, start),
              shift,
            )
          }
        }
        const a = f.kind === 'circular' ? directionOf(f.center, mid) : dir
        lines.push({
          ...mid,
          focus,
          label,
          showFor: q ? undefined : [],
          cursor: f.kind === 'circular' ? 'grab' : axis(a),
          visual: {
            kind: 'waveFront',
            d,
            ...mid,
            angle: -a,
            spacing: layer.wavelength,
            move: translate,
            crest: f.crest,
            principal: k === primary && !r,
          },
          grab,
          drag: grab(0, 0),
          nudge: (u, v) => adjust((u - v) * (translate ? 1 : fraction) * ratio),
        })
      }
      const key = 'edge:' + j + ':' + s.id
      if (r && border) {
        const [lo, hi] = waveRange(m, r.normal),
          a = r.boundaries[j].at
        const limit = (v: number) =>
          Math.max(
            (r.boundaries[j - 1]?.at ?? lo) + 0.01,
            Math.min((r.boundaries[j + 1]?.at ?? hi) - 0.01, round(a + v)),
          )
        const set = (d: number) =>
          edit((t) => {
            const edge = structuredClone(s)
            edge.refraction!.boundaries[j].at = limit(d * t)
            return edge
          })
        markers.push({
          ...border.mid,
          focus: key,
          label: tr('{0} 매질 경계 {1}', s.id, (j + 1)),
          cursor: axis(r.normal),
          visual: { kind: 'waveEdge', angle: -r.normal, length: border.length, value: a },
          drag: (u, v) => set(spacingScale({ x: 0, y: 0 }, { x: u, y: v }, r.normal)),
          nudge: (u, v) => set(u - v),
        })
      }
      if (s.kind !== 'plane') continue
      const prior = layers[j - 1]?.border
      const pivot = prior?.mid ?? (onBoard ? origin : (fronts.find((t) => !!t.mid)?.mid ?? origin))
      const handle = offsetPoint(pivot, dir, fs * 0.95)
      const turn = (deltaAngle: number, lock = false) => {
        const target = dir + degrees(dragAngle(dir + deltaAngle, lock) - dir + 180) - 180
        return edit((t) => {
          const angle = round(dir + (target - dir) * t)
          if (j) {
            const next = structuredClone(s)
            next.refraction!.boundaries[j - 1].angle = angle
            return next
          }
          const pt = offsetPoint(pivot, directionOf(pivot, s) + angle - dir, length(pivot, s))
          return { ...s, ...pt, angle }
        })
      }
      const grab =
        (u: number, v: number): Drag =>
        (dx, dy, lock) =>
          turn(directionOf(pivot, moved(handle, u + dx, v + dy)) - directionOf(pivot, moved(handle, u, v)), lock)
      const ref = j ? 'edge:' + (j - 1) + ':' + s.id : focus
      ends.push({
        ...handle,
        focus: ref,
        showFor: [ref],
        cursor: 'grab',
        label: tr('{0} 매질 {1} 진행 방향', s.id, (j + 1)),
        visual: { kind: 'rotate', angle: -dir, value: dir },
        grab,
        drag: grab(0, 0),
        nudge: (u, v) => turn(u - v),
      })
    }
  }
  for (const [i, { point, p }] of positions.entries()) {
    const focus = 'points:' + point.id,
      path = [...base, 'points', i],
      at = point.at
    const ref = 'source' in at ? at : undefined
    const trace = (q: WaveIndex) =>
      sources.find((s) => s.source.id === q.source)!.layers[q.layer ?? 0].fronts[q.front].d
    const paths = ref?.crossing
      ? [trace({ ...ref, layer: ref.crossing.edge }), trace({ ...ref, layer: ref.crossing.edge + 1 })]
      : ref
        ? ref.meet
          ? [trace(ref), trace(ref.meet)]
          : [trace(ref)]
        : []
    const mode = !ref ? 'free' : ref.meet ? 'joint' : 'on'
    const drag: Drag = (u, v, lock) => {
      const target = moved(p, u, v)
      if (!ref) return [[[...path, 'at'], lock ? nearestWaveSite(layout, target, fs * 0.53) : target]]
      if (lock) return [[[...path, 'at'], target]]
      if (ref.crossing) {
        const a = slide(ref, u, v) as typeof ref
        return [[[...path, 'at'], { ...a, crossing: { ...a.crossing, along: ref.crossing.along ?? 0 } }]]
      }
      if (ref.meet) {
        const match = nearestWaveSite(layout, target, fs * 0.63)
        return [[[...path, 'at'], 'source' in match && match.meet ? match : ref]]
      }
      return [[[...path, 'at'], waveAttachment(layout, target, ref)]]
    }
    markers.push({
      ...p,
      focus,
      label: tr('관측점 {0}', point.id),
      cursor: 'move',
      visual: { kind: 'wavePoint', dot: point.dot ?? fs * 0.16, mode, paths, ...p },
      drag,
    })
    if (point.label)
      ends.push(
        offsetGrip(point.label, p, fs, [...path, 'label'], focus, tr('{0} 관측점 표기', point.id), 0, -fs * 0.72),
      )
  }
  if (m.legend) {
    const {
      x,
      y,
      fontSize: size = fs * 0.87,
      gap = size * 0.46,
      length: sizeLine = size * 1.3,
      vertical,
    } = m.legend
    const w = sizeLine + gap + size * 2 + (vertical ? 0 : sizeLine + size * 2.5)
    markers.push({
      x: x + w / 2,
      y: y + (vertical ? size * 0.61 : 0),
      cursor: 'move',
      label: tr('마루와 골 범례'),
      focus: 'legend',
      visual: { kind: 'legend', width: w, height: size * (vertical ? 2.33 : 1.1) },
      drag: (u, v) => [[[...base, 'legend'], { ...m.legend, ...moved({ x, y }, u, v) }]],
    })
  }
  ends.push({
    x: width,
    y: height,
    cursor: 'nwse-resize',
    label: tr('파면 표시 범위'),
    focus: 'field',
    showFor: ['', 'field'],
    visual: { kind: 'waveField', width, height },
    drag: (u, v, lock) => {
      const w = Math.max(1, round(width + u))
      return [
        [[...base, 'width'], w],
        [[...base, 'height'], Math.max(1, round(lock ? (w / width) * height : height + v))],
      ]
    },
  })
  return [...areaHandles, ...lines, ...measurement.paths, ...markers, ...measurement.ends, ...ends]
}
