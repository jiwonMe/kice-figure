import { t as tr } from '../../src/i18n/index'
import type { SedimentSurfaceMark as Surface } from '../../src/earth/sediment-surface-types'
import {
  dishSites,
  inSample,
  surfaceLayout,
  sideView,
  type SurfaceLayout,
} from '../../src/earth/sediment-surface-geometry'
import { moveSite } from '../../src/earth/sediment-surface-edit'
import { point, limit, fix, xy } from '../../src/earth/sediment-block-geometry'
import { ellipse } from '../../src/graphics/projected'
import { dragAngle } from '../canvas/gizmo-alignment'
import type { Handle, Drag } from '../canvas/gizmo'
import type { SurfaceShape } from '../canvas/gizmo-shapes'
import type { Path } from '../model'
import { offsetGrip } from '../properties/label-handles'

export function sedimentSurfaceHandles(m: Surface, base: Path) {
  const g = surfaceLayout(m),
    side = sideView(m, g)
  const { cx, w, h, center: c, angle, spacing, xs, ys } = g
  const controls: Handle[] = []
  const grip = (
    part: SurfaceShape['part'],
    x: number,
    y: number,
    value: number,
    label: string,
    hint: string,
    drag: Drag,
    angle = 0,
    d?: string,
    unit?: string,
    cursor = 'ew-resize',
    focus = 'surface',
  ) => {
    const handle: Handle = {
      x,
      y,
      label,
      cursor,
      drag,
      focus,
      visual: { kind: 'surfaceGrip', part, x, y, value, hint, d, unit, angle },
    }
    controls.push(handle)
    return handle
  }
  const set = (path: Path, value: number): ReturnType<Drag> => [[[...base, ...path], fix(value)]]
  const turn = (a: number, r: number, dx: number, dy: number, shift?: boolean) => {
    const t = (a * Math.PI) / 180
    return dragAngle((Math.atan2(r * Math.sin(t) + dy, r * Math.cos(t) + dx) * 180) / Math.PI, shift)
  }
  const reach = g.dish ? g.radius * 0.84 : Math.min(w, h) * 0.41
  const turnX = c.x + reach * xs,
    turnY = c.y + reach * ys
  const rotation = () =>
    grip(
      'angle',
      turnX,
      turnY,
      angle,
      g.dish ? tr('시료 회전') : tr('지표 방향'),
      tr('드래그로 회전 · Shift 15°씩'),
      (dx, dy, shift) => set(['angle'], turn(angle, reach, dx, dy, shift)),
      angle,
      'M' + xy(c) + 'L' + xy(point(turnX, turnY)),
      '°',
      'grab',
    )
  if (g.dish) {
    const sites = m.sites ?? dishSites(g)
    const move =
      (indices: number[]): Drag =>
      (dx, dy, shift) => {
        const next = sites.slice()
        for (const i of indices) next[i] = moveSite(m, i, dx, dy, shift)[i]
        return [[[...base, 'sites'], next]]
      }
    for (const [i, p] of sites.entries()) {
      if (!inSample(p)) continue
      const at = g.project(p)
      const h = grip(
        'site',
        at.x,
        at.y,
        i + 1,
        tr('{0}번 건열 조각', i + 1),
        tr('중심을 끌어 주변 균열 조절 · Shift로 여러 조각 선택'),
        move([i]),
        0,
        undefined,
        undefined,
        'move',
        'site:' + i,
      )
      h.jointDrag = { group: 'crack-sites', index: i, move }
    }
    grip(
      'rim',
      cx - g.radius,
      c.y,
      g.rim,
      tr('시료 가장자리'),
      tr('용기와 시료 사이의 여백'),
      (dx) => set(['rim'], limit(g.rim + dx, 0, w * 0.36)),
      0,
      ellipse(c, g.radius, g.ry),
      undefined,
      'ew-resize',
      'rim',
    )
    if (g.depth < g.h * 0.18) rotation()
    function level(v: SurfaceLayout, ox: number, oy: number, both = false) {
      const target = point(ox + v.cx, oy + v.surface + v.ry)
      if (v.depth > 0) {
        grip(
          'depth',
          target.x,
          target.y,
          v.level * 100,
          tr('퇴적물 높이'),
          tr('위아래로 끌어 시료 두께 조절'),
          (_, dy, shift) => {
            const k = shift ? 10 : 1000
            return set(['fillLevel'], limit(Math.round((v.level - dy / (v.depth * 0.93)) * k) / k, 0, 1))
          },
          90,
          ellipse(point(target.x, oy + v.surface), v.radius, v.ry),
          '%',
          'ns-resize',
          'rim',
        )
      }
      grip(
        'opening',
        ox + v.cx,
        oy + v.top,
        v.opening * 100,
        tr('용기 입구 기울기'),
        tr('위에서 본 원과 옆에서 본 타원 사이 조절'),
        (_, dy, shift) => {
          const k = shift ? 10 : 1000
          return set(
            both ? ['profile', 'opening'] : ['opening'],
            limit(Math.round(((v.top + dy) / v.h) * k) / k, 0.05, 1),
          )
        },
        90,
        ellipse(point(ox + v.cx, oy + v.cy), v.cx, v.cy),
        '%',
        'ns-resize',
        'rim',
      )
    }
    if (side) {
      level(side.g, side.x, side.y, true)
      grip(
        'gap',
        side.x + w,
        side.y + side.g.cy,
        side.x - w,
        tr('두 관찰면 사이 간격'),
        tr('옆면을 좌우로 이동'),
        (dx) => set(['profile', 'gap'], Math.max(0, side.x - w + dx)),
        0,
        'M' + w + ',' + h / 2 + 'H' + side.x,
        undefined,
        'ew-resize',
        'rim',
      )
    } else level(g, 0, 0)
  } else {
    rotation()
    const radius = Math.min(w, h) * 0.43
    const a = (g.azimuth * Math.PI) / 180
    const lamp = point(cx - radius * Math.cos(a), c.y - radius * Math.sin(a))
    grip(
      'light',
      lamp.x,
      lamp.y,
      g.azimuth,
      tr('빛이 오는 방향'),
      tr('태양을 돌려 굴곡의 명암을 살리기 · Shift 15°씩'),
      (dx, dy, shift) => set(['azimuth'], turn(g.azimuth, radius, -dx, -dy, shift)),
      g.azimuth,
      'M' + xy(c) + 'L' + xy(lamp),
      '°',
      'grab',
      'light',
    )
    const radiusForPitch = spacing + Math.min(w, h) * 0.12
    const pitch = point(cx - ys * radiusForPitch, c.y + xs * radiusForPitch)
    grip(
      'pitch',
      pitch.x,
      pitch.y,
      spacing,
      g.waves ? tr('연흔 간격') : tr('건열 간격'),
      tr('양쪽 화살표를 끌어 간격 조절'),
      (dx, dy, shift) => {
        const raw = spacing - ys * dx + xs * dy
        return set(['spacing'], limit(shift ? Math.round(raw) : raw, Math.min(w, h) / 65, Math.min(w, h) * 0.45))
      },
      angle + 90,
      'M' + xy(c) + 'L' + xy(pitch),
      undefined,
      'move',
    )
    grip(
      'phase',
      c.x,
      c.y,
      g.phase,
      tr('무늬 위치'),
      tr('사각형 안에서 무늬만 이동'),
      (dx, dy) => set(['phase'], g.phase - (-ys * dx + xs * dy)),
      angle,
      undefined,
      undefined,
      'move',
    )
  }
  if (m.caption)
    controls.push(offsetGrip(m.caption, g.caption, g.fs, [...base, 'caption'], 'caption', tr('시료 제목')))
  return controls
}
