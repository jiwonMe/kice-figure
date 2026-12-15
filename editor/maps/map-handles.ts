import { editablePoint } from '../../src/maps/pin-selection'
import { pinGauges } from '../../src/maps/pin-grips'
import { categoryKey } from '../../src/maps/categories/key'
import { lensSource } from '../../src/maps/lens/geometry'
import { districtLink } from '../../src/maps/district-view'
import { cornerOf, radiusHandle, sourceIndicator } from '../../src/maps/enlargement-frame'
import { detailItems, overviewItems } from './detail-items'
import { detailMap, visibleSource } from '../../src/maps/world-enlargement'
import { onGlobe } from '../../src/maps/world-projection'
import { coordinateGrid } from '../../src/maps/coordinate-grid'
import { placeItem } from '../../src/maps/place-label'
import { readoutBox, readoutText } from '../../src/maps/pin-readout'
import { graticuleLayout, degreeText, captionHandle } from '../../src/maps/graticule-layout'
import { pinLegendLayout } from '../../src/maps/pin-legend'
import { windKey } from '../../src/maps/wind/geometry'
import { windControls } from '../../src/maps/wind/controls'
import { pieKey } from '../../src/maps/pie-geometry'
import { pieControls } from '../../src/maps/pie-controls'
import { uniqueJunctions, junctionArms } from '../../src/maps/map-junction'
import { hubCaption, bareLeader, leaderJoint, visibleTips } from '../../src/maps/map-leader'
import { cardDock, dockGrip } from '../../src/diagrams/card-dock'
import { mapCardLayout } from '../../src/maps/coordinate-label'
import { koreaPaths } from '../../src/maps/korea-map'
import { insetTitle } from '../../src/maps/korea-geography'
import { zoneHandles } from './zones/page-handles'
import { routeHandles } from './routes/page-handles'
import { routeGrip } from '../../src/maps/map-routes'
import { mapProjection, worldPaths } from '../../src/maps/world-map'
import {
  labelBox,
  mapBarLayout,
  legendBox,
  mapItems,
  pinIndex,
  type MapItem,
  type MapBox,
} from '../../src/maps/map-labels'
import { rowsOf, type MapPoint } from '../../src/maps/map-edit'
import { dragMap, type MapPart } from '../../src/maps/map-drag'
import { scaleMap } from '../../src/maps/map-size'
import type { Path } from '../model'
import type { Handle } from '../canvas/gizmo'
import type { MapMark } from './map-preview'

type Control = Exclude<MapPart, 'pinRadius' | 'region' | 'pan' | 'background'> | 'frame'
export type MapGripShape = {
  kind: 'mapGrip'
  part: Control
  pinKey?: string
  detail?: number
  width: number
  height: number
  angle: number
  d?: string
  clip?: [number, number]
  extent?: { w: number; h: number }
  corner?: boolean
  rounding?: number
  dot?: boolean
  stem?: number
  value: string
  tip: string
  arms?: number[]
  fork?: boolean
  dx: number
  dy: number
}
const f = (x: number) => String(Math.round(x * 100) / 100)
const size = (b: { width: number; height: number }) => f(b.width) + ' × ' + f(b.height)
const location = (p: MapPoint) => 'X ' + f(p.x) + '   Y ' + f(p.y)
const center = (b: MapBox) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

export function mapHandles(m: MapMark, base: Path, ox: number, oy: number, z: number) {
  const handles: Handle[] = []
  const x = ox + m.x,
    y = oy + m.y
  const grip = (
    part: Control,
    id: string,
    at: MapPoint,
    label: string,
    tip: string,
    value: string,
    detail: Partial<MapGripShape> = {},
    cursor = 'move',
    tipTarget?: { tip?: number; shape?: string; detail?: number; normal?: MapPoint; scale?: number },
  ) => {
    const drag: Handle['drag'] = (dx, dy, shift, precise, alt) => {
      if (part === 'frame') {
        const wx = at.x ? 1 : -1,
          hy = at.y ? 1 : -1
        const amount = alt ? 2 : 1
        const w = amount * dx * wx,
          h = amount * dy * hy
        const factor = Math.max(0.01, 1 + (w * m.width + h * m.height) / (m.width ** 2 + m.height ** 2))
        const next = shift
          ? { ...m, width: Math.max(1, m.width + w), height: Math.max(1, m.height + h) }
          : scaleMap(m, factor)
        next.x += (m.width - next.width) * (alt ? 0.5 : at.x ? 0 : 1)
        next.y += (m.height - next.height) * (alt ? 0.5 : at.y ? 0 : 1)
        return [[base, next]]
      }
      const next = dragMap(
        m,
        { part, id, ...tipTarget },
        at,
        { x: at.x + dx, y: at.y + dy },
        [id],
        shift,
        alt || ((part === 'km' || part.startsWith('graticule')) && precise),
      )
      return next === m ? [] : [[base, next]]
    }
    handles.push({
      x: x + at.x,
      y: y + at.y,
      label,
      cursor,
      drag,
      ...((part === 'frame' || part === 'lensRadius' || part === 'pieValue' || part.startsWith('wind')) && { handlesAlt: true }),
      ...(part === 'km' && {
        handlesAlt: true,
        nudge: (dx: number, dy: number) => drag(dx || -dy, 0, false, true),
      }),
      visual: {
        kind: 'mapGrip',
        part,
        width: 0,
        height: 0,
        angle: 0,
        dx: 0,
        dy: 0,
        tip,
        value,
        ...detail,
        ...(part === 'point' && { pinKey: id, detail: tipTarget?.detail }),
      },
    })
  }
  if (m.type === 'worldMap')
    for (const { i, g, grip: at, label, text,ends } of graticuleLayout(m)) {
      const lat = g.axis === 'lat'
      if (!coordinateGrid(m))
        grip(
          'graticule',
          String(i),
          at,
          degreeText(g) + (lat ? ' 위선 위치' : ' 경선 위치'),
          '이동 1° · Shift 5° · Ctrl/⌘ 0.01°',
          degreeText(g),
          { angle: lat ? 0 : 90 },
          lat ? 'ns-resize' : 'ew-resize',
        )
      if (text)
        grip(
          'graticuleLabel',
          String(i),
          label,
          text + ' 위경선 기호',
          '기호 이동 · Shift 방향 고정 · 두 번 클릭해 이름 수정',
          degreeText(g),
          { width: label.w, height: label.h, angle:label.angle },
        )
      if (text && !coordinateGrid(m)){
        const knob=captionHandle(label,1/z,m)
        grip('graticuleAngle',String(i),knob,text+' 위경선 기호 회전',
          '회전 · Shift 15° · Ctrl/⌘ 0.1°',f(label.angle)+'°',{angle:label.angle,dx:knob.sign},'grab')
      }
      for (const end of ends) {
        grip(end.part,String(i),end,
          degreeText(g)+(end.i?' 기준선 끝점':' 기준선 시작점'),
          '구간 조절 · Shift 5° · Ctrl/⌘ 0.01°',f(end.degrees)+'°',{ angle:lat?0:90 },lat?'ew-resize':'ns-resize')
      }
    }
  const windLegend = windKey(m.windStyle)
  if (windLegend)
    grip(
      'windKey',
      '',
      center(windLegend.box),
      '풍향 범례',
      '끌어서 이동 · 지도 편집에서 문구 수정',
      location(windLegend.box),
      { width: windLegend.box.width, height: windLegend.box.height },
    )
  const key = pieKey(m.pieStyle)
  if (key)
    grip(
      'pieKey',
      '',
      center(key.box),
      '구성비 범례',
      '끌어서 이동 · 두 번 클릭해 항목 이름 수정',
      location(key.box),
      { width: key.box.width, height: key.box.height },
    )
  const scaleKey = pinLegendLayout(m)
  if (scaleKey)
    grip('pinLegend', '', center(scaleKey), '지점 범례', '범례 이동 · Shift 방향 고정', location(scaleKey), {
      width: scaleKey.width,
      height: scaleKey.height,
    })
  const category=categoryKey(m)
  if(category){
    const b=category.box
    grip('categoryLegend','',center(b),'분류 범례 이동','테두리를 끌어 이동 · 두 번 클릭해 글자 수정',location(b),{width:b.width,height:b.height})
    grip('categorySize','',{x:b.x+b.width,y:b.y+b.height},'분류 범례 크기','글자와 견본 크기 조정 · Shift 정수 단위',f(category.layout.fs)+' px',{},'nwse-resize')
  }
  const legend = legendBox(m)
  if (legend)
    grip('legend', '', center(legend), '지도 범례', '범례를 끌어서 이동', location(legend), {
      width: legend.width,
      height: legend.height,
    })
  function scaleHandles(view: MapMark, offset = { x: 0, y: 0 }, detail?: number) {
    const info = mapBarLayout(view)
    if (!info) return
    const { bar, width, rect } = info
    const tag = detail == null ? '' : '확대도 ' + (detail + 1) + ' · '
    const c = center(rect)
    grip(
      'scale',
      '',
      { x: c.x + offset.x, y: c.y + offset.y },
      tag + '축척 위치',
      '축척과 숫자를 함께 이동',
      location(bar),
      { width: rect.width, height: rect.height },
      'move',
      { detail },
    )
    grip(
      'km',
      '',
      { x: offset.x + bar.x + width, y: offset.y + bar.y },
      tag + '축척 거리',
      '축척 거리 지정 · Alt로 세밀하게 조절',
      bar.km + ' km',
      { width },
      'ew-resize',
      { detail },
    )
  }
  scaleHandles(m)
  if (m.type === 'koreaMap') {
    for (const [i,q] of (m.lenses ?? []).entries()) {
      const origin = lensSource(m,q)
      const name = '원형 확대도 ' + (i + 1) + ' · '
      const size = q.radius * 2
      const diameter = origin.radius * 2
      const id = String(i)
      if (origin.visible)
        grip('lensSource',id,origin,name+'원본 위치','작은 원을 끌어 확대할 지역 변경',location(origin),{width:diameter,height:diameter})
      grip('lensMove',id,q,name+'창 이동','테두리를 끌어 확대도 이동',location(q),{width:size,height:size})
      const a=q.radius / Math.SQRT2
      grip('lensRadius',id,{x:q.x+a,y:q.y+a},name+'크기','확대 범위 고정 · Alt 배율 고정',f(size)+' px',{},'nwse-resize')
      grip('lensZoom',id,{x:q.x+a,y:q.y-a},name+'배율','오른쪽 위로 끌어 확대 · Shift 0.5배씩',f(q.zoom)+'×',{},'nesw-resize')
    }
    const detail = m.districtView
    const link = detail && districtLink(m, detail)?.arrow
    if (link)
      grip(
        'districtBend',
        'district',
        link.grip,
        '확대 화살표',
        '드래그하여 화살표 굽히기 · Shift 직선',
        f((detail?.bend ?? 0.16) * 100) + '%',
        { angle: (Math.atan2(link.dy, link.dx) * 180) / Math.PI },
      )
    if (link)
      grip(
        'districtDock',
        'district',
        link.end,
        '확대 화살촉',
        '확대도 테두리를 따라 끌기 · Shift로 가운데 맞춤',
        location(link.end),
      )
    for (const box of [...(m.insets ?? []), ...(detail ? [{ ...detail, area: 'district' as const }] : [])]) {
      const name = box.area === 'district' ? '시군구 확대도' : insetTitle[box.area] + ' 삽도'
      grip('inset', box.area, center(box), name + ' 위치', '테두리를 끌어서 ' + name + ' 이동', location(box), {
        width: box.width,
        height: box.height,
      })
      grip(
        'corner',
        box.area,
        { x: box.x + box.width, y: box.y + box.height },
        name + ' 크기',
        '삽도 크기 · Shift로 비율 해제',
        size(box),
        {},
        'nwse-resize',
      )
    }
  }
  if (m.zones?.length) handles.unshift(...zoneHandles(m, base, z, x, y))
  if (m.routes?.length) {
    handles.unshift(...routeHandles(m, base, z, x, y))
    const project = m.type === 'worldMap' ? mapProjection(m) : undefined
    for (const [i, r] of m.routes.entries()) {
      const g = routeGrip(m, r, project)
      if (g && g.length * z >= 28)
        grip(
          'bend',
          String(i),
          g.mid,
          '경로 ' + (i + 1) + ' 휨',
          '경로 가운데를 끌어 휘기 · Shift 5씩 · Alt 직선',
          r.mode === 'curve' ? f(g.bend) : r.mode === 'straight' ? '직선' : '대권 경로',
          { angle: g.angle },
        )
    }
  }
  const rows = rowsOf(m)
    .filter((r) => r.label || r.card || bareLeader(r))
    .map((r) => r.id)
  const paths = !rows.length ? [] : m.type === 'koreaMap' ? koreaPaths(m) : worldPaths(m, rows)
  const items = overviewItems(m, mapItems(m, paths))
  function itemHandles(items: MapItem[], detail?: number) {
    const head = detail == null ? '' : '확대도 ' + (detail + 1) + ' · '
    const put = (...params: Parameters<typeof grip>) => {
      const [part, id, at, label, tip, value, shape, cursor, target] = params
      grip(part, id, at, head + label, tip, value, shape, cursor, { ...target, detail })
    }
    for (const { id, x, y, pin } of items)
      if (pin) {
        const name = pin.placeLabel?.text || pin.label || '지점 ' + (pinIndex(id) + 1)
        const pos =
          f(Math.abs(pin.lat)) +
          '°' +
          (pin.lat < 0 ? 'S' : 'N') +
          '  ' +
          f(Math.abs(pin.lon)) +
          '°' +
          (pin.lon < 0 ? 'W' : 'E')
        const area = pin.area
        // A centred exam letter owns the middle of a highlighted ellipse.
        // Place its movement grip on the opposite end from the long-axis grip.
        const angle = ((area?.angle ?? 0) * Math.PI) / 180
        const radius = area ? Math.max(16 / z, area.rx) : 0
        const dx = radius * Math.cos(angle),
          dy = radius * Math.sin(angle)
        put('point', id, { x: x - dx, y: y - dy }, name + ' 위치', '경위도 이동 · ' + pos, pos, {
          dx,
          dy,
          width: area?.rx ?? pin.radius ?? 5,
          height: area?.ry ?? 0,
          angle: area?.angle ?? 0,
        })
        if (editablePoint(pin)) {
          const handle = handles[handles.length - 1]
          handle.focus = id
          handle.jointDrag = {
            group: 'map-points:' + (detail ?? 'base'),
            index: pinIndex(id),
            move: indices => (dx, dy, shift) => {
              const next = dragMap(m, { part: 'point', id, detail }, { x, y }, { x: x + dx, y: y + dy }, indices.map(i => 'pin:' + i), shift)
              return next === m ? [] : [[base, next]]
            },
          }
          for (const a of pinGauges(m, pin, { x, y }, 1 / z)) {
            const angle = Math.atan2(a.direction.y, a.direction.x) * 180 / Math.PI
            const label = a.part === 'pinCore' ? '안쪽 점 비율' : '점 반경'
            grip(a.part, id, a.at, head + name + ' ' + label, a.title + ' · Alt 정밀 조절', a.value,
              { angle, stem:a.stem }, a.cursor, { detail, normal:a.direction, scale:z })
            const gauge = handles[handles.length - 1]
            gauge.showFor = [id]
            gauge.keepSelection = true
            gauge.handlesAlt = true
          }
        }
        if (!area) continue
        for (const axis of ['rx', 'ry', 'rotate'] as const) {
          const deg = (area.angle ?? 0) + (axis === 'rx' ? 0 : axis === 'ry' ? 90 : -90)
          const a = (deg * Math.PI) / 180
          const d = Math.max(14 / z, axis === 'rx' ? area.rx : area.ry) + (axis === 'rotate' ? 23 / z : 0)
          const at = { x: x + d * Math.cos(a), y: y + d * Math.sin(a) }
          const twist = axis === 'rotate'
          put(
            axis,
            id,
            at,
            name + (twist ? ' 영역 회전' : axis === 'rx' ? ' 가로 반경' : ' 세로 반경'),
            twist ? '범위 회전 · Shift로 15°씩' : '타원 축을 따라 크기 조절',
            twist ? f(area.angle ?? 0) + '°' : 'R ' + f(area[axis]),
            { angle: deg, width: d },
            twist ? 'grab' : 'crosshair',
          )
        }
      }
    const first = uniqueJunctions(),
      arms = junctionArms(items, paths)
    for (const entry of items) {
      if (!entry.pin && entry.row.leader) {
        const shape = paths.find((p) => p.id === entry.id)?.d
        if (shape)
          visibleTips(entry.row, entry, shape, entry.size).forEach((p, tip) => {
            put(
              'leaderTip',
              entry.id,
              p,
              (entry.row.label ?? entry.id) + ' 지시선 끝점 ' + (tip + 1),
              '구역 안에서 이동 · Shift 축 고정 · Alt 자동',
              location(p),
              {},
              'crosshair',
              { tip, shape },
            )
          })
      }
      if (bareLeader(entry.row)) {
        const caption = hubCaption(entry.row, entry.size)
        if (caption?.label)
          put(
            'hubLabel',
            entry.id,
            caption,
            caption.label + ' 공통 기호',
            '기호만 이동 · 더블클릭해 수정 · Shift 축 고정 · Alt 위치 초기화',
            location(caption),
            { width: caption.box.width, height: caption.box.height, dx: caption.dx, dy: caption.dy },
          )
        if (!first(entry)) continue
        const joint = leaderJoint(entry.row, entry, entry.size)!
        put(
          'leaderJoint',
          entry.id,
          joint.elbow,
          entry.row.leaderHub ? '공통 연결점' : '갈래 연결점',
          entry.row.leaderHub ? '함께 옮기기 · Shift 방향 고정 · Alt 한 갈래 분리' : '끌어서 이동 · Shift 축 고정',
          location(joint.elbow),
          { arms: arms(entry), fork: true, angle: (Math.atan2(joint.dir.y, joint.dir.x) * 180) / Math.PI },
        )
        continue
      }
      if (entry.pin?.windRose && m.windStyle) {
        const name = entry.pin.label || '지점 ' + (pinIndex(entry.id) + 1)
        const { g, grips } = windControls(m.windStyle, entry.pin.windRose, entry, z)
        for (const c of grips) {
          if ((c.part === 'windValue' || c.part === 'windZero') && g.r * z < 58) continue
          put(
            c.part,
            entry.id,
            c,
            name + ' ' + c.title,
            c.part === 'windValue' ? '드래그 · Shift 1%씩 · Alt 합계 유지' : c.hint,
            c.value,
            { width: c.size ?? 0, angle: c.angle, stem: c.stem },
            c.cursor,
            { tip: c.tip },
          )
        }
      }
      if (entry.pin?.pie && m.pieStyle) {
        const name = entry.pin.label || '지점 ' + (pinIndex(entry.id) + 1)
        for (const c of pieControls(m.pieStyle, entry.pin.pie, entry, z).grips)
          put(
            c.part,
            entry.id,
            c,
            name + ' ' + c.title,
            c.hint,
            c.value,
            { width: c.width ?? 0, height: c.height ?? 0, angle: c.angle },
            c.cursor,
            { tip: c.tip },
          )
      }
      const site = placeItem(entry)
      if (site) {
        const b = labelBox(site)
        put(
          'placeLabel',
          entry.id,
          center(b),
          site.row.label + ' 지명',
          '끌어서 이동 · Shift 방향 고정 · Alt 초기화 · 두 번 클릭해 수정',
          site.row.label ?? '',
          { width: b.width, height: b.height, dx: site.dx, dy: site.dy },
        )
        handles[handles.length - 1].handlesAlt = true
      }
      const valueBox = readoutBox(entry)
      if (valueBox && entry.pin)
        put(
          'readout',
          entry.id,
          center(valueBox),
          (entry.pin.label || '지점 ' + (pinIndex(entry.id) + 1)) + ' 수치 상자',
          '끌어서 이동 · Shift 방향 고정 · Alt 초기화 · 두 번 클릭해 수정',
          readoutText(entry.pin),
          { width: valueBox.width, height: valueBox.height },
        )
      if (!entry.row.label && !entry.row.card) continue
      const text = entry.row.label ?? ''
      const b = labelBox(entry)
      put(
        'label',
        entry.id,
        center(b),
        (text || '설명 카드') + ' 라벨',
        '끌어서 이동 · 더블클릭해 수정 · Alt 자동 지시선 끄기',
        '↔ ' + f(entry.dx) + '  ↕ ' + f(entry.dy),
        {
          width: b.width,
          height: b.height,
          dx: entry.dx,
          dy: entry.dy,
          fork: !!leaderJoint(entry.row, entry, entry.size),
        },
      )
      const leader = leaderJoint(entry.row, entry, entry.size)
      if (leader)
        put(
          'leaderJoint',
          entry.id,
          leader.elbow,
          text + ' 지시선 연결점',
          '꺾이는 위치 · Shift ¼씩 · Alt 자동',
          f(leader.run),
          {
            fork: entry.row.leaderStyle === 'fork',
            angle: (Math.atan2(leader.dir.y, leader.dir.x) * 180) / Math.PI,
          },
          leader.horizontal ? 'ew-resize' : 'ns-resize',
        )
      if (entry.row.card) {
        const tag = entry.row.card.badge || text.slice(0, 15)
        const box = mapCardLayout(entry.row.card, text, entry.size, entry.pin)
        const { badge } = box
        const q = center(b)
        put(
          'cardWidth',
          entry.id,
          { x: b.x + b.width, y: q.y },
          tag + ' 카드 너비',
          '상자 오른쪽을 끌어 줄 바꿈 · Alt 양쪽',
          f(b.width),
          {},
          'ew-resize',
        )
        const tip = { x: -entry.dx, y: -entry.dy }
        if (box.titleGrip) {
          const { x, y, gap } = box.titleGrip
          put(
            'cardTitleGap',
            entry.id,
            { x: q.x + x, y: q.y + y },
            tag + ' 제목 아래 간격',
            '위아래로 끌어 제목 간격 · Shift 정수 · Alt 초기화',
            f(gap),
            { height: gap },
            'ns-resize',
          )
          handles[handles.length - 1].handlesAlt = true
        }
        const dock = entry.row.leader !== false && cardDock(entry.row.card, box, tip)
        if (dock) {
          const { x, y, angle } = dockGrip(dock, tip, 13 / z)
          put(
            'cardDock',
            entry.id,
            { x: q.x + x, y: q.y + y },
            tag + ' 지시선 연결 위치',
            '변을 따라 옮기기 · Shift ¼씩 · Alt 자동',
            f(dock.at * 100) + '%',
            { angle },
            'grab',
          )
        }
        if (badge)
          put(
            'cardBadge',
            entry.id,
            { x: q.x + badge.x, y: q.y + badge.y },
            tag + ' 카드 번호',
            '번호 이동 · Shift 모서리 맞춤',
            tag,
            { width: badge.r },
          )
      }
    }
  }
  itemHandles(items)
  const boxes = [{ x, y, w: m.width, h: m.height }]
  if (m.type === 'worldMap' && !coordinateGrid(m))
    m.enlargements?.forEach((b, i) => {
      if (!onGlobe(m, b.lon, b.lat)) return
      const tag = '확대도 ' + (i + 1)
      const source = visibleSource(m, b)
      boxes.push({ x: x + b.x, y: y + b.y, w: b.width, h: b.height })
      const frame = (box: MapBox, small: boolean) => {
        grip(
          small ? 'detailSource' : 'detailWindow',
          String(i),
          center(box),
          tag + (small ? ' 범위 이동' : ' 위치'),
          small ? '전도에서 확대 범위 이동 · Shift 방향 고정' : '테두리로 확대도 이동 · Shift 방향 고정',
          location(box),
          {
            width: box.width,
            height: box.height,
            rounding: small ? 0 : cornerOf(b),
            dot: small && !!b.sourceDot && b.sourceFrame !== false,
          },
        )
        if (small && b.sourceDot && b.sourceFrame !== false) return
        grip(
          small ? 'detailZoom' : 'detailCorner',
          String(i),
          { x: box.x + box.width, y: box.y + box.height },
          tag + (small ? ' 배율' : ' 크기'),
          small ? '확대 범위 조절 · 중심 고정' : '확대도 크기 · Shift 비율 해제',
          small ? f(b.zoom) + '×' : size(box),
          {},
          'nwse-resize',
        )
      }
      if (source) frame(sourceIndicator(source, b), true)
      frame(b, false)
      grip(
        'detailRound',
        String(i),
        radiusHandle(b, 1 / z),
        tag + ' 모서리 반경',
        '모서리 반경 조절 · Shift 4단위 맞춤',
        f(cornerOf(b)),
        {},
        'nwse-resize',
      )
      if (b.scaleBar) scaleHandles(detailMap(m, b), b, i)
      itemHandles(detailItems(m, i), i)
    })
  // Keep a stable order across live previews, including the original SE grip.
  for (const [u, v, side] of [
    [0, 0, '왼쪽 위 '],
    [1, 0, '오른쪽 위 '],
    [0, 1, '왼쪽 아래 '],
    [1, 1, ''],
  ] as const)
    grip(
      'frame',
      '',
      { x: u * m.width, y: v * m.height },
      side + '도곽 크기',
      '지도 크기 · Shift 도곽만 · Alt 중심 기준',
      size(m),
      {},
      u === v ? 'nwse-resize' : 'nesw-resize',
    )
  return { handles, boxes }
}
