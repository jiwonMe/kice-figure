import { t } from '../../../src/i18n/index'
import { between } from '../../../src/graphics/diagram-vector'
import type { SeismicSectionMark as Section } from '../../../src/earth/seismic/types'
import { add, dot, section, length } from '../../../src/earth/seismic/geometry'
import { moveSource, round } from '../../../src/earth/seismic/edit'
import { num, km, xy, local, plus, angled, scaled, type Tools } from './gizmo-tools'

export function sectionHandles(m: Section, z: number, { grip, handles, above, surfaces, write }: Tools) {
  const fs = m.fontSize ?? 21,
    g = section(m)
  const { source, station, foot, arc, sign, angleMid, angleRadius, house } = g
  const size = m.sourceSize ?? fs * 0.79
  const right = sign === 1
  const value = km(m.distance) + '   ' + num(m.angle) + '°'
  const body = plus(station, 0, -house * 0.41)
  grip(
    surfaces,
    body,
    'house',
    'quakeHouse',
    t('지표면 관측소'),
    t('수평 이동 · Alt 진원 고정'),
    xy(station),
    (dx, _, shift, __, alt) => {
      const stationX = shift ? Math.round((m.stationX + dx) / 5) * 5 : round(m.stationX + dx)
      return alt ? write([], moveSource({ ...m, stationX }, source)) : write(['stationX'], stationX)
    },
    { width: house, height: house * 0.85 },
    { handlesAlt: true, cursor: 'ew-resize' },
  )
  grip(
    handles,
    plus(station, house / 2, -house * 0.41),
    'size',
    'quakeHouse',
    t('관측소 크기'),
    t('관측소 그림의 크기 변경'),
    num(house) + ' px',
    (dx, _, shift) => write(['houseSize'], Math.max(3, scaled(house + dx * 2, shift))),
    {},
    { showFor: ['quakeHouse'], keepSelection: true, cursor: 'ew-resize' },
  )
  if (m.measure) {
    const bend = m.measure.bend ?? fs
    const knob = add(arc.label, arc.n, (right ? -1 : 1) * (bend < 0 ? -1 : 1) * (fs * 0.68 + 11 / z))
    grip(
      handles,
      knob,
      'measure',
      'quakeMeasure',
      t('진원 거리 호'),
      t('호의 높이 변경 · 중심선을 지나 반대쪽으로'),
      num(bend) + ' px',
      (dx, dy) => write(['measure', 'bend'], round(bend - sign * dot({ x: dx, y: dy }, arc.n))),
      { to: local(arc.label, knob), angle: angled(arc.center, knob) },
    )
  }
  // The two feet of the right triangle remain meaningful handles even though neither is a free point.
  grip(
    handles,
    foot,
    'projection',
    'quakeProjection',
    t('지표면의 진앙'),
    t('지표면을 따라 이동 · 진원 깊이 유지'),
    km(Math.abs(source.x - station.x) / m.kmScale),
    (dx) => write([], moveSource(m, plus(source, dx, 0))),
    { to: local(source, foot) },
    { cursor: 'ew-resize' },
  )
  grip(
    above,
    source,
    'source',
    'quakeSource',
    t('진원 위치'),
    t('Shift 거리 유지 · Alt 각도 유지'),
    value,
    (dx, dy, shift, _, alt) => write([], moveSource(m, plus(source, dx, dy), shift, alt)),
    { radius: size, to: local(station, source), guide: [local(foot, source)] },
    { handlesAlt: true },
  )
  const depthSide = plus(source, -sign * (size + 18 / z), 0)
  grip(
    handles,
    depthSide,
    'depth',
    'quakeSource',
    t('진원 깊이'),
    t('수직 이동 · 지표면의 진앙 유지'),
    km(g.depth),
    (_, dy, shift) =>
      write(
        [],
        moveSource(m, {
          x: source.x,
          y: shift ? Math.round((source.y + dy) / m.kmScale) * m.kmScale : source.y + dy,
        }),
      ),
    { to: local(source, depthSide) },
    { showFor: ['quakeSource', 'quakeProjection'], cursor: 'ns-resize', keepSelection: true },
  )
  const handle = between(station, source, 0.65)
  grip(
    handles,
    handle,
    'distance',
    'quakeSource',
    t('진원 거리'),
    t('각도를 유지하고 거리 변경 · Shift 1 km'),
    km(m.distance),
    (dx, dy, shift) => {
      const next = moveSource(m, plus(source, dx / 0.65, dy / 0.65), false, true)
      return write(['distance'], scaled(next.distance, shift))
    },
    { angle: angled(station, source), to: local(station, handle) },
    { cursor: right ? 'nwse-resize' : 'nesw-resize', keepSelection: true },
  )
  const angleKnob = g.angleEnd
  grip(
    handles,
    angleKnob,
    'angle',
    'quakeDip',
    t('지진파 각도'),
    t('진원 거리를 유지하며 회전 · Shift 5°'),
    num(m.angle) + '°',
    (dx, dy, shift) => {
      const p = plus(angleKnob, dx, dy),
        u = Math.max(0, (p.x - station.x) * sign)
      const a = (Math.atan2(Math.max(0, p.y), u) * 180) / Math.PI
      return write(['angle'], shift ? Math.round(a / 5) * 5 : round(a))
    },
    { to: local(station, angleKnob), angle: angled(station, angleKnob), radius: angleRadius },
    { cursor: 'crosshair' },
  )
  grip(
    handles,
    angleMid,
    'dip',
    'quakeDip',
    t('각도 호 크기'),
    t('관측소에서 멀리 끌어 호 크기 조절'),
    num(angleRadius) + ' px',
    (dx, dy) =>
      write(
        ['angleRadius'],
        Math.max(0.05, round(Math.min(m.distance * m.kmScale * 0.93, length(plus(angleMid, dx, dy), station)))),
      ),
    { to: local(station, angleMid), angle: angled(station, angleMid) },
    { showFor: ['quakeDip'], keepSelection: true, cursor: 'ew-resize' },
  )
  if (m.depthLabel) {
    const p = plus(g.depthSide, m.depthLabel.dx ?? 0, (m.depthLabel.dy ?? fs * 0.92) + fs * 2.6)
    grip(
      surfaces,
      p,
      'depth',
      'quakeDepth',
      t('깊이 화살표 위치'),
      t('지표면 끝에서 떨어진 거리'),
      num(m.depthOffset ?? fs * 0.8) + ' px',
      (dx) => write(['depthOffset'], scaled((m.depthOffset ?? fs * 0.8) + dx * sign)),
      { angle: 90 },
      { cursor: 'ew-resize' },
    )
  }
  grip(
    handles,
    { x: m.width / 2, y: m.height },
    'size',
    undefined,
    t('지하 영역 높이'),
    t('지하 영역의 아래쪽 경계'),
    num(m.height) + ' px',
    (_, dy, shift) => write(['height'], Math.max(1, scaled(m.height + dy, shift))),
    { angle: 90 },
    { cursor: 'ns-resize', keepSelection: true },
  )
  grip(
    handles,
    { x: m.width, y: m.height / 2 },
    'size',
    undefined,
    t('지표면 너비'),
    t('지표면과 지하 영역의 폭'),
    num(m.width) + ' px',
    (dx, _, shift) => write(['width'], Math.max(1, scaled(m.width + dx, shift))),
    {},
    { cursor: 'ew-resize', keepSelection: true },
  )
}
