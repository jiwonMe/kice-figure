import { t } from '../../src/i18n/index'
import { Graph } from './art/Graph'
import { Prism } from './art/Prism'
import { Globe } from './art/Globe'
import { Titration } from './art/Titration'

const graph = { id: 'graph', Art: Graph, subject: t('수학'), title: t('삼차함수와 넓이'), href: '/editor?figure=2024-JUN-math_common-Q10-F01' } as const
const prism = { id: 'prism', Art: Prism, subject: t('기하'), title: t('정육각기둥과 삼각형'), href: '/editor?figure=2027-CSAT-math_geo-Q27-F01' } as const
const titration = { id: 'titration', Art: Titration, subject: t('화학'), title: t('뷰렛과 삼각 플라스크'), href: '/editor?figure=2026-CSAT-chem2-Q01-F02' } as const
const globe = { id: 'globe', Art: Globe, subject: t('세계지리'), title: t('정사 도법과 이동 경로'), href: '/editor?figure=world-globe' } as const

export const examples = [graph, prism, titration, globe] as const
export const sheets = [globe, graph, prism, titration] as const
