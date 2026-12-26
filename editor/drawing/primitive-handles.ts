import { t } from '../../src/i18n/index'
import { paintGrips } from './gradient-handles'
import { resizeBounds, constrainLine } from '../../src/drawing/shape-transform'
import type { Handle, Box, Drag } from '../canvas/gizmo'
import { round, type Change, type Path, type RecordNode } from '../model'
import { dragAngle } from '../canvas/gizmo-alignment'

const degrees = 180 / Math.PI
const literal = (enc: RecordNode | undefined, k: string) =>
  typeof enc?.[k]?.value === 'number' && !enc[k].scale && !enc[k].field && !enc[k].signal
const fixed = (v: number) => Number.isFinite(v) && v > 0
function sizes(box: Box, z: number, isPage: boolean, assign: (next: Box) => Change[]) {
  const handles: Handle[] = []
  for (const [sx, sy, label] of [
    [-1, 0, t('왼쪽')],
    [1, 0, t('오른쪽')],
    [0, -1, t('위쪽')],
    [0, 1, t('아래쪽')],
    [-1, -1, t('왼쪽 위')],
    [1, -1, t('오른쪽 위')],
    [-1, 1, t('왼쪽 아래')],
    [1, 1, t('오른쪽 아래')],
  ] as const) {
    if (isPage && (sx < 0 || sy < 0)) continue
    if ((!sx && box.w * z < 28) || (!sy && box.h * z < 28)) continue
    if ((sx < 0 && box.w * z < 16) || (sy < 0 && box.h * z < 16)) continue
    const drag =
      (center: boolean): Drag =>
      (dx, dy, shift) => {
        const b = resizeBounds(box, sx, sy, dx, dy, shift, center)
        return assign(b)
      }
    handles.push({
      x: box.x + (box.w * (1 + sx)) / 2,
      y: box.y + (box.h * (1 + sy)) / 2,
      label: t('{0}{1} 크기', (isPage ? t('아트보드 ') : ''), label),
      visual: { kind: 'resizeSide', sx, sy, w: box.w, h: box.h, page: isPage },
      cursor: !sx ? 'ns-resize' : !sy ? 'ew-resize' : sx === sy ? 'nwse-resize' : 'nesw-resize',
      drag: drag(false),
      centerDrag: isPage ? undefined : drag(true),
    })
  }
  return handles
}
export function primitiveHandles(m: RecordNode, p: Path, box: Box, ox: number, oy: number, z: number) {
  if (!m.type) {
    const page = m.page ?? m
    if (!fixed(page.width) || !fixed(page.height)) return
    const path = m.page ? ['page'] : []
    return sizes(box, z, true, (b) => [
      [[...path, 'width'], round(b.w)],
      [[...path, 'height'], round(b.h)],
    ])
  }
  if (m.from || m.anchor || !m.encode) return
  const phase = m.encode.update ? 'update' : 'enter',
    enc = m.encode[phase]
  const channel = (k: string) => [...p, 'encode', phase, k, 'value']
  const numeric = (...ks: string[]) => ks.every((k) => literal(enc, k))
  function appearance(handles: Handle[], b: Box, axis?: { dx: number; dy: number }) {
    const fill = enc.fill?.value
    if (
      (fill?.gradient === 'radial' || fill?.gradient === 'linear') &&
      enc.fillOpacity?.value !== 0 &&
      Math.max(b.w, b.h) * z >= 55
    )
      handles.push(...paintGrips(fill, b, channel('fill'), z))
    if (fill?.gradient === 'radial' && enc.fillOpacity?.value !== 0 && Math.min(b.w, b.h) * z >= 55) {
      const px = fill.x1 ?? 0.5,
        py = fill.y1 ?? 0.5
      const clamp = (u: number) => round(Math.min(1, Math.max(0, u)))
      handles.push({
        x: b.x + px * b.w,
        y: b.y + py * b.h,
        label: t('광원 위치'),
        cursor: 'move',
        visual: { kind: 'lightSource', px, py, width: b.w, height: b.h },
        drag: (dx, dy) => [
          [[...channel('fill'), 'x1'], clamp(px + dx / b.w)],
          [[...channel('fill'), 'y1'], clamp(py + dy / b.h)],
        ],
      })
    }
    const dash = enc.strokeDash?.value
    if (dash?.length && (!enc.strokeDashOffset || literal(enc, 'strokeDashOffset'))) {
      const angle = axis ? Math.atan2(axis.dy, axis.dx) : 0
      const span = axis ? Math.hypot(axis.dx, axis.dy) : b.w
      if (span * z > 72) {
        const phase = enc.strokeDashOffset?.value ?? 0
        handles.push({
          x: b.x + b.w / 2,
          y: b.y + (axis ? b.h / 2 : 0),
          label: t('점선 시작 위치'),
          cursor: 'grab',
          visual: { kind: 'dashPhase', angle: angle * degrees, phase },
          drag: (dx, dy, shift) => {
            const q = phase - (dx * Math.cos(angle) + dy * Math.sin(angle))
            return [[channel('strokeDashOffset'), shift ? Math.round(q) : round(q)]]
          },
        })
      }
    }
    return handles
  }
  if (m.type === 'rect' && numeric('x', 'y', 'width', 'height') && !enc.x2 && !enc.y2) {
    const b = { x: ox + enc.x.value, y: oy + enc.y.value, w: enc.width.value, h: enc.height.value }
    if (!fixed(b.w) || !fixed(b.h)) return
    const radius = literal(enc, 'cornerRadius') ? enc.cornerRadius.value : 0
    const handles = sizes(b, z, false, ({ x, y, w, h }) => {
      const edits: Change[] = [
        [channel('x'), round(x - ox)],
        [channel('y'), round(y - oy)],
        [channel('width'), round(w)],
        [channel('height'), round(h)],
      ]
      if (literal(enc, 'cornerRadius'))
        edits.push([channel('cornerRadius'), round(Math.min(w / 2, h / 2, radius))])
      return edits
    })
    const limit = Math.min(b.w, b.h) / 2
    if (
      limit * z > 21 &&
      (!enc.cornerRadius || literal(enc, 'cornerRadius')) &&
      !Object.keys(enc).some((k) => /^cornerRadius(Top|Bottom)/.test(k))
    ) {
      const offset = Math.min(limit, 15 / z + radius)
      handles.push({
        x: b.x + offset,
        y: b.y + offset,
        label: t('모서리 반경'),
        cursor: 'nwse-resize',
        visual: { kind: 'fillet', radius, offset },
        drag: (dx, dy, shift) => {
          const next = radius + (dx + dy) / 2
          return [
            [
              channel('cornerRadius'),
              round(Math.max(0, Math.min(limit, shift ? Math.round(next / 5) * 5 : next))),
            ],
          ]
        },
        nudge: (dx, dy) => [[channel('cornerRadius'), round(Math.max(0, Math.min(limit, radius + dx + dy)))]],
      })
    }
    return appearance(handles, b)
  }
  if (m.type === 'symbol' && numeric('size') && fixed(box.w) && fixed(box.h)) {
    const rx = box.w / 2,
      ry = box.h / 2,
      value = enc.size.value
    return appearance(
      [
        {
          x: box.x + box.w,
          y: box.y + ry,
          label: t('기호 반지름'),
          cursor: 'ew-resize',
          visual: { kind: 'symbolRadius', rx, ry, value, circle: !enc.shape || enc.shape.value === 'circle' },
          drag: (dx, _, shift) => {
            const next = rx + dx
            return [[channel('size'), round(value * (Math.max(0.5, shift ? Math.round(next) : next) / rx) ** 2)]]
          },
        },
      ],
      box,
    )
  }
  if (m.type === 'rule' && numeric('x', 'y', 'x2', 'y2')) {
    const handles: Handle[] = []
    for (const end of ['', '2']) {
      const other = end ? '' : '2'
      const x = enc['x' + end].value,
        y = enc['y' + end].value
      const u = enc['x' + other].value,
        v = enc['y' + other].value
      const angle = Math.atan2(y - v, x - u) * degrees
      handles.push({
        x: ox + x,
        y: oy + y,
        label: end ? t('선 끝점') : t('선 시작점'),
        cursor: 'move',
        visual: { kind: 'lineEnd', angle, dx: u - x, dy: v - y, length: Math.hypot(x - u, y - v) },
        drag: (dx, dy, shift) => {
          const q = shift ? constrainLine(x + dx - u, y + dy - v) : { x: x + dx - u, y: y + dy - v }
          return [
            [channel('x' + end), round(u + q.x)],
            [channel('y' + end), round(v + q.y)],
          ]
        },
      })
    }
    return appearance(handles, box, { dx: enc.x2.value - enc.x.value, dy: enc.y2.value - enc.y.value })
  }
  if (m.type === 'text' && numeric('x', 'y', 'fontSize')) {
    const size = enc.fontSize.value
    const handles: Handle[] = [
      {
        x: box.x + box.w,
        y: box.y + box.h,
        label: t('글자 크기'),
        cursor: 'nwse-resize',
        visual: { kind: 'fontScale', size },
        drag: (dx, dy, shift) => {
          const k = (dx * box.w + dy * box.h) / Math.max(1, box.w ** 2 + box.h ** 2)
          const next = Math.max(1, size * (1 + k))
          return [[channel('fontSize'), shift ? Math.round(next) : round(next)]]
        },
        nudge: (dx, dy) => [[channel('fontSize'), Math.max(1, round(size + dx - dy))]],
      },
    ]
    if (!enc.angle || literal(enc, 'angle')) {
      const angle = enc.angle?.value ?? 0
      const x = box.x + box.w / 2,
        y = box.y
      const rx = x - ox - enc.x.value,
        ry = y - oy - enc.y.value
      function rotate(a: number, b: number): Drag {
        const from = Math.atan2(ry + b, rx + a)
        return (dx, dy, shift) => {
          const turn = (Math.atan2(ry + b + dy, rx + a + dx) - from) * degrees
          const value = angle + (((turn + 540) % 360) - 180)
          return [[channel('angle'), round(dragAngle(value, shift))]]
        }
      }
      handles.push({
        x,
        y,
        label: t('글자 회전'),
        cursor: 'crosshair',
        visual: { kind: 'rotate', angle: -90, value: angle },
        grab: rotate,
        drag: rotate(0, -21 / z),
        nudge: (dx, dy) => [[channel('angle'), round(angle + dx - dy)]],
      })
    }
    return handles
  }
}
