import { t as tr } from '../../src/i18n/index'
import type { ParticleSceneMark } from '../../src/chemistry/particle-types'
import { particleLayout } from '../../src/chemistry/particle-geometry'
import { rotateCluster } from '../../src/chemistry/clusters'
import { moveCluster } from '../../src/chemistry/particle-edit'
import { directionOf, offsetPoint } from '../../src/graphics/diagram-vector'
import { signedTurn } from '../../src/charts/radial-geometry'
import { rad } from '../../src/earth/orbit-geometry'
import { round, type Path } from '../model'
import { offsetGrip } from '../properties/label-handles'
import { rippleHandles } from '../drawing/ripple-handles'
import { measurementHandles } from '../properties/measurement-handles'
import { dragAngle } from '../canvas/gizmo-alignment'
import type { Handle, Drag } from '../canvas/gizmo'

export function particleHandles(m: ParticleSceneMark, base: Path, z = 1) {
  const { fs, frames, particles, guides } = particleLayout(m)
  const boundaries: Handle[] = [],
    sites: Handle[] = [],
    grips: Handle[] = [],
    labels: Handle[] = []
  for (const [i, g] of frames.entries()) {
    const { q, at, oval, d } = g,
      focus = 'frames:' + i,
      p = [...base, 'frames', i],
      name = q.id,
      showFor = [focus]
    boundaries.push({
      x: q.x,
      y: q.y,
      focus,
      label: tr('{0} 구역', name),
      cursor: 'move',
      visual: { kind: 'sampleFrame', d, x: q.x, y: q.y, w: q.width, h: q.height },
      drag: (x, y) => [
        [[...p, 'x'], round(q.x + x)],
        [[...p, 'y'], round(q.y + y)],
      ],
    })
    if (q.label) labels.push(offsetGrip(q.label, q, fs, [...p, 'label'], focus, tr('{0} 구역 표기', name)))
    if (q.caption)
      labels.push({
        ...offsetGrip(q.caption, at(0, 1), fs, [...p, 'caption'], focus, tr('{0} 제목', name), 0, fs * 0.94),
        showFor: undefined,
      })
    for (const axis of ['width', 'height', 'skew'] as const) {
      if (oval && axis === 'skew') continue
      const w = axis === 'width',
        h = axis === 'height',
        skew = axis === 'skew'
      const value = q[axis] ?? 0
      grips.push({
        ...at(w ? 1 : 0, h ? 1 : skew ? -1 : 0),
        focus,
        showFor,
        label: name + (w ? tr(' 너비') : h ? tr(' 높이') : tr(' 윗변 기울기')),
        cursor: h ? 'ns-resize' : 'ew-resize',
        visual: { kind: 'sampleEdge', angle: h ? 90 : 0, value, skew },
        drag: (dx, dy, lock) => {
          const t = round(value + 2 * (h ? dy : dx)),
            v = skew ? t : Math.max(0.1, t)
          const out: ReturnType<Drag> = [[[...p, axis], v]]
          if (lock && !skew)
            out.push([
              [...p, w ? 'height' : 'width'],
              Math.max(0.1, round((v * (w ? q.height : q.width)) / value)),
            ])
          return out
        },
      })
    }
  }
  const measure = measurementHandles(base, fs, guides, [], undefined, (a, dx, dy) =>
    typeof a === 'string' ? a : { ...a, x: round(a.x + dx), y: round(a.y + dy) },
  )
  for (const { i, guide, wave, angle } of guides)
    if (wave && guide.wave) {
      const t = measure.paths[i]
      t.visual = { kind: 'opticalPath', style: 'guide', x: t.x, y: t.y, d: wave.path }
      grips.push(
        ...rippleHandles(
          wave,
          guide.wave,
          [...base, 'guides', i, 'wave'],
          angle,
          'guides:' + i,
          tr('보조선 {0}', (i + 1)),
        ),
      )
    }
  for (const { i, guide, dots, angle } of guides) {
    if (!dots || !guide.dots) continue
    const p = [...base, 'guides', i, 'dots'],
      focus = 'guides:' + i,
      side = angle + 90,
      r = dots.radius + 18 / z
    const title = tr('보조선 {0}', (i + 1))
    if (guide.dots.tag)
      labels.push({
        ...offsetGrip(guide.dots.tag, dots.tag, fs, [...p, 'tag'], focus, tr('{0} 결합 표기', title), fs * 2, -fs * 2),
        showFor: undefined,
      })
    grips.push({
      ...offsetPoint(dots.tag, side, r),
      focus,
      showFor: [focus],
      cursor: 'grab',
      label: tr('{0} 점 크기', title),
      visual: { kind: 'bondSize', r, angle: side, dot: dots.radius },
      drag: (dx, dy) => [
        [
          [...p, 'radius'],
          Math.max(0.1, round(dots.radius + dx * Math.cos(side * rad) - dy * Math.sin(side * rad))),
        ],
      ],
    })
  }
  const styles = new Map(m.species.map((s, i) => [s.id, i]))
  for (const t of particles) {
    const { q, i, x, y, r, d, angle, trail, satellite } = t,
      focus = 'particles:' + i,
      p = [...base, 'particles', i]
    const showFor = [focus],
      name = q.id,
      stylePath = [...base, 'species', styles.get(q.species)!]
    const group = q.cluster
      ? particles.filter((v) => v !== t && v.q.cluster === q.cluster && v.q.frame === q.frame)
      : []
    const peers = group.map((v) => v.d).join('')
    const move =
      (single: boolean): Drag =>
      (dx, dy) => [[[...base, 'particles'], moveCluster(m, i, dx, dy, single)]]
    sites.push({
      x,
      y,
      focus,
      label: tr('{0} 입자', name),
      cursor: 'move',
      visual: { kind: 'sampleBody', d, x, y, r, peers },
      drag: move(false),
    })
    const occupied = group.map((t2) => directionOf(t, t2))
    if (trail || satellite) occupied.push(angle)
    const free = (ideal: number) => {
      const choices = Array.from({ length: 12 }, (_, i) => ideal + i * 30)
      const score = (a: number) =>
        Math.min(108, ...occupied.map((v) => Math.abs(signedTurn(a, v)))) - 0.2 * Math.abs(signedTurn(a, ideal))
      return choices.sort((a, b) => score(b) - score(a))[0]
    }
    const rotation = free((occupied[0] ?? 90) + 180)
    if (peers) occupied.push(rotation)
    const a = free(40),
      shared = q.radius === undefined,
      k = shared ? stylePath : p
    const size = (n: number): ReturnType<Drag> => [[[...k, 'radius'], Math.max(0.1, round(r + n))]]
    grips.push({
      ...offsetPoint(t, a, r),
      focus,
      showFor,
      label: tr('{0} 반지름', name),
      cursor: 'grab',
      visual: { kind: 'sampleRadius', r, angle: -a, shared },
      drag: (u, v) => size(u * Math.cos(a * rad) - v * Math.sin(a * rad)),
      nudge: (u, v) => size(u - v),
    })
    if (peers) {
      occupied.push(a)
      const axis = free(145)
      occupied.push(axis)
      const reach = Math.max(r, ...group.map((other) => Math.hypot(other.x - x, other.y - y) + other.r)) + 23 / z
      const handle = offsetPoint(t, rotation, reach)
      const turn = (delta: number): ReturnType<Drag> => [[[...base, 'particles'], rotateCluster(m, i, delta)]]
      grips.push({
        ...handle,
        focus,
        showFor,
        label: tr('{0} 묶음 회전', name),
        cursor: 'grab',
        visual: { kind: 'sampleRotate', angle: rotation, r: reach },
        drag: (u, v, shift) =>
          turn(dragAngle(signedTurn(rotation, directionOf(t, { x: handle.x + u, y: handle.y + v })), shift)),
        nudge: (u, v) => turn(u - v),
      })
      grips.push({
        ...offsetPoint(t, axis, r),
        focus,
        showFor,
        cursor: 'move',
        label: tr('{0} 개별 이동', name),
        visual: { kind: 'sampleSolo', angle: -axis },
        drag: move(true),
      })
    }
    for (const tip of [trail, satellite])
      if (tip) {
        const orbit = tip === satellite,
          len = Math.hypot(tip.x - x, tip.y - y)
        grips.push({
          ...tip,
          focus,
          showFor,
          cursor: 'grab',
          label: name + (orbit ? tr(' 전자 위치') : tr('이동선')),
          visual: { kind: 'sampleOrbit', r: len, angle, satellite: orbit },
          drag: (u, v, lock) => {
            const pt = { x: tip.x + u, y: tip.y + v },
              l = Math.hypot(pt.x - x, pt.y - y)
            const place: ReturnType<Drag> = [[[...p, 'angle'], round(dragAngle(directionOf(t, pt), lock))]]
            if (orbit) place.push([[...stylePath, 'orbit', 'radius'], Math.max(0.1, round(l))])
            else place.push([[...p, 'trail', 'length'], Math.max(0.1, round(l - r - (q.trail?.gap ?? r * 0.46)))])
            return place
          },
        })
      }
    if (q.label) labels.push(offsetGrip(q.label, t, fs, [...p, 'label'], focus, tr('{0} 표기', name), 0, r + fs * 0.78))
  }
  return [...boundaries, ...measure.paths, ...sites, ...labels, ...measure.ends, ...grips]
}
