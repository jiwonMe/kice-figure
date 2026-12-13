import type { SpectrumMark } from '../../src/chemistry/spectrum-types'
import { spectrumLayout, shiftWavelength } from '../../src/chemistry/spectrum-geometry'
import type { Drag, Handle } from '../canvas/gizmo'
import { round, type Path } from '../model'
import { offsetGrip } from '../properties/label-handles'

export function spectrumHandles(m: SpectrumMark, base: Path): Handle[] {
  const { sections, references, top, bottom } = spectrumLayout(m),
    fs = m.fontSize ?? 26
  const bands: Handle[] = [],
    guides: Handle[] = [],
    lines: Handle[] = [],
    labels: Handle[] = []
  const wavelength = (path: Path, at: number) => {
    const drag: Drag = (u) => [[path, shiftWavelength(m, at, u)]]
    const nudge: Drag = (u, v) => [[path, shiftWavelength(m, at, u - v, true)]]
    return { drag, nudge }
  }
  references.forEach((x, i) => {
    const r = m.references![i],
      p = [...base, 'references', i],
      focus = 'ref:' + r.id
    guides.push({
      x,
      y: top,
      focus,
      label: '기준 파장 ' + r.id,
      cursor: 'ew-resize',
      visual: { kind: 'wavelength', height: bottom - top, value: r.at },
      ...wavelength([...p, 'at'], r.at),
    })
    if (r.label)
      labels.push(
        offsetGrip(
          r.label,
          { x, y: top },
          fs,
          [...p, 'label'],
          focus,
          '기준선 이름 ' + r.id,
          0,
          -fs * (r.arrow ? 1.58 : 0.8),
        ),
      )
  })
  sections.forEach(({ y, lines: positions, brackets }, i) => {
    const row = m.rows[i],
      p = [...base, 'rows', i],
      key = 'row:' + row.id
    bands.push({
      x: m.width / 2,
      y,
      focus: key,
      label: '스펙트럼 ' + row.id,
      cursor: 'ns-resize',
      visual: { kind: 'spectrumBand', width: m.width, height: row.height, dark: row.kind === 'emission' },
      drag: (_, v) => [[[...p, 'y'], round(row.y + v)]],
    })
    bands.push({
      x: m.width / 2,
      y: row.y + row.height,
      focus: key,
      showFor: [key],
      cursor: 'ns-resize',
      label: row.id + ' 띠 높이',
      visual: { kind: 'bandEdge', angle: 90, length: m.width },
      drag: (_, v) => [[[...p, 'height'], Math.max(1, round(row.height + v))]],
    })
    if (row.label)
      labels.push(offsetGrip(row.label, { x: 0, y }, fs, [...p, 'label'], key, row.id + ' 행 이름', -fs * 0.62))
    positions.forEach(({ x, y, at, measure }, j) => {
      const l = row.lines[j],
        k = [...p, 'lines', j],
        focus = 'line:' + i + ':' + l.id
      const locked = typeof l.at === 'string'
      const target = locked
        ? [...base, 'references', m.references!.findIndex((r) => r.id === l.at), 'at']
        : [...k, 'at']
      const distance = positions.reduce(
        (best, b, h) => (h === j ? best : Math.min(best, Math.abs(x - b.x))),
        Infinity,
      )
      lines.push({
        x,
        y,
        focus,
        label: row.id + ' 분광선 ' + l.id,
        cursor: 'ew-resize',
        visual: {
          kind: 'spectralLine',
          width: l.width ?? m.lineWidth ?? 2.5,
          height: row.height,
          locked,
          value: at,
          distance,
        },
        ...wavelength(target, at),
      })
      if (l.label)
        labels.push(
          offsetGrip(
            l.label,
            { x, y: row.y + row.height },
            fs,
            [...k, 'label'],
            focus,
            l.id + ' 선 이름',
            0,
            fs * 0.8,
          ),
        )
      if (measure && l.separation) {
        const sep = l.separation
        guides.push({
          x: measure.x,
          y: measure.y,
          focus,
          showFor: [focus],
          label: l.id + ' 파장 차',
          cursor: 'ns-resize',
          visual: { kind: 'transfer', length: Math.abs(measure.ref - x), angle: 0 },
          drag: (_, v) => [[[...k, 'separation', 'dy'], round((sep.dy ?? 0) + v)]],
        })
        if (sep.label)
          labels.push(
            offsetGrip(sep.label, measure, fs, [...k, 'separation', 'label'], focus, l.id + ' 간격 문구'),
          )
      }
    })
    brackets.forEach(({ a, b, x, y }, j) => {
      const q = row.ranges![j],
        focus = 'range:' + i + ':' + j,
        k = [...p, 'ranges', j]
      bands.push({
        x,
        y,
        focus,
        cursor: 'ns-resize',
        label: row.id + ' 선 구간 ' + (j + 1),
        visual: { kind: 'transfer', angle: 0, length: Math.abs(b - a) },
        drag: (_, v) => [[[...k, 'height'], Math.max(1, round(row.y - y - v))]],
      })
      if (q.label)
        labels.push(offsetGrip(q.label, { x, y }, fs, [...k, 'label'], focus, '구간 이름', 0, -fs * 0.55))
    })
  })
  return [...bands, ...guides, ...labels, ...lines]
}
