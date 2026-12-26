import { t } from '../../../src/i18n/index'
import type { DiagramPoint as Point } from '../../../src/graphics/diagram-types'
import { between } from '../../../src/graphics/diagram-vector'
import { cardLayout } from '../../../src/diagrams/card-layout'
import type { SeismicMapMark as MapMark } from '../../../src/earth/seismic/types'
import { add, dimension, dot, rim, quantity, candidates, study } from '../../../src/earth/seismic/geometry'
import { siteKey, rimKey, cardKey } from '../../../src/earth/seismic/parts'
import {
  moveStudy,
  moveFoot,
  rotateDistance,
  moveStation,
  moveCandidate,
  round,
} from '../../../src/earth/seismic/edit'
import type { Drag } from '../../canvas/gizmo'
import { num, km, xy, local, plus, angled, scaled, type Tools } from './gizmo-tools'

export function mapHandles(m: MapMark, z: number, { grip, handles, above, surfaces, write }: Tools) {
  const fs = m.fontSize ?? 21,
    g = study(m),
    dotSize = m.dotRadius ?? fs * 0.18
  for (const [i, s] of m.stations.entries()) {
    const key = siteKey(i),
      ring = rimKey(i),
      card = cardKey(i),
      arc = 'quakeMeasure:' + i
    const showFor = [key, ring, arc],
      path = ['stations', i],
      edge = rim(s, m.kmScale)
    const up = (f: string, v: unknown) => write([...path, f], v)
    const linked = !!g?.point && g.stations.includes(s)
    const station: Drag = (dx, dy, shift, _, alt) => {
      const next = moveStation(m, s, plus(s, dx, dy, shift), alt)
      return [
        ...up('x', next.x),
        ...up('y', next.y),
        ...(next.distance !== s.distance ? up('distance', next.distance) : []),
      ]
    }
    grip(
      above,
      s,
      'station',
      key,
      t('{0} 관측소', s.id),
      linked ? t('끌어 이동 · Alt 진앙 고정 · Shift 축 고정') : t('끌어 이동 · 우클릭으로 거리 원 추가'),
      xy(s),
      station,
      { radius: dotSize },
      { handlesAlt: true },
    )
    if (s.distance) {
      const r = s.distance * m.kmScale
      const rotate =
        (p: Point): Drag =>
        (dx, dy, shift, _, alt) => {
          const next = rotateDistance(s, plus(p, dx, dy), m.kmScale, shift, alt)
          return [...up('distance', next.distance), ...up('bearing', next.bearing ?? 45)]
        }
      const value = km(s.distance) + '   ' + num(s.bearing ?? 45) + '°'
      const tip = t('반지름과 방향 · Shift 1 km · Alt 거리 고정')
      const face = { angle: angled(s, edge), to: local(s, edge), radius: r }
      // Grab anywhere on the perimeter without pulling the circle to the default knob.
      grip(surfaces, edge, 'ring', ring, t('{0} 원 둘레', s.id), tip, value, rotate(edge), face, {
        grab: (dx, dy) => rotate(plus(edge, dx, dy)),
        handlesAlt: true,
        cursor: 'crosshair',
      })
      grip(handles, edge, 'radius', ring, t('{0} 진원 거리', s.id), tip, value, rotate(edge), face, {
        handlesAlt: true,
        cursor: 'crosshair',
      })
      const weight = { x: s.x - r, y: s.y }
      const sw = m.strokeWidth ?? 1.3
      grip(
        handles,
        plus(weight, -19 / z, 0),
        'weight',
        undefined,
        t('거리 원 선 굵기'),
        t('좌우로 전체 원의 선 굵기 조절'),
        num(sw) + ' px',
        (dx, _, shift) => write(['strokeWidth'], Math.max(0.1, scaled(sw + dx / 14, shift))),
        { to: { x: 19 / z, y: 0 } },
        { showFor, cursor: 'ew-resize', keepSelection: true },
      )
      if (s.measure) {
        const bend = s.measure.bend ?? -fs * 0.75,
          q = dimension(s, edge, bend)
        // The type sits on the arc midpoint. Keep the curve control clear of it.
        const knob = add(q.label, q.n, (bend < 0 ? -1 : 1) * (fs * 0.7 + 12 / z))
        grip(
          handles,
          knob,
          'measure',
          arc,
          t('{0} 거리 호', s.id),
          t('곡선의 높이 · 중심선을 지나 반대쪽으로'),
          num(bend) + ' px',
          (dx, dy) => write([...path, 'measure', 'bend'], round(bend + dot({ x: dx, y: dy }, q.n))),
          { angle: angled(q.center, q.label), to: local(q.label, knob) },
          { showFor },
        )
      }
    }
    if (s.card) {
      const box = s.card
      const text = quantity(box.text, s.distance, undefined, linked ? g?.depth : undefined)
      const { width, height } = cardLayout(box, text, box.fontSize ?? fs),
        center = plus(s, box.dx, box.dy)
      grip(
        surfaces,
        center,
        'card',
        card,
        t('{0} 관측 정보', s.id),
        t('끌어 이동 · 더블클릭해 내용 수정'),
        xy(center),
        (dx, dy, shift) => {
          const p = plus({ x: box.dx, y: box.dy }, dx, dy, shift)
          return [...write([...path, 'card', 'dx'], p.x), ...write([...path, 'card', 'dy'], p.y)]
        },
        { width, height, to: local(s, center) },
      )
      grip(
        handles,
        plus(center, width / 2, 0),
        'size',
        card,
        t('{0} 정보 상자 폭', s.id),
        t('양쪽으로 너비 조절'),
        num(width) + ' px',
        (dx, _, shift) => write([...path, 'card', 'width'], Math.max(fs, scaled(width + 2 * dx, shift))),
        {},
        { showFor: [key, card], cursor: 'ew-resize', keepSelection: true },
      )
    }
  }
  const a = m.north
  if (a) {
    const bottom = { x: a.x, y: a.y },
      top = plus(a, 0, -a.height)
    grip(
      surfaces,
      between(top, bottom),
      'north',
      'quakeNorth',
      t('방위표 이동'),
      t('끌어서 방위표 위치 변경'),
      xy(a),
      (dx, dy, shift) => write(['north'], { ...a, ...plus(a, dx, dy, shift) }),
      { width: a.height * 0.6, height: a.height },
    )
    grip(
      handles,
      top,
      'size',
      'quakeNorth',
      t('방위표 높이'),
      t('끝을 끌어 방위표 길이 변경'),
      num(a.height) + ' px',
      (_, dy, shift) => write(['north', 'height'], Math.max(3, scaled(a.height - dy, shift))),
      { angle: 90 },
      { cursor: 'ns-resize', showFor: ['quakeNorth'], keepSelection: true },
    )
  }
  const bar = m.scaleBar
  if (bar) {
    const width = bar.km * m.kmScale
    grip(
      surfaces,
      between(bar, plus(bar, width, 0)),
      'scale',
      'quakeBar',
      t('축척 이동'),
      t('끌어서 위치 변경'),
      km(bar.km),
      (dx, dy, shift) => write(['scaleBar'], { ...bar, ...plus(bar, dx, dy, shift) }),
      { width, height: 20 / z },
    )
    grip(
      handles,
      plus(bar, width, 0),
      'distance',
      'quakeBar',
      t('축척 길이'),
      t('축척 변경 · Alt 거리 원을 두고 눈금값만 변경'),
      num(m.kmScale) + ' px/km',
      (dx, _, shift, __, alt) =>
        alt
          ? write(['scaleBar', 'km'], scaled(bar.km + dx / m.kmScale, shift))
          : write(['kmScale'], scaled(m.kmScale + dx / bar.km, shift)),
      { to: { x: -width, y: 0 } },
      { cursor: 'ew-resize', handlesAlt: true },
    )
  }
  const pair = candidates(m)
  if (pair && m.candidates) {
    const c = m.candidates
    pair.ends.forEach((p, i) => {
      grip(
        above,
        p,
        'candidate',
        'quakePair:' + i,
        t('{0}번 진앙 후보', i + 1),
        t('대칭으로 이동 · Shift 15° · Alt 거리 고정'),
        km(c.distance) + '   ' + num(c.bearing ?? 90) + '°',
        (dx, dy, shift, _, alt) => write(['candidates'], moveCandidate(m, i, plus(p, dx, dy), shift, alt)),
        { radius: c.radius ?? fs * 0.27, to: local(pair.ends[1 - i], p) },
        { handlesAlt: true },
      )
    })
  }
  if (g?.point) {
    const point = g.point,
      two = g.stations.length === 2
    if (two && m.construction?.foot) {
      const p = g.pair.foot
      grip(
        above,
        p,
        'foot',
        'quakeFoot',
        t('수선의 발'),
        t('밑변을 따라 이동 · 두 거리와 교점 함께 조절'),
        km(g.pair.t / m.kmScale),
        (dx, dy) => write([], moveFoot(m, plus(p, dx, dy))),
        {
          angle: angled(g.pair.a, g.pair.b),
          to: local(point, p),
          guide: [local(g.pair.a, p), local(g.pair.b, p)],
        },
      )
    }
    grip(
      above,
      point,
      'epicentre',
      'quakePoint',
      two ? t('두 원의 교점') : t('진앙 위치'),
      two ? t('양쪽 거리 변경 · 밑변을 넘어 반대 교점으로') : t('세 거리 함께 변경 · 진원 깊이 유지'),
      xy(point),
      (dx, dy, shift) => write([], moveStudy(m, plus(point, dx, dy, shift))),
      { radius: dotSize, guide: g.stations.map((s) => local(s, point)) },
    )
    if (!two && g.depth != null) {
      const depth = g.depth
      const h = depth * m.kmScale + 26 / z
      grip(
        handles,
        plus(point, 0, h),
        'depth',
        'quakePoint',
        t('진원 깊이'),
        t('진앙을 유지하며 세 거리 원 조절 · Shift 1 km'),
        km(depth),
        (_, dy, shift) =>
          write(
            [],
            moveStudy(
              m,
              point,
              Math.max(0, shift ? Math.round(depth + dy / m.kmScale) : round(depth + dy / m.kmScale)),
            ),
          ),
        { to: { x: 0, y: -h } },
        { cursor: 'ns-resize', showFor: ['quakePoint'], keepSelection: true },
      )
    }
  }
}
