import type { FigureMark, FigureGroupMark } from '../src/types'
import { primitive, round, type Tool } from './model'

export type ObjectKind =
  | Exclude<Tool, 'pan' | 'select' | 'wire'>
  | 'worldMap'
  | 'koreaMap'
  | 'table'
  | 'bars'
  | 'lineChart'
  | 'scatter'
  | 'fraction'
  | 'venn'
  | 'molecule'
  | 'circuit'
  | 'electronShell'
export type Insert = (kind: ObjectKind | 'image') => void

// Keep dataset and scale names local to each chart so copies remain independent.
function chart(
  kind: 'bars' | 'lineChart' | 'scatter',
  x: number,
  y: number,
  width: number,
  height: number,
): FigureGroupMark {
  const bars = kind === 'bars'
  const fontSize = round(Math.min(width / 18, height / 12))
  const horizontal = { scale: 'horizontal', field: 'category' }
  const labels = () => ({ encode: { fontSize: { value: fontSize } }, gap: round(fontSize * 0.4) })
  const values = [40, 70, 55, 90].map((amount, i) => ({
    category: bars ? ['가', '나', '다', '라'][i] : i + 1,
    amount,
  }))
  return {
    type: 'group',
    encode: {
      update: {
        x: { value: x },
        y: { value: y },
        width: { value: width },
        height: { value: height },
        fill: { value: 'transparent' },
      },
    },
    plot: { left: 2.3 * fontSize, top: fontSize, right: width - fontSize, bottom: height - 1.8 * fontSize },
    data: [{ name: 'observations', values }],
    scales: [
      bars
        ? {
            name: 'horizontal',
            type: 'band',
            domain: { data: 'observations', field: 'category' },
            range: 'plotX',
            padding: 0.4,
          }
        : { name: 'horizontal', type: 'linear', domain: [0, 5], range: 'plotX' },
      { name: 'vertical', type: 'linear', domain: [0, 100], range: 'plotY' },
    ],
    marks: [
      { type: 'plotAxis', orient: 'bottom' },
      { type: 'plotAxis', orient: 'left' },
      {
        type: 'plotGuide',
        scale: 'vertical',
        orient: 'left',
        step: 20,
        parts: { labels: labels(), ticks: { size: fontSize * 0.35 } },
      },
      {
        type: 'plotGuide',
        scale: 'horizontal',
        orient: 'bottom',
        values: bars ? 'domain' : [1, 2, 3, 4],
        parts: { labels: labels() },
      },
      bars
        ? {
            type: 'barSeries',
            from: { data: 'observations' },
            category: horizontal,
            valueScale: 'vertical',
            layout: 'group',
            series: [{ field: 'amount', fill: '#858585' }],
            stroke: '#333333',
            strokeWidth: 0.7,
          }
        : {
            type: 'plotSeries',
            from: { data: 'observations' },
            x: horizontal,
            y: { scale: 'vertical', field: 'amount' },
            points: { encode: { size: { value: fontSize ** 2 * 0.38 }, fill: { value: '#222222' } } },
            ...(kind === 'lineChart' && {
              line: { encode: { strokeWidth: { value: 1.4 }, stroke: { value: '#222222' } } },
            }),
          },
    ],
  }
}

// Use the centre of the artboard, with a small stagger for repeated insertions.
export function createObject(
  kind: ObjectKind,
  page: { width: number; height: number },
  count: number,
): FigureMark {
  const unit = Math.min(page.width / 660, page.height / 353)
  const size = (n: number) => round(n * unit)
  const shift = size(14 * (count % 5))
  const cx = round(page.width / 2 + shift),
    cy = round(page.height / 2 + shift)
  const frame = (w: number, h: number) => ({
    x: round(cx - size(w) / 2),
    y: round(cy - size(h) / 2),
    width: size(w),
    height: size(h),
  })
  switch (kind) {
    case 'worldMap': {
      const box = frame(440, 222)
      return {
        type: kind,
        ...box,
        centralMeridian: 150,
        scale: box.width / 360,
        equator: box.height * 0.62,
        equatorLabel: true,
        fontSize: size(16),
        pins: [],
      }
    }
    case 'koreaMap':
      return { type: kind, ...frame(250, 238), level: 'province', fontSize: size(15), regions: [] }
    case 'table':
      return {
        type: kind,
        x: cx - size(150),
        y: cy - size(60),
        width: size(300),
        rowHeight: size(30),
        fontSize: size(14),
        rows: [
          { cells: ['구분', '(가)', '(나)', '(다)'] },
          { cells: ['A', 10, 20, 30] },
          { cells: ['B', 20, 30, 40] },
          { cells: ['C', 30, 40, 50] },
        ],
      }
    case 'bars':
    case 'lineChart':
    case 'scatter': {
      const box = frame(280, 194)
      return chart(kind, box.x, box.y, box.width, box.height)
    }
    case 'fraction':
      return {
        type: kind,
        x: cx,
        y: cy,
        align: 'center',
        numerator: '분자',
        denominator: '분모',
        fontSize: size(18),
      }
    case 'circuit':
      return { type: kind, x: 0, y: 0, strokeWidth: 1.5, nodes: [], wires: [], components: [] }
    case 'electronShell':
      return {
        type: kind,
        x: cx,
        y: cy,
        radius: size(32),
        pitch: size(28),
        shells: [2, 6],
        electronRadius: size(5),
      }
    case 'molecule':
      return {
        type: kind,
        x: cx - size(44),
        y: cy,
        spacing: size(44),
        fontSize: size(20),
        chain: ['H', 'O', 'H'],
      }
    case 'venn':
      return {
        type: 'setDiagram',
        sets: ['A', 'B'].map((name, i) => ({
          name,
          x: cx + (i ? 1 : -1) * size(38),
          y: cy,
          rx: size(66),
          ry: size(66),
        })),
        regions: [{ members: ['A', 'B'], angles: [45] }],
        titles: { fontSize: size(16) },
        hatchStep: size(6),
      }
    case 'text':
      return {
        type: 'text',
        encode: {
          update: {
            text: { value: '텍스트' },
            x: { value: cx },
            y: { value: cy },
            align: { value: 'center' },
            baseline: { value: 'middle' },
            fontSize: { value: size(20) },
            fill: { value: '#222222' },
          },
        },
      }
    case 'rect':
      return primitive(kind, cx - size(56), cy - size(36), size(112), size(72))
    case 'circle':
      return primitive(kind, cx, cy, size(40), 0)
    case 'rule':
      return primitive(kind, cx - size(62), cy, size(124), 0)
  }
}
