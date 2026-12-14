import type { SignalPlotMark } from '../../src/charts/signal-types'
import type { signalLayout } from '../../src/charts/signal-geometry'
import { middle, insideWindow } from '../../src/charts/signal-window'
import { dragWindow, type WindowGesture } from '../../src/charts/signal-window-edit'
import type { Handle } from '../canvas/gizmo'
import type { Path } from '../model'
import { precise } from './signal-wave'
import { moveMonth } from '../../src/charts/rainfall'
type Plot = ReturnType<typeof signalLayout>

export type PlotInsetGrip = {
  kind: 'plotInsetGrip'
  part: 'region' | 'view' | 'corner' | 'point' | 'bend'
  tip: string
  value: string
  width?: number
  height?: number
  radius?: number
}

const fmt = (n: number) => +n.toFixed(3)
const corners = [
  [-1, -1, '왼쪽 위'],
  [1, -1, '오른쪽 위'],
  [1, 1, '오른쪽 아래'],
  [-1, 1, '왼쪽 아래'],
] as const
export function insetHandles(m: SignalPlotMark, l: Plot, base: Path) {
  const regions: Handle[] = [],
    views: Handle[] = []
  for (const [i, w] of l.insets.entries()) {
    const path = [...base, 'insets', i],
      focus = 'insets:' + i
    const v = w.v,
      name = '확대도 ' + (i + 1)
    const magnification = '가로 ' + fmt(w.kx) + '배 · 세로 ' + fmt(w.ky) + '배'
    for (const source of [false, true]) {
      const b = source ? w.source : w.target
      const label = name + (source ? ' 원본 범위' : ' 이동')
      const value = source
        ? 'X ' + fmt(v.xMin) + '…' + fmt(v.xMax) + '  Y ' + fmt(v.yMin) + '…' + fmt(v.yMax)
        : magnification
      const drag =
        ({ horizontal, vertical }: Omit<WindowGesture, 'source'>): Handle['drag'] =>
        (x, y, shift) => [[path, dragWindow(l, w, { source, horizontal, vertical }, x, y, shift)]]
      const outline: Handle = {
        ...middle(b),
        focus,
        label,
        cursor: 'move',
        showFor: source && v.hideSource ? [focus] : undefined,
        drag: drag({ horizontal: 0, vertical: 0 }),
        visual: {
          kind: 'plotInsetGrip',
          part: source ? 'region' : 'view',
          width: b.width,
          height: b.height,
          value,
          tip: source
            ? '원본 범위 이동 · 모서리로 확대 구간 조절'
            : '확대창 이동 · Shift 축 고정 · 창 안의 점으로 원자료 편집',
        },
      }
      if (source) regions.push(outline)
      else views.push(outline)
      for (const [horizontal, vertical, title] of corners) {
        views.push({
          x: b.x + (horizontal > 0 ? b.width : 0),
          y: b.y + (vertical > 0 ? b.height : 0),
          focus,
          showFor: [focus],
          label: name + (source ? ' 범위 ' : ' 창 ') + title,
          cursor: horizontal === vertical ? 'nwse-resize' : 'nesw-resize',
          drag: drag({ horizontal, vertical }),
          visual: {
            kind: 'plotInsetGrip',
            part: 'corner',
            value: fmt(b.width) + ' × ' + fmt(b.height),
            tip: (source ? '원본 구간' : '확대창 크기') + ' 조절 · Shift 비율 고정',
          },
        })
      }
    }
    if (w.connector) {
      const { mid, normal } = w.connector
      views.push({
        ...mid,
        focus,
        label: name + ' 연결선 굽힘',
        cursor: 'grab',
        showFor: [focus],
        visual: {
          kind: 'plotInsetGrip',
          part: 'bend',
          tip: '끌어서 굽힘 조절 · Shift 직선',
          value: fmt(v.bend ?? 0) + ' px',
        },
        drag: (x, y, shift) => [
          [[...path, 'bend'], shift ? 0 : precise((v.bend ?? 0) + normal.x * x + normal.y * y)],
        ],
      })
    }
    for (const [si, t] of l.traces.entries()) {
      const s = m.series[si]
      if (s.kind !== 'curve') continue
      for (const [j, { point }] of t.points.entries()) {
        if (!insideWindow(point, w.source)) continue
        const k = s.knots[j]
        const radius = k.dot ?? s.dot ?? 0
        views.push({
          ...w.place(point),
          focus: 'knots:' + s.id + ':' + j,
          label: name + ' ' + s.id + ' ' + (j + 1) + '번 점',
          cursor: 'move',
          visual: {
            kind: 'plotInsetGrip',
            part: 'point',
            radius,
            tip: '원본 좌표도 함께 변경 · Shift 축 고정 · Ctrl/⌘ 다중 선택',
            value: 'X ' + fmt(k.x) + '   Y ' + fmt(k.y),
          },
          drag: (x, y, shift) => {
            if (shift) {
              if (Math.abs(x) > Math.abs(y)) y = 0
              else x = 0
            }
            const d = t.transform.delta({ x: x / w.kx, y: y / w.ky })
            return [
              [
                [...base, 'series', si, 'knots', j],
                { ...k, x: moveMonth(m, s, j, precise(k.x + d.x)), y: precise(k.y + d.y) },
              ],
            ]
          },
        })
      }
    }
  }
  return { regions, views }
}
