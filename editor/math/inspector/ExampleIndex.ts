import { t, locale } from '../../../src/i18n/index'
import { mathLibrary, type MathEntry } from '../../../src/math/library'
import { isMathPreset } from '../../../src/math/presets'
import { previewPath } from '../../assets/asset-groups'
import { caption, exams, loadLibrary, type Entry } from '../../assets/library-data'
import { propertyMatcher } from '../../properties/property-index'

export const categories = { all: t('전체'), start: t('시작'), paper: t('기출'), catalogue: t('주제별'), exam: t('작도 예시') }
export type Filters = { group: keyof typeof categories; year: string; exam: string; query: string }
export const initialFilters: Filters = { group: 'all', year: '', exam: '', query: '' }

export type Sample = {
  key: string
  title: string
  caption: string
  details: string
  thumbnail?: string
  source: { paper: Entry } | { example: MathEntry }
}

export type ExamplesPage = {
  request?: Promise<Sample[]>
  filters?: Filters
  index?: number
  top?: number
}

const templates: Sample[] = mathLibrary.map((e) => ({
  key: e.code,
  title: t(e.title),
  caption: categories[e.category] + ' · ' + e.code,
  // Search matches the Korean title too.
  details: locale() === 'ko' ? e.summary : e.summary + ' ' + e.title,
  thumbnail: e.code === 'mathBlank' ? undefined : previewPath(isMathPreset(e.code) ? e.code : `math.${e.code}`),
  source: { example: e },
}))

const examNames: Record<string, string> = { JUN: t('6평 6모'), SEP: t('9평 9모'), SAMPLE: t('예비문항 예시 수능') }
export async function paperSamples(): Promise<Sample[]> {
  const data = await loadLibrary()
  return data
    .filter((a) => a.editable && (a.mode === '수학' || a.mode === '중등임용 수학') && (a.formats ?? [a.format]).includes('mathDiagram'))
    .sort((a, b) => b.year - a.year || a.number - b.number)
    .map((paper) => ({
      key: paper.id,
      title: paper.evidence,
      caption: caption(paper),
      details: [
        paper.sub,
        paper.terms,
        t('{0}학년도', paper.year),
        paper.exam,
        exams[paper.exam],
        examNames[paper.exam],
      ].join(' '),
      thumbnail: '/library/' + paper.id + '.png',
      source: { paper },
    }))
}

/** Stable relevance within a category. Changing tabs refines the same query. */
export function matchingSamples(papers: Sample[], { group, year, exam, query }: Filters) {
  const match = propertyMatcher(query)
  return [...templates, ...papers]
    .flatMap((item) => {
      const src = item.source
      if (group !== 'all') {
        if ('paper' in src) {
          if (group !== 'paper' || (year && year !== String(src.paper.year)) || (exam && src.paper.exam !== exam))
            return []
        } else if (group !== src.example.category) return []
      }
      const score = match(item.title, [item.key, item.caption, item.details].join(' '))
      return score < 0 ? [] : [{ score, item }]
    })
    .sort((a, b) => a.score - b.score)
    .map((r) => r.item)
}
