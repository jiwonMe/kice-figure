import { t } from '../../src/i18n/index'
import { useEffect, useState } from 'react'
import { assertFigureSchema } from '../../src/validate'
import { cropElement, elementDraft, type ElementSpec } from '../../src/workspace/layer-element'
import type { Document } from '../model'
import { draw, drawingElement, exportSVG } from '../render'
import { layerBounds, measureClippedArt } from '../canvas/SelectionOverlay'
import { localFigures, unique } from '../workspace/local-figures'

export type ElementInfo = {
  id: string
  revision: string
  title: string
  timestamp: number
  preview: Blob
  width: number
  height: number
}
export type SaveRequest = { doc: Document; ids: string[]; hidden: Set<string>; title: string }
export type PlaceSaved = (info: ElementInfo, point?: { x: number; y: number }) => void
const transaction = localFigures('kice-figure-elements')
const changed = 'figure-elements-changed'
export const elementGroup = t('내 요소')
export const elementMime = 'application/x-figure-element'
let dragged: ElementInfo | undefined
export function dragElement(entry?: ElementInfo) {
  dragged = entry
}
export const draggingElement = (data: DataTransfer) => (data.types.includes(elementMime) ? dragged : undefined)

export async function prepareElement({ doc, ids, hidden }: SaveRequest) {
  const draft = elementDraft(doc, ids, hidden)
  // Measure the isolated selection, so nested transforms and data dependencies
  // are resolved independently of the zoom or placement in the source tab.
  const visual = await draw(draft)
  const svg = drawingElement(visual.svg, new Set())
  svg.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;top:0;left:0'
  svg.setAttribute('aria-hidden', 'true')
  document.body.appendChild(svg)
  let box
  try {
    measureClippedArt(svg, () => {
      box = layerBounds(draft, svg, 1).get('0')
    })
  } finally {
    svg.remove()
  }
  if (!box) throw Error(t('보이는 레이어를 선택해 주세요.'))
  const figure = cropElement(draft, box)
  const preview = new Blob([exportSVG(await draw(figure), new Set())], { type: 'image/svg+xml' })
  return { figure, preview }
}
export async function addElement(title: string, data: Awaited<ReturnType<typeof prepareElement>>) {
  const meta: ElementInfo = {
    id: unique(),
    revision: unique(),
    title,
    preview: data.preview,
    timestamp: Date.now(),
    width: data.figure.page.width,
    height: data.figure.page.height,
  }
  await transaction<void>(true, (index, bodies) => {
    index.add(meta)
    bodies.add(data.figure, meta.id)
  })
  window.dispatchEvent(new Event(changed))
  return meta
}
export async function loadElement(info: ElementInfo): Promise<ElementSpec> {
  const raw = await transaction<unknown>(false, (_, bodies, done) => {
    const req = bodies.get(info.id)
    req.onsuccess = () => done(req.result)
  })
  if (!raw) throw Error(t('이 요소가 삭제되었습니다. 내 요소 목록을 다시 열어 주세요.'))
  const doc = assertFigureSchema(raw)
  if (!doc.page || doc.marks?.length !== 1) throw Error(t('저장된 요소를 읽을 수 없습니다.'))
  // The shelf name also identifies new layers. Original canvas instances
  // stay independent when the user renames or removes a saved element.
  const layer = doc.marks[0]
  if (layer.type !== 'plotSeries') layer.name = info.title
  return { ...doc, page: doc.page }
}
export async function updateElement(info: ElementInfo, title: string | null) {
  const ok = await transaction<boolean>(true, (index, bodies, done) => {
    const req = index.get(info.id)
    req.onsuccess = () => {
      if (req.result?.revision !== info.revision) return done(false)
      if (title === null) {
        index.delete(info.id)
        bodies.delete(info.id)
      } else index.put({ ...info, title, revision: unique(), timestamp: Date.now() })
      done(true)
    }
  })
  window.dispatchEvent(new Event(changed))
  if (!ok) throw Error(t('다른 창에서 목록이 변경되었습니다. 목록을 다시 확인하세요.'))
}

export function useElements(query: string, group: string) {
  const [list, set] = useState<ElementInfo[]>([])
  const [error, fail] = useState(false)
  useEffect(() => {
    let version = 0
    const refresh = async () => {
      const key = ++version
      try {
        const result = await transaction<ElementInfo[]>(false, (index, _, done) => {
          const req = index.getAll()
          req.onsuccess = () => done(req.result)
        })
        if (key !== version) return
        set(result.sort((a, b) => b.timestamp - a.timestamp))
        fail(false)
      } catch {
        if (key === version) fail(true)
      }
    }
    void refresh()
    window.addEventListener(changed, refresh)
    window.addEventListener('focus', refresh)
    return () => {
      version++
      window.removeEventListener(changed, refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  const key = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s/g, '')
  const results =
    !group || group === elementGroup ? list.filter((v) => key(elementGroup + v.title).includes(key(query))) : []
  return { list, results, error }
}
