import { t } from '../../src/i18n/index'
import type { NerveDiagramMark, FiberAnchor, FiberFeature } from '../../src/biology/nerve-types'
import { nerveLayout } from '../../src/biology/nerve-geometry'
import { placeFeature } from '../../src/biology/nerve-edit'
import type { Handle, Drag } from '../canvas/gizmo'
import { round, type Path } from '../model'
import { offsetGrip } from '../properties/label-handles'

export const featureNames: Record<FiberFeature['kind'], string> = {
  box: t('구간 상자'),
  stimulus: t('자극'),
  relay: t('시냅스'),
  break: t('생략 표시'),
}
const fine = (n: number) => +n.toFixed(5)
export function nerveHandles(m: NerveDiagramMark, base: Path) {
  const { rows, sites, distances, ruler, fs, value, unit } = nerveLayout(m)
  const guides: Handle[] = [],
    lines: Handle[] = [],
    items: Handle[] = [],
    ends: Handle[] = [],
    tags: Handle[] = []
  const links = (at: FiberAnchor, x: number) =>
    typeof at === 'number'
      ? undefined
      : (typeof at === 'string' ? [at] : [at.from, at.to]).map((q) => value(q) * unit - x)
  for (const [i, g] of sites.entries()) {
    const { start, end, spec: q, tick, display } = g,
      focus = 'sites:' + q.id,
      p = [...base, 'sites', i],
      showFor = [focus]
    const drag: Drag = (x, _, shift) => [
      [[...p, 'at'], shift ? Math.round((q.at + x / unit) * 2) / 2 : fine(q.at + x / unit)],
    ]
    if (!q.hidden || tick) {
      const a = q.hidden ? tick! : start
      guides.push({
        ...a,
        label: t('{0} 거리', q.id),
        focus,
        cursor: 'ew-resize',
        drag,
        visual: {
          kind: 'fiberGuide',
          height: q.hidden ? 0 : end.y - start.y,
          value: q.at,
          tick: tick ? tick.y - a.y : undefined,
        },
      })
    }
    if (q.label) tags.push(offsetGrip(q.label, end, fs, [...p, 'label'], focus, t('{0} 지점 표기', q.id), 0, fs * 0.52))
    if (tick && display)
      tags.push(offsetGrip(display, tick, fs, [...p, 'value'], focus, t('{0} 눈금 표기', q.id), 0, fs * 0.62))
    if (!q.hidden)
      ends.push({
        ...end,
        focus,
        showFor,
        label: t('{0} 점선 끝', q.id),
        cursor: 'ns-resize',
        visual: { kind: 'deviceEdge', angle: 90, value: q.below ?? fs * 0.64 },
        drag: (_, dy) => [[[...p, 'below'], Math.max(0, round((q.below ?? fs * 0.64) + dy))]],
      })
  }
  for (const [i, g] of rows.entries()) {
    const { spec: f, start, end, scale: s, labelX, features } = g,
      path = [...base, 'fibers', i],
      focus = 'fibers:' + f.id,
      showFor = [focus]
    const name = f.id + ' '
    lines.push({
      ...start,
      focus,
      cursor: 'ns-resize',
      label: t('{0}섬유 위치', name),
      visual: { kind: 'fiberLine', width: end.x - start.x, radius: f.plain ? 4 : s * 11, ruler: false },
      drag: (_, y) => [[[...path, 'y'], round(f.y + y)]],
    })
    for (const k of ['start', 'end'] as const) {
      const lo = k === 'start',
        pos = lo ? start : end
      const handle: Handle = {
        ...pos,
        focus,
        showFor,
        cursor: 'ew-resize',
        label: name + (lo ? t('시작점') : t('말단')),
        visual: { kind: 'fiberTip', value: f[k], size: (f.plain ? 5 : 11) * s },
        drag: (x) => [
          [
            [...path, k],
            lo
              ? Math.min(f.end - 0.001, fine(f.start + x / unit))
              : Math.max(f.start + 0.001, fine(f.end + x / unit)),
          ],
        ],
      }
      if (lo) handle.x -= f.plain ? 0 : 14 * s
      ends.push(handle)
    }
    if (f.label) tags.push(offsetGrip(f.label, start, fs, [...path, 'label'], focus, t('{0}섬유 이름', name), labelX))
    for (const [j, d] of features.entries()) {
      const { pos, spec: q } = d,
        p = [...path, 'features', j],
        feature = 'features:' + i + ':' + j
      const title = name + featureNames[q.kind] + ' ' + (j + 1),
        at = value(q.at)
      const y = d.kind === 'stimulus' ? pos.y - d.length / 2 : pos.y
      const width =
        d.kind === 'box' ? d.spec.width : d.kind === 'relay' ? d.scale * 26 : d.kind === 'break' ? d.size : 13
      const height =
        d.kind === 'box'
          ? d.spec.height
          : d.kind === 'stimulus'
            ? d.length
            : d.kind === 'relay'
              ? d.scale * 26
              : fs * 0.71
      const drag: Drag = (x, _, shift) => [[[...p, 'at'], placeFeature(m, q.at, at + x / unit, !shift)]]
      items.push({
        x: pos.x,
        y,
        focus: feature,
        cursor: 'ew-resize',
        label: title,
        drag,
        nudge: (x, y) => drag(x - y, 0, true),
        visual: {
          kind: 'fiberFeature',
          feature: q.kind,
          width,
          height,
          corner: q.kind === 'box' ? (q.corner ?? 0) : 0,
          value: at,
          links: links(q.at, pos.x),
        },
      })
      if (d.kind === 'box') {
        const path = p
        for (const axis of ['width', 'height'] as const) {
          const x = axis === 'width',
            size = d.spec[axis]
          ends.push({
            x: pos.x + (x ? width / 2 : 0),
            y: pos.y + (x ? 0 : height / 2),
            focus: feature,
            showFor: [feature],
            label: title + (x ? t(' 너비') : t(' 높이')),
            cursor: x ? 'ew-resize' : 'ns-resize',
            visual: { kind: 'deviceEdge', angle: x ? 0 : 90, value: size },
            drag: (u, v) => [[[...path, axis], Math.max(1, round(size + 2 * (x ? u : v)))]],
          })
        }
      }
      if (d.kind === 'stimulus') {
        const { tail, length, spec: q } = d
        ends.push({
          ...tail,
          focus: feature,
          showFor: [feature],
          label: t('{0} 길이', title),
          cursor: 'ns-resize',
          visual: { kind: 'deviceEdge', angle: -90, value: length },
          drag: (_, y) => [[[...p, 'length'], Math.max(1, round(length - y))]],
        })
        if (q.label)
          tags.push(offsetGrip(q.label, tail, fs, [...p, 'label'], feature, t('{0} 표기', title), 0, -fs * 0.59))
        if (q.caption)
          tags.push(offsetGrip(q.caption, pos, fs, [...p, 'caption'], feature, t('{0} 지점', title), 0, fs * 0.84))
      }
      if (d.kind === 'relay' && d.spec.label)
        tags.push(offsetGrip(d.spec.label, pos, fs, [...p, 'label'], feature, t('{0} 표기', title), 0, d.scale * 36))
    }
  }
  if (ruler) {
    const { left, right, y, spec: r } = ruler,
      focus = 'ruler'
    const width = right - left
    lines.push({
      x: left,
      y,
      focus,
      cursor: 'ns-resize',
      label: t('거리 눈금 높이'),
      visual: { kind: 'fiberLine', width, ruler: true, radius: 0 },
      drag: (_, v) => [[[...base, 'ruler', 'y'], round(y + v)]],
    })
    if (width > 0) {
      const pivot = m.x + left
      ends.push({
        x: right,
        y,
        focus,
        cursor: 'ew-resize',
        label: t('전체 눈금 간격'),
        visual: { kind: 'fiberScale', length: width, unit },
        drag: (x) => {
          const size = Math.max(0.1, fine(((width + x) * unit) / width))
          return [
            [[...base, 'unit'], size],
            [[...base, 'x'], round(pivot - (left * size) / unit)],
          ]
        },
      })
    }
    if (r.label)
      tags.push(
        offsetGrip(
          r.label,
          { x: right, y },
          fs,
          [...base, 'ruler', 'label'],
          focus,
          t('거리 단위 표기'),
          fs * 1.32,
          fs * 0.57,
        ),
      )
  }
  for (const [i, d] of distances.entries()) {
    const focus = 'distances:' + i,
      p = [...base, 'distances', i],
      name = t('구간 {0}', (i + 1)),
      q = d.spec
    items.push({
      ...d.mid,
      focus,
      label: t('{0} 높이', name),
      cursor: 'ns-resize',
      visual: { kind: 'transfer', length: d.length, angle: 0 },
      drag: (_, y) => [[[...p, 'offset'], round(q.offset + y)]],
    })
    if (q.label)
      tags.push(offsetGrip(q.label, d.mid, fs, [...p, 'label'], focus, t('{0} 길이 표기', name), 0, -fs * 0.62))
  }
  return [...lines, ...guides, ...items, ...tags, ...ends]
}
