import type { LocusEdge, LivingMark } from '../../src/biology/living-edit'
import { editLocusEdge, flipClade, locusBounds, moveCladeLabel, toggleLocus } from '../../src/biology/living-edit'
import { filamentLayout, cladeLayout, locusLayout } from '../../src/biology/living-geometry'
import { printLabelWidth } from '../../src/print/typography'
import { round, type Path } from '../model'
import type { Handle, Drag } from '../canvas/gizmo'
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export function livingHandles(m: LivingMark, base: Path): Handle[] {
  const out: Handle[] = []
  const edge = (
    x: number,
    y: number,
    label: string,
    key: string,
    value: number,
    vertical = false,
    low = 1,
    focus?: string,
    speed = 1,
  ) => {
    out.push({
      x,
      y,
      label,
      focus,
      cursor: vertical ? 'ns-resize' : 'ew-resize',
      visual: { kind: 'deviceEdge', value, angle: vertical ? 90 : 0 },
      drag: (dx, dy) => [[[...base, key], Math.max(low, round(value + speed * (vertical ? dy : dx)))]],
    })
  }
  if (m.type === 'locusTrack') {
    const { rows, columns, width: w, height: h, h: rh, gap, fs } = locusLayout(m)
    const l = m.siteLayout,
      { start, end } = m.promoter
    for (const [i, { q: row, mid }] of rows.entries()) {
      const focus = 'rows:' + i
      for (const [j, key] of m.sites.entries()) {
        const enabled = row.sites.includes(key)
        out.push({
          x: w * (columns.get(key)! + l.width / 2),
          y: mid,
          focus,
          cursor: 'pointer',
          label: row.gene + ' 행 ' + key + ' 부위',
          visual: { kind: 'siteSlot', w: w * l.width, h: rh, enabled },
          drag: () => [],
          click: () => [[[...base, 'rows'], toggleLocus(m, i, j).rows]],
        })
      }
      const select: Drag = () => []
      out.push({
        x: ((start + end) * w) / 2,
        y: mid,
        focus: 'promoter',
        cursor: 'pointer',
        label: row.gene + ' 행 프로모터',
        drag: select,
        visual: { kind: 'annotation', width: (end - start) * w, height: rh },
      })
      out.push({
        x: ((end + 1) * w) / 2,
        y: mid,
        focus,
        cursor: 'pointer',
        label: '유전자 ' + row.gene + ' 선택',
        drag: select,
        visual: { kind: 'annotation', width: (1 - end) * w, height: rh },
      })
    }
    const column = (key: LocusEdge, label: string, at: number, scale = 1, pair?: number) => {
      const prop = key === 'end' || key === 'promoter' ? 'promoter' : 'siteLayout'
      const { v } = locusBounds(m, key)
      out.push({
        x: w * at,
        y: 0,
        label,
        cursor: 'ew-resize',
        focus: prop === 'promoter' ? 'promoter' : 'sites:0',
        visual: {
          kind: 'columnGrip',
          height: h,
          value: v * w,
          pair: pair === undefined ? undefined : (pair - at) * w,
        },
        drag: (dx, _, lock) => {
          const desired = v + dx / (w * scale)
          return [[[...base, prop], editLocusEdge(m, key, lock ? Math.round(desired * 100) / 100 : desired)[prop]]]
        },
      })
    }
    column('start', '첫 열 위치', l.start)
    column('width', '모든 부위 너비', l.start + l.width, 1, l.start)
    const n = m.sites.length - 1
    if (n > 0) column('pitch', '부위 반복 간격', l.start + n * l.pitch, n, l.start + (n - 1) * l.pitch)
    column('promoter', '프로모터 왼쪽 경계', start)
    column('end', '프로모터 오른쪽 경계', end)
    if (rows.length > 1)
      out.push({
        x: -Math.max(9, fs * 0.72),
        y: rh + gap / 2,
        label: '반복 행 간격',
        cursor: 'ns-resize',
        visual: { kind: 'rowInterval', extent: gap, value: gap },
        drag: (_, y) => [[[...base, 'rowGap'], Math.max(0, round(gap + y))]],
      })
    edge(w, h / 2, '전체 행 너비', 'width', w)
    edge(w * 0.5, h, '공통 행 높이', 'rowHeight', rh, true, 1, undefined, 1 / rows.length)
  } else if (m.type === 'cladogram') {
    const { root, sites, tips, branches, stem, fs, labelGap } = cladeLayout(m),
      dx = m.width / (tips.length - 1)
    for (const q of sites) {
      const focus = 'node:' + q.key,
        count = q.to - q.from + 1
      if (typeof q.value === 'string') {
        const place = (delta: number) =>
          [
            [[...base, 'tree'], moveCladeLabel(m, q.from, clamp(q.from + delta, 0, tips.length - 1)).tree],
          ] as ReturnType<Drag>
        out.push({
          x: q.x,
          y: -labelGap - fs * 0.39,
          label: q.value + ' 말단 이동',
          cursor: 'ew-resize',
          focus,
          visual: {
            kind: 'cladeLabel',
            name: q.value,
            index: q.from + 1,
            w: printLabelWidth(q.value, fs) + fs * 0.18,
            h: fs,
          },
          drag: (x) => place(Math.round(x / dx)),
          nudge: (x) => place(x),
        })
      } else {
        const children = branches
          .filter((b) => b.parent === q)
          .map(({ child }): [number, number] => [child.x - q.x, child.y - q.y])
        out.push({
          x: q.x,
          y: q.y,
          label: '분기 ' + (q.from + 1) + '–' + (q.to + 1),
          cursor: 'ns-resize',
          focus,
          visual: { kind: 'cladeNode', root: root === q, children, count, value: m.height },
          click: () => [[[...base, 'tree'], flipClade(m, q.key).tree]],
          drag: (_, y) => [
            [[...base, 'height'], Math.max(1, round(m.height + (y * (tips.length - 1)) / (count - 1)))],
          ],
        })
      }
    }
    edge(root.x, root.y + stem, '뿌리 길이', 'stem', stem, true, 0)
    edge(m.width + fs * 0.72, 0, '계통수 너비', 'width', m.width)
    edge(-fs, -labelGap - fs * 0.39, '말단 이름 간격', 'labelGap', labelGap, true, -fs, undefined, -1)
  } else {
    const { width: w, height: h, rows, fs, spacing, thinEnd, thickStart, gap, upper, lower } = filamentLayout(m)
    for (const key of ['thin', 'thick'] as const)
      for (const left of [true, false]) {
        const thick = key === 'thick',
          ratio = m[key],
          length = ratio * w
        const sx = left ? 1 : -1,
          x = thick ? thickStart : thinEnd
        const drag: Drag = (v, _, snap) => {
          let value = ratio + (sx * (thick ? -2 : 1) * v) / w
          if (snap) value = Math.round(value * 20) / 20
          return [[[...base, key], clamp(+value.toFixed(5), thick ? 0 : 0.001, thick ? 1 : 0.5)]]
        }
        out.push({
          x: left ? x : w - x,
          y: h / 2,
          focus: key,
          cursor: 'ew-resize',
          drag,
          label: (left ? '왼쪽 ' : '오른쪽 ') + (thick ? '굵은 필라멘트 끝' : '가는 필라멘트 끝'),
          visual: {
            kind: 'filamentEdge',
            ratio,
            length,
            thick,
            rows: thick ? rows - 1 : rows,
            pitch: spacing,
            mirror: sx * (w - 2 * x),
            sign: thick ? sx : -sx,
          },
        })
      }
    for (const left of [true, false]) {
      const sx = left ? -1 : 1
      out.push({
        x: left ? 0 : w,
        y: 0,
        focus: 'length',
        label: (left ? '왼쪽' : '오른쪽') + ' Z선',
        cursor: 'ew-resize',
        visual: { kind: 'tableEdge', span: h, column: true, value: w },
        drag: (dx, _, symmetric) => {
          const width = Math.max(1, round(w + sx * dx * (symmetric ? 2 : 1)))
          return [
            [[...base, 'width'], width],
            [[...base, 'x'], round(m.x + (w - width) * (symmetric ? 0.5 : left ? 1 : 0))],
          ]
        },
      })
    }
    const change = (v: number) => clamp(rows + Math.round(v), 2, 100)
    out.push({
      x: w + fs * 0.82,
      y: h / 2,
      focus: 'length',
      label: '필라멘트 줄 수',
      cursor: 'ew-resize',
      visual: { kind: 'rowInterval', count: rows, value: rows, extent: Math.min(h, fs) },
      drag: (x) => [[[...base, 'rows'], change(x / (fs * 0.55))]],
      nudge: (x, y) => [[[...base, 'rows'], change(x - y)]],
    })
    edge(w * 0.5, h, '마디 높이', 'height', h, true, 1, 'length')
    edge(w * 0.72, upper, '치수선 간격', 'dimensionGap', gap, true, 0.1, 'labels', -1)
    edge(
      w * 0.67,
      lower + (m.regionGap ?? m.labelGap ?? fs * 0.22) + fs * 0.38,
      '아래 구간 이름 간격',
      'regionGap',
      m.regionGap ?? m.labelGap ?? fs * 0.22,
      true,
      -fs,
      'labels',
    )
    edge(
      w + fs * 0.13,
      -(m.endLabelGap ?? fs * 0.67) - fs * 0.4,
      'Z선 이름 간격',
      'endLabelGap',
      m.endLabelGap ?? fs * 0.67,
      true,
      -fs,
      'labels',
      -1,
    )
  }
  return out
}
