import { useMemo } from 'react'
import { type Source } from '../../src/math/source'
import { labelPt, lineWidth, pointSize } from '../../src/math/dials'
import type { Vec } from '../../src/math/types'
import { centerOf } from '../../src/math/manipulate'
import type { Output } from './math-runtime'

const marks = {
  labelSize: {
    cursor: 'nesw-resize',
    title: '글자 크기 · 바깥으로 끌어 확대',
    d: 'M-4 4 4 -4M-4 1V4H-1 M1 -4H4V-1',
  },
  pointSize: {
    cursor: 'ew-resize',
    title: '점 크기 · 끌어 조절 · 두 번 클릭해 숨기거나 표시',
    d: 'M-4 0H4M-2 -2L-4 0 -2 2M2 -2L4 0 2 2',
  },
  lineWidth: {
    cursor: 'ns-resize',
    title: '선 굵기 · 위로 끌어 굵게 · 두 번 클릭해 점선 전환',
    d: 'M-4 -3H4 M-4 0H4 M-4 3H4 M-4 4H4',
  },
}
type Grip = { id: string; part: keyof typeof marks; at: Vec; to: Vec }
function grips(s: Source, v: Output, z: number, id: string) {
  const list: Grip[] = []
  const { labels, paths, points } = v.inspection
  const p = points[id],
    l = labels[id],
    path = paths[id],
    q = s.byId.get(id)
  if (!q) return list
  // Prefer the unoccupied side. Keep the tip inside the paper, including on a phone.
  const occupied = [...Object.values(points), ...Object.values(labels).map(centerOf)]
  const vacant = (choices: Vec[]) => {
    const cost = (pt: Vec) => {
      const margin = 11 / z
      let score =
        pt.x < margin || pt.x > v.scene.width - margin || pt.y < margin || pt.y > v.scene.height - margin ? 200 : 0
      for (const a of occupied) score += Math.max(0, 20 - z * Math.hypot(pt.x - a.x, pt.y - a.y))
      return score
    }
    return choices.sort((a, b) => cost(a) - cost(b))[0]
  }
  if (l && Number.isFinite(labelPt(s, q))) {
    const corners = [
      { x: l.x + l.width, y: l.y },
      { x: l.x, y: l.y + l.height },
    ]
    const to = vacant(
      corners.map(({ x, y }, i) => ({ x: x + ((i ? -1 : 1) * 10) / z, y: y + ((i ? 1 : -1) * 10) / z })),
    )
    list.push({ id, part: 'labelSize', to, at: corners[to.x < l.x ? 1 : 0] })
    occupied.push(to)
  }
  if (p && Number.isFinite(pointSize(s, q))) {
    const dist = (23 + Math.min(pointSize(s, q), 15)) / z
    const to = vacant([1, -1].map((k) => ({ x: p.x + dist * k, y: p.y })))
    list.push({ id, part: 'pointSize', to, at: p })
  }
  if (path && Number.isFinite(lineWidth(s, q)) && q.section === 'objects') {
    const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    shape.setAttribute('d', path)
    const length = shape.getTotalLength()
    if (length > 0) {
      const offsets = new Map<Vec, Vec>()
      for (const t of [0.5, 0.33, 0.67, 0.2, 0.8]) {
        const a = shape.getPointAtLength(length * t)
        for (const k of [-1, 1])
          offsets.set({ x: a.x, y: a.y + (k * (23 + lineWidth(s, q))) / z }, { x: a.x, y: a.y })
      }
      const to = vacant(Array.from(offsets.keys()))
      list.push({ id, part: 'lineWidth', at: offsets.get(to)!, to })
    }
  }
  return list
}
export function MathStyleGrips({ s, v, z, id }: { s: Source; v: Output; z: number; id: string }) {
  const list = useMemo(() => grips(s, v, z, id), [s, v, z, id])
  return (
    <g className="mc-style-grips" pointerEvents="none">
      {list.map(({ part, id, at, to }) => {
        const icon = marks[part]
        return (
          <g key={part}>
            <line
              x1={at.x}
              y1={at.y}
              x2={to.x}
              y2={to.y}
              stroke="#0d99ff"
              strokeWidth={1 / z}
              strokeDasharray={part === 'labelSize' ? undefined : 3 / z}
            />
            <g
              data-mid={id}
              data-part={part}
              pointerEvents="all"
              style={{ cursor: icon.cursor }}
              transform={'translate(' + to.x + ' ' + to.y + ') scale(' + 1 / z + ')'}
            >
              <title>{icon.title}</title>
              <circle r={11} fill="transparent" />
              <circle
                className="mc-tip"
                r={8}
                fill={part === 'labelSize' ? '#0d99ff' : 'white'}
                stroke="#0d99ff"
                strokeWidth={1.4}
              />
              <path
                d={icon.d}
                strokeWidth="1.4"
                stroke={part === 'labelSize' ? 'white' : '#0d99ff'}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        )
      })}
    </g>
  )
}
