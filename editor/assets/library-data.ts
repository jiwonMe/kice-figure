import type { FigureFormat } from '../science-catalog'
import { imageDocument } from '../render'
import type { ReferenceImage } from './Reference'
import { subjectArea } from '../../src/workspace/product-events'
import { metric } from '../workspace/analytics'
import { sharedSourcePrefix } from '../../src/math/shared-source'

export type Entry = {
  id: string
  label?: string
  subject: string
  paper?: string
  paperPage?: number
  widthMm?: number
  year: number
  exam: string
  number: number
  mode: string
  sub: string
  placement: string
  editable: boolean
  pixelLayers?: number
  vectorPreview?: boolean
  parameterCount?: number
  format?: FigureFormat
  formats?: FigureFormat[]
  evidence: string
  terms?: string
}
export const exams: Record<string, string> = {
  CSAT: '수능', JUN: '6월 모의평가', SEP: '9월 모의평가', SAMPLE: '예시문항',
  TEACHA: '중등임용 전공A', TEACHB: '중등임용 전공B',
}
export const caption = (e: Entry) => e.label ?? `${e.year} ${exams[e.exam]} · ${e.exam === 'SAMPLE' ? '수학' : e.subject} ${e.number}번`
export async function readFigure(id: string) {
  const res = await fetch('/library/' + id + '.json')
  if (!res.ok) throw Error('도판을 찾을 수 없습니다.')
  return res.json()
}

export type LibraryMode = 'open' | 'blank' | 'reference'
export type OpenMode = Exclude<LibraryMode, 'reference'>
export function recordChoice(entry: Entry, mode: LibraryMode) {
  metric('Library Pick', {
    use: mode === 'open' ? (entry.editable ? 'editable' : 'image') : mode,
    subject: subjectArea(entry.subject),
  })
}

export const readEntry = (r: Entry) =>
  r.editable ? readFigure(r.id) : r.pixelLayers ? readFigure(r.id + '.layers') : imageDocument(r.id)
export const openLabel = (r: Entry) =>
  r.editable ? '도판 열기' : r.pixelLayers ? '원본 픽셀 레이어로 열기' : '이미지로 열기'
export async function readOriginal(r: Entry, thumbnail?: HTMLImageElement): Promise<ReferenceImage> {
  const img = thumbnail ?? new Image()
  const src = '/library/' + r.id + '.png'
  if (!thumbnail) img.src = src
  if (!img.complete) await img.decode()
  if (!img.naturalWidth) throw Error('원본을 불러올 수 없습니다.')
  return { name: r.id, caption: caption(r), src, width: img.naturalWidth, height: img.naturalHeight }
}

export function libraryLink(id: string, mode: OpenMode) {
  const url = new URL('/editor', window.figureStudio ? 'https://kice-figure.vercel.app' : location.origin)
  url.searchParams.set(mode === 'open' ? 'figure' : 'recreate', id)
  return url.href
}

export function linkedExample() {
  const params = new URL(location.href).searchParams
  if (location.hash.startsWith(sharedSourcePrefix))
    return { mode: 'open' as const, id: 'KICEDraw', math: true, shared: location.hash }
  if (params.has('math')) return { mode: 'open' as const, id: params.get('math')!, math: true }
  const mode: OpenMode = params.has('recreate') ? 'blank' : 'open'
  const id = params.get(mode === 'open' ? 'figure' : 'recreate')
  return id === null ? undefined : { mode, id }
}
// Keep reload in the workspace after a one-time entry action has been handled.
export function clearEntryLink() {
  const url = new URL(location.href)
  url.pathname = '/editor'
  if (url.hash.startsWith(sharedSourcePrefix)) url.hash = ''
  for (const key of ['editor', 'math', 'figure', 'recreate', 'new', 'library']) {
    if (url.searchParams.has(key)) url.searchParams.delete(key)
  }
  if (url.href !== location.href) history.replaceState(history.state, '', url)
}

export async function loadLibrary(): Promise<Entry[]> {
  const response = await fetch('/library/index.json')
  if (!response.ok) throw Error('기출 목록을 불러올 수 없습니다.')
  return response.json()
}
