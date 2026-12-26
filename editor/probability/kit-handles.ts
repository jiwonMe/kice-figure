import { t as tr } from '../../src/i18n/index'
import type { Handle, Drag } from '../canvas/gizmo'
import { round, type Change, type Path } from '../model'
import { kitLayout } from '../../src/probability/layout'
import { chairGeometry } from '../../src/probability/chair-geometry'
import { kitNames } from '../../src/probability/presets'
import { itemId, flipItem, reshape, setCount, resizeTokens } from '../../src/probability/edit'
import type { Kit, P } from '../../src/probability/types'

type Part =
  | 'cell'
  | 'gap'
  | 'repeat'
  | 'rotation'
  | 'width'
  | 'flip'
  | 'label'
  | 'scale'
  | 'depth'
  | 'side'
  | 'corner'
  | 'move'
  | 'font'
  | 'pips'
  | 'tilt'
export type KitGripShape = {
  kind: 'kitGrip'
  part: Part
  tip: string
  value: string
  angle?: number
  width?: number
  height?: number
  round?: boolean
  outline?: P[]
  count?: number
  steps?: number
  arc?: number
}

const snap = (n: number, shift?: boolean, step = 5) => (shift ? Math.round(n / step) * step : round(n))
const degrees = (y: number, x: number) => (Math.atan2(y, x) * 180) / Math.PI
const turn = (a: number) => ((((a + 540) % 360) + 360) % 360) - 180
const px = (v: number) => round(v) + ' px'
const positive = (x: number) => Math.max(0.1, x)
const whole = ['']
export function kitHandles(m: Kit, base: Path): Handle[] {
  const l = kitLayout(m),
    { width, height, radius, ox, oy, cols, rows, aspect, gridW, gridH, top, left, pitch, step } = l
  const { kind, size, container = 'none', layout = 'grid' } = m
  const card = kind === 'card' || kind === 'tile',
    ring = layout === 'ring',
    box = container === 'box',
    vessel = box || container === 'bag'
  const name = tr(kitNames[kind]),
    roundToken = ['ball', 'coin', 'seat'].includes(kind)
  const squash = m.squash ?? 1
  const out: Handle[] = []
  const set = (key: string, v: number): Change => [[...base, key], round(v)]
  const place = (
    x: number,
    y: number,
    part: Part,
    label: string,
    cursor: string,
    drag: Drag,
    tip: string,
    value: string,
    style: Partial<KitGripShape> = {},
    options: Partial<Handle> = {},
  ) =>
    out.push({
      x,
      y,
      label,
      cursor,
      drag,
      visual: { kind: 'kitGrip', part, tip, value, ...style },
      showFor: whole,
      ...options,
    })
  // Put count grips first so a live change in the number of items keeps the
  // same drag identity. Their targets are outside the arrangement.
  if (layout === 'grid' && ((!vessel && m.items.length) || kind === 'tile')) {
    for (const horizontal of [true, false]) {
      const n = horizontal ? cols : rows
      const resize = (k: number): Change[] => {
        const count = Math.max(1, Math.min(Math.floor(100 / (horizontal ? rows : cols)), k))
        if (n === count) return [[base, m]]
        const next =
          horizontal && rows === 1
            ? setCount(m, count)
            : reshape(m, horizontal ? rows : count, horizontal ? count : cols)
        const delta = ((count - n) * (horizontal ? pitch : step)) / 2
        if (horizontal) next.offsetX = round(ox + delta)
        else next.offsetY = round(oy + delta)
        return [[base, next]]
      }
      const unit = horizontal ? pitch : step
      const type = horizontal ? tr('열') : tr('행')
      place(
        horizontal ? left + gridW + size * 0.43 : ox,
        horizontal ? oy : top + gridH + size * 0.42,
        'repeat',
        tr('{0} 추가·줄이기', type),
        horizontal ? 'ew-resize' : 'ns-resize',
        (x, y) => resize(n + Math.round((horizontal ? x : y) / Math.max(0.5, unit))),
        tr('클릭해 {0} 추가 · 끌어 개수 변경', type),
        n + type,
        { angle: horizontal ? 0 : 90, count: n },
        { click: () => resize(n + 1) },
      )
    }
  } else {
    const count = m.items.length
    const resize = (v: number): Change[] => [[base, setCount(m, v)]]
    place(
      vessel ? width * 0.53 : ox + (ring ? radius + size * 0.97 : gridW * 0.55),
      vessel ? height * 0.25 : oy,
      'repeat',
      tr('{0} 개수', name),
      'ew-resize',
      (dx) => resize(count + Math.round(dx / Math.max(3, size * 0.5))),
      tr('클릭해 추가 · 좌우로 개수 조절'),
      tr('{0}개', count),
      { count },
      { click: () => resize(count + 1) },
    )
  }
  const sizeGrip = (x: number, y: number) =>
    place(
      x,
      y,
      'width',
      tr('{0} 전체 크기', name),
      'ew-resize',
      (dx, _dy, shift) => [[base, resizeTokens(m, positive(snap(size - 2 * dx, shift)))]],
      tr('좌우로 전체 {0} 크기 · Shift 5씩', name),
      px(size),
      { width: size },
    )
  if (container !== 'none') {
    const table = container === 'table'
    place(
      table ? -width / 2 : width / 2,
      table ? 0 : height * 0.13,
      'side',
      table ? tr('원탁 지름') : box ? tr('상자 폭') : tr('주머니 폭'),
      'ew-resize',
      (dx, _, shift) => [set('width', positive(snap(width + 2 * dx * (table ? -1 : 1), shift)))],
      tr('좌우로 폭 · Shift 5씩'),
      px(width),
      { height },
    )
    if (!table)
      place(
        0,
        box ? height / 2 : -height / 2,
        'side',
        box ? tr('상자 높이') : tr('주머니 높이'),
        'ns-resize',
        (_, dy, shift) => [set('height', positive(snap(height + 2 * dy * (box ? 1 : -1), shift)))],
        tr('위아래로 높이 · Shift 5씩'),
        px(height),
        { angle: 90, height: width },
      )
    if (box)
      place(
        width / 2 + l.depthX,
        -height / 2 - l.depthY,
        'depth',
        tr('상자 깊이'),
        'nesw-resize',
        (dx, dy, shift) => [
          set('depthX', snap(l.depthX + dx, shift)),
          set('depthY', positive(snap(l.depthY - dy, shift))),
        ],
        tr('뒤쪽 꼭짓점으로 깊이와 기울기'),
        px(l.depthX) + ' × ' + px(l.depthY),
        { width: l.depthX, height: l.depthY },
      )
  }
  if (vessel && m.items.length)
    place(
      ox,
      oy - gridH / 2 - Math.min(0.31 * size, 0.12 * height),
      'move',
      tr('내용물 전체 이동'),
      'move',
      (dx, dy, shift) => [
        set('offsetX', ox + (shift && Math.abs(dy) > Math.abs(dx) ? 0 : dx)),
        set('offsetY', oy + (shift && Math.abs(dx) >= Math.abs(dy) ? 0 : dy)),
      ],
      tr('안쪽의 {0}만 이동 · Shift 축 고정', name),
      round(ox) + ', ' + round(oy),
    )
  if (ring) {
    const start = m.start ?? -90,
      rad = ((start - 180 / Math.max(2, m.items.length)) * Math.PI) / 180
    const s = Math.sin(rad),
      c = Math.cos(rad)
    place(
      ox + radius * c,
      oy + radius * s * squash,
      'rotation',
      tr('둘레 회전과 반지름'),
      'grab',
      (dx, dy, shift, precise) => {
        const a = radius * c + dx,
          b = radius * s + dy / squash
        const angle = turn(degrees(b, a) - (rad * 180) / Math.PI)
        return [
          set('start', snap(turn(start + angle), shift, 15)),
          set('radius', precise ? radius : positive(Math.hypot(a, b))),
        ]
      },
      tr('각도와 반지름 · Shift 15° · Ctrl 반지름 고정'),
      round(start) + '° · R ' + round(radius),
      { angle: (rad * 180) / Math.PI, width: radius, height: radius * squash, arc: rad },
    )
    place(
      ox,
      oy + radius * squash + size * 0.72,
      'tilt',
      tr('원형 배치 높이'),
      'ns-resize',
      (_, dy, shift) => [set('squash', Math.min(4, positive(snap(squash + dy / radius, shift, 0.1))))],
      tr('위아래로 타원 비율 · 클릭해 원으로'),
      round(squash * 100) + '%',
      { angle: 90 },
      { click: [set('squash', 1)] },
    )
    if (l.cells.length) {
      const c = l.cells[0]
      sizeGrip(c.x - c.width / 2, c.y - c.width * 0.15)
    }
  } else if (layout === 'grid' && m.items.length) {
    const first = l.cells[0]
    for (const hor of [true, false]) {
      const n = hor ? cols : rows
      if (n <= 1) continue
      const gap = hor ? l.gx : l.gy
      const key = hor ? 'gapX' : 'gapY',
        axis = hor ? tr('가로') : tr('세로')
      const row = Math.floor((rows - 1) / 2),
        col = Math.floor((cols - 1) / 2)
      const x =
        left +
        (hor ? size + l.gx / 2 : size / 2 + col * pitch) +
        (hor ? row - (rows - 1) / 2 : 1 - rows / 2) * (m.skew ?? 0)
      const y = top + (hor ? (size * aspect) / 2 + row * step : size * aspect + l.gy / 2)
      place(
        x,
        y,
        'gap',
        tr('{0} 간격', axis),
        hor ? 'ew-resize' : 'ns-resize',
        (dx, dy, shift, _, alt) => {
          const newGap = snap(gap + (hor ? dx : dy), shift)
          const v = Math.max(-size * (hor ? 1 : aspect) * 0.8, newGap)
          return alt
            ? [set('gapX', Math.max(-size * 0.8, v)), set('gapY', Math.max(-size * aspect * 0.8, v))]
            : [set(key, v)]
        },
        tr('끌어 {0} 간격 · Alt 양쪽 간격 · Shift 5씩', axis),
        px(gap),
        { angle: hor ? 0 : 90, width: gap, height: hor ? size * aspect : size, steps: n - 1 },
        { handlesAlt: true },
      )
    }
    sizeGrip(first.x - size / 2, first.y - size * aspect * 0.24)
    if (card) {
      place(
        first.x,
        first.y - (size * aspect) / 2,
        'side',
        tr('{0} 세로 비율', name),
        'ns-resize',
        (_, dy, shift) => [set('aspect', Math.min(6, positive(snap(aspect - (2 * dy) / size, shift, 0.1))))],
        tr('위아래로 세로 길이 · 클릭해 정사각형'),
        px(size * aspect),
        { angle: 90, height: size },
        { click: [set('aspect', 1)] },
      )
      const radius = m.corner ?? size * (kind === 'tile' ? 0.012 : 0.05)
      place(
        first.x + size / 2 - radius,
        first.y - (size * aspect) / 2 + radius,
        'corner',
        tr('모서리 둥글기'),
        'nesw-resize',
        (dx, dy, shift) => [
          set(
            'corner',
            Math.min((size * Math.min(1, aspect)) / 2, Math.max(0, snap(radius + (dy - dx) * 0.5, shift))),
          ),
        ],
        tr('안쪽으로 끌어 모서리 둥글게'),
        'R ' + round(radius),
        { width: radius },
      )
    }
  } else if (l.cells[0]) sizeGrip(l.cells[0].x - l.cells[0].width * 0.5, l.cells[0].y)
  if (m.label)
    place(
      l.label.x,
      l.label.y,
      'label',
      tr('용기 이름 위치'),
      'move',
      (dx, dy) => [set('labelX', l.label.x + dx), set('labelY', l.label.y + dy)],
      tr('끌어 이동 · 더블클릭해 편집'),
      m.label,
      { width: Math.max(1, m.label.length) * l.labelSize, height: l.labelSize },
      { showFor: undefined },
    )
  for (const q of l.indexes) {
    const w = Math.max(...q.label.text.split('\n').map((t) => t.length)) * l.indexSize
    const row = q.axis === 'rowLabels'
    place(
      q.x - (row ? w / 2 : 0),
      q.y,
      'label',
      tr('{0}{1} 이름 위치', q.i + 1, (row ? tr('행') : tr('열'))),
      'move',
      (dx, dy) => [
        [[...base, q.axis, q.i, 'dx'], round((q.label.dx ?? 0) + dx)],
        [[...base, q.axis, q.i, 'dy'], round((q.label.dy ?? 0) + dy)],
      ],
      tr('끌어 이동 · 더블클릭해 편집'),
      q.label.text.replaceAll('\n', ' '),
      { width: w, height: l.indexSize },
      { showFor: undefined },
    )
  }
  if (l.indexes.length) {
    const q = l.indexes[0],
      row = q.axis === 'rowLabels'
    place(
      q.from.x,
      q.from.y,
      'side',
      tr('행·열 화살표 길이'),
      row ? 'ew-resize' : 'ns-resize',
      (dx, dy, shift) => [set('arrowLength', Math.max(0, snap(l.arrowLength + (row ? -dx : dy), shift)))],
      tr('끝을 당겨 모든 화살표 조정'),
      px(l.arrowLength),
      { angle: row ? 0 : 90 },
    )
  }
  const chairs = kind === 'chair' ? l.cells.map((c) => chairGeometry(m, l, c)) : []
  // Cell outlines follow the actual painted object. Their transparent targets
  // stay inside the face so empty grid slots behave like filled cards.
  for (const c of l.cells) {
    const { x, y, i, angle, width: w, height: h, item } = c,
      focus = itemId(i)
    const point = (key: string, v: number): Change => [[...base, 'items', i, key], round(v)]
    const move: Drag = (dx, dy, shift) => {
      if (shift) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0
        else dx = 0
      }
      return [point('dx', (item.dx ?? 0) + dx), point('dy', (item.dy ?? 0) + dy)]
    }
    const title = name + ' ' + (i + 1)
    const chair = chairs[i]
    if (chair) {
      const xs = chair.outline.map((p) => p.x),
        ys = chair.outline.map((p) => p.y)
      const left = Math.min(...xs),
        right = Math.max(...xs),
        top = Math.min(...ys),
        bottom = Math.max(...ys)
      const x = (left + right) / 2,
        y = (top + bottom) / 2
      place(
        x,
        y,
        'cell',
        title,
        'move',
        move,
        tr('{0} · Shift 여러 개 · Alt 전체 이동', (chair.rear ? tr('등받이 뒷면 · 우클릭해 회전') : tr('더블클릭해 번호 편집'))),
        round(x) + ', ' + round(y),
        {
          width: right - left,
          height: bottom - top,
          outline: chair.outline.map((p) => ({ x: p.x - x, y: p.y - y })),
        },
        { focus, showFor: undefined, nudge: move },
      )
      continue
    }
    place(
      x,
      y,
      'cell',
      title,
      'move',
      move,
      tr('이동 · Shift 여러 개 · Alt 전체 이동{0}', (kind !== 'die' ? tr(' · 더블클릭해 입력') : '')),
      round(x) + ', ' + round(y),
      { width: w, height: h, angle, round: roundToken },
      { focus, showFor: undefined, nudge: move },
    )
  }
  // Only expose local overrides for the active cell.
  for (const c of l.cells) {
    const { x, y, i, angle, width: w, height: h, item } = c,
      focus = itemId(i)
    const forItem = { showFor: [focus], focus, keepSelection: true }
    const title = name + ' ' + (i + 1)
    const point = (key: string, v: number): Change => [[...base, 'items', i, key], round(v)]
    const rad = (angle * Math.PI) / 180,
      co = Math.cos(rad),
      si = Math.sin(rad)
    const target = (u: number, v: number) => [x + co * u - si * v, y + si * u + co * v] as const
    const chair = chairs[i]
    if (chair) {
      const { center, outline, label, scale, rear } = chair
      const arc = c.theta + rad,
        a = Math.cos(arc),
        b = Math.sin(arc)
      const rx = w * scale * 0.93,
        ry = rx * chair.inclination
      const rotate = { x: center.x + rx * a, y: center.y + ry * b }
      place(
        rotate.x,
        rotate.y,
        'rotation',
        tr('{0} 회전', title),
        'grab',
        (dx, dy, shift) => [
          point('angle', snap(turn(degrees(b + dy / ry, a + dx / rx) - (c.theta * 180) / Math.PI), shift, 15)),
        ],
        tr('좌판을 중심으로 회전 · Shift 15° · 클릭해 원위치'),
        angle + '°',
        { angle: (arc * 180) / Math.PI, width: rx, height: ry, arc },
        { ...forItem, click: [point('angle', 0)] },
      )
      const score = (p: P) => p.x + p.y - (Math.hypot(p.x - rotate.x, p.y - rotate.y) < w * 0.4 ? 4 * w : 0)
      const corner = outline.reduce((a, b) => (score(a) > score(b) ? a : b))
      const vx = corner.x - center.x,
        vy = corner.y - center.y
      place(
        corner.x,
        corner.y,
        'scale',
        tr('{0} 크기', title),
        'nwse-resize',
        (dx, dy, shift) => [
          point('size', positive(snap(w * (1 + (vx * dx + vy * dy) / Math.max(0.001, vx * vx + vy * vy)), shift))),
        ],
        tr('이 의자만 확대·축소 · 클릭해 기본 크기'),
        px(w),
        { angle: degrees(vy, vx) },
        { ...forItem, click: [point('size', size)] },
      )
      if (!rear && item.text) {
        const font = item.fontSize ?? l.fs
        // Keep the type handle on the end of the backrest furthest from the orbit handle.
        const angle = (label.angle * Math.PI) / 180
        const u = Math.cos(angle),
          v = Math.sin(angle)
        const offset = ((label.x - rotate.x) * u + (label.y - rotate.y) * v >= 0 ? 1 : -1) * 0.34 * w * scale
        place(
          label.x + u * offset,
          label.y + v * offset,
          'font',
          tr('{0} 글자 크기', title),
          'ns-resize',
          (_, dy, shift) => [point('fontSize', positive(snap(font - dy, shift)))],
          tr('위로 끌어 글자 키우기 · 클릭해 기본 크기'),
          px(font),
          {},
          { ...forItem, click: [point('fontSize', l.fs)] },
        )
      }
      continue
    }
    if (kind === 'die') {
      const faces = m.faces ?? [1, 4, 5]
      for (const [face, [u, v]] of [
        [0, -0.25],
        [-0.25, 0.125],
        [0.25, 0.125],
      ].entries()) {
        const change = (count: number): Change[] => {
          const next = faces.slice()
          next[face] = Math.max(1, Math.min(6, count))
          return [[[...base, 'faces'], next]]
        }
        const count = faces[face]
        place(
          x + w * u,
          y + h * v,
          'pips',
          tr('{0} 눈', [tr('윗면'), tr('왼쪽 면'), tr('오른쪽 면')][face]),
          'ns-resize',
          (_, dy) => change(count - Math.round(dy / (h * 0.11))),
          tr('클릭해 다음 눈 · 위아래로 1~6'),
          tr('{0}개', count),
          { width: w * 0.39, height: h * 0.35 },
          { ...forItem, click: () => change((count % 6) + 1) },
        )
      }
    } else if (card || (kind !== 'coin' && item.text)) {
      place(
        ...target(0, -h * 0.5),
        'rotation',
        tr('{0} 회전', title),
        'grab',
        (dx, dy, shift) => [
          point('angle', snap(turn(degrees((-co * h) / 2 + dy, (si * h) / 2 + dx) + 90), shift, 15)),
        ],
        tr('끌어 회전 · Shift 15° · 클릭해 원위치'),
        angle + '°',
        { angle: angle - 90 },
        { ...forItem, click: [point('angle', 0)] },
      )
    }
    const u = roundToken ? w * 0.354 : w / 2,
      v = roundToken ? w * 0.354 : h / 2
    place(
      ...target(u, v),
      'scale',
      tr('{0} 크기', title),
      'nwse-resize',
      (dx, dy, shift) => {
        const x1 = co * dx + si * dy + u,
          y1 = -si * dx + co * dy + v
        return [point('size', positive(snap((w * (u * x1 + v * y1)) / (u * u + v * v), shift)))]
      },
      tr('이 항목만 확대·축소 · 클릭해 기본 크기'),
      px(w),
      { angle: angle + 45 },
      { ...forItem, click: [point('size', size)] },
    )
    if (kind !== 'die' && kind !== 'coin' && item.text) {
      const font = item.fontSize ?? l.fs
      place(
        ...target(-u, v),
        'font',
        tr('{0} 글자 크기', title),
        'ns-resize',
        (_, dy, shift) => [point('fontSize', positive(snap(font - dy, shift)))],
        tr('위로 끌어 글자 키우기 · 클릭해 기본 크기'),
        px(font),
        {},
        { ...forItem, click: [point('fontSize', l.fs)] },
      )
    }
    if (card || kind === 'coin') {
      const flip: Change[] = [[[...base, 'items', i], flipItem(kind, item)]]
      place(
        ...target(u, -v),
        'flip',
        tr('{0} 뒤집기', title),
        'pointer',
        () => flip,
        tr('클릭해 앞뒷면 전환'),
        item.back ? tr('뒷면') : tr('앞면'),
        {},
        { ...forItem, click: flip },
      )
    }
  }
  return out
}
