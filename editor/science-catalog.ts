import { t } from '../src/i18n/index'
import { scienceFormats as formats } from '../src/science-formats'
export const scienceFormats = { ...formats, bitmapPlate: t('삽화·주석') } as const
export type ScienceKind = keyof typeof scienceFormats
export function scienceKind(type: unknown): type is ScienceKind {
  return typeof type === 'string' && Object.hasOwn(scienceFormats, type)
}

export type FigureFormat = ScienceKind | 'circuit' | 'geographic' | 'mathDiagram'
type Layer = { type: string; grid?: unknown; locked?: boolean; marks?: Layer[]; series?: unknown }
const survey = (m: Layer) => m.type === 'isolineMap' && !!(m.grid as {geo?: unknown}|undefined)?.geo
function category(type: string): FigureFormat | undefined {
  if (type === 'worldMap' || type === 'koreaMap') return 'geographic'
  if (type === 'circuit' || type === 'mathDiagram' || scienceKind(type)) return type
}

// A ground line, background or key can be painted before the actual diagram.
// Keep all formats searchable without making their paint order the primary label.
export function figureFormats(marks: Layer[]) {
  const all = new Set<FigureFormat>()
  let hasSeries = false
  function collect(list: Layer[]) {
    for (const m of list) {
      const f = category(m.type)
      if (f) all.add(f)
      if (survey(m)) all.add('geographic')
      if (m.type === 'signalPlot' && Array.isArray(m.series) && m.series.length) hasSeries = true
      if (m.type === 'group') collect(m.marks ?? [])
    }
  }
  collect(marks)
  const accessory = (f: FigureFormat) =>
    f === 'drawingGuide' || f === 'symbolLegend' || f === 'examCard' || f === 'examSpinner' || f === 'examPresenter' || f === 'examPaper' || f === 'examDialogue' || f === 'newsClip'
      ? 2
      : f === 'contourDrawing' || (f === 'signalPlot' && !hasSeries)
        ? 1
        : 0
  return [...all].sort((a, b) => accessory(a) - accessory(b))
}

export function initialLayer(marks: Layer[], requested?: FigureFormat) {
  function find(list: Layer[], prefix: string): string {
    for (const [i, m] of list.entries()) {
      if (m.locked) continue
      const key = prefix + i
      if (category(m.type) === requested || (requested === 'geographic' && survey(m))) return key
      if (m.type === 'group') {
        const nested = find(m.marks ?? [], key + '.')
        if (nested) return nested
      }
    }
    return ''
  }
  if (requested) return find(marks, '')
  return marks[0] && !marks[0].locked && category(marks[0].type) ? '0' : ''
}
