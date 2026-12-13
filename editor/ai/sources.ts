import { presets } from '../../src/assistant/native'
import type { PresetFactory } from '../../src/assistant/patch'
import { devicePieces, glassPieces, isPiece, pieceTitle } from '../../src/piece-compose'
import { describe } from '../../src/assistant/engine'
import type { ReferenceInput } from '../../src/assistant/protocol'
import { referenceIndex, requestedTypes } from '../../src/assistant/references'
import { assertFigureSchema } from '../../src/validate'
import { caption, type Entry } from '../Library'
import type { ReferenceImage } from '../Reference'
import { createObject, type ObjectKind } from '../objects'
import type { Document } from '../model'
import { figureFormats } from '../science-catalog'
import { sampleImage } from './proof'

const catalog = new WeakMap<Entry[], ReturnType<typeof referenceIndex<Entry>>>()
export function searchReferences(rows: Entry[]) {
  let search = catalog.get(rows)
  if (!search) {
    search = referenceIndex(rows)
    catalog.set(rows, search)
  }
  return search
}
export function relevant(
  rows: Entry[],
  task: string,
  doc: Document,
  amount: number,
  pins: string[],
  exclude: string[],
) {
  const direct = pins.flatMap((id) => rows.find((v) => v.id === id) ?? []).slice(0, 3)
  if (!amount) return direct
  const found = searchReferences(rows)(task, 20, figureFormats(doc.marks ?? []))
  const hits = found.filter((q) => !exclude.includes(q.item.id) && !pins.includes(q.item.id))
  const chosen = direct.slice()
  const exact = hits.some((h) => h.reason === '지정한 기출')
  const target = Math.max(direct.length, Math.min(3, amount))
  for (const h of hits) {
    if (chosen.length >= target) break
    if (exact && h.reason !== '지정한 기출') continue
    if (h.score < Math.max(6, (hits[0]?.score ?? 0) * 0.29)) continue
    chosen.push(h.item)
  }
  return chosen
}
const pieces = [...devicePieces, ...glassPieces]
const kit =
  'Additional preset keys (individual equipment): ' + pieces.map((k) => k + ' · ' + pieceTitle(k)).join(', ')
export function factory(size: { width: number; height: number }): PresetFactory {
  return (kind, at, page) => {
    if (!Object.hasOwn(presets, kind) && !isPiece(kind)) return
    return createObject(kind as ObjectKind, page ?? size, 0, at)
  }
}
export function guidance(task: string, doc: Document, rows: Entry[], size: { width: number; height: number }) {
  const candidates = [
    ...new Set([
      ...requestedTypes(task),
      ...pieces.filter((k) => task.includes(pieceTitle(k))),
      ...figureFormats(doc.marks ?? []),
      ...rows.flatMap((e) => e.formats ?? []),
    ]),
  ]
  const samples = new Set<string>()
  let text = kit + '\n'
  const build = factory(size)
  for (const kind of candidates) {
    if (samples.size >= 4) break
    const key = (kind === 'geographic' ? 'worldMap' : kind) as ObjectKind
    const sample = build(key)
    if (!sample) continue
    const data = key + ' → ' + JSON.stringify(sample)
    if (data.length + text.length > 22000) continue
    text += data + '\n'
    samples.add(kind)
  }
  return text
}
export async function prepareExamples(rows: Entry[], signal: AbortSignal, reference?: ReferenceImage) {
  const editable = new Map<string, Document>()
  const examples: ReferenceInput[] = []
  const missing: string[] = []
  if (reference)
    examples.push({
      title: '사용자가 직접 선택한 원본 이미지',
      id: 'user-original',
      image: await sampleImage(reference.src, signal, 950),
    })
  const data = await Promise.all(
    rows.map(async (item) => {
      const filename = '/library/' + encodeURIComponent(item.id)
      const result: ReferenceInput = {
        id: item.id,
        title: (caption(item) + ' · ' + item.sub + ' · ' + (item.evidence ?? '')).slice(0, 440),
      }
      if (item.editable) {
        try {
          const res = await fetch(filename + '.json', { signal })
          if (!res.ok) throw Error()
          const doc = assertFigureSchema(await res.json())
          editable.set(item.id, doc)
          result.spec = describe(doc, {}, 15500)
        } catch {
          signal.throwIfAborted()
        }
      }
      try {
        result.image = await sampleImage(filename + '.png', signal)
      } catch {
        signal.throwIfAborted()
      }
      return result
    }),
  )
  for (const item of data)
    if (item.spec || item.image) examples.push(item)
    else missing.push(item.id)
  return { examples, editable, missing }
}
