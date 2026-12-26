import { t as tr } from '../../src/i18n/index'
import { toolGuide } from '../../src/assistant/creation'
import { hyperwarGuide, hyperwarId } from '../../src/assistant/territories'
import { availableTerrain, terrainFactory } from '../../src/assistant/terrain'
import { createConstruction, relatedConstruction } from '../../src/assistant/constructions'
import { mapSearchQuery } from '../../src/assistant/world-context'
import { mapGuidance } from '../../src/assistant/geography'
import { operationGuide } from '../../src/assistant/guide'
import type { EditScope } from '../../src/assistant/patch'
import type { StageName } from '../../src/assistant/protocol'
import { presets, relatedPresets } from '../../src/assistant/native'
import type { PresetFactory } from '../../src/assistant/patch'
import { devicePieces, glassPieces, isPiece, pieceTitle } from '../../src/apparatus/piece-compose'
import { describe } from '../../src/assistant/engine'
import type { ReferenceInput } from '../../src/assistant/protocol'
import {
  directEdit,
  chooseReferences,
  referenceIndex,
  requestedTypes,
  type Lookup,
  type Example,
} from '../../src/assistant/references'
import { assertFigureSchema } from '../../src/validate'
import { caption, type Entry } from '../assets/library-data'
import type { ReferenceImage } from '../assets/Reference'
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
export type Source = Example<Entry>
export function relevant(
  rows: Entry[],
  task: string,
  doc: Document,
  amount: number,
  pins: string[],
  exclude: string[],
  lookup?: Lookup,
) {
  return chooseReferences(
    rows,
    searchReferences(rows),
    mapSearchQuery(task),
    figureFormats(doc.marks ?? []),
    amount,
    pins,
    exclude,
    lookup,
  )
}
const pieces = [...devicePieces, ...glassPieces]
const kit =
  'Additional preset keys (individual equipment): ' + pieces.map((k) => k + ' · ' + pieceTitle(k)).join(', ')
export function factory(size: { width: number; height: number }, bases?: Map<string, Document>): PresetFactory {
  return terrainFactory((kind, at, page) => {
    if (kind.startsWith('math.')) return createConstruction(kind, at, page ?? size)
    if (!Object.hasOwn(presets, kind) && !isPiece(kind)) return
    return createObject(kind as ObjectKind, page ?? size, 0, at)
  }, bases)
}
export function guidance(
  task: string,
  doc: Document,
  rows: Entry[],
  size: { width: number; height: number },
  scope: EditScope,
  stage: StageName,
  focus?: string,
  bases?: Map<string, Document>,
) {
  const existing = !!doc.marks?.length
  const creative = !existing && !scope.selected?.length && stage !== 'review' ? scope.creation : undefined
  const instructions = creative?.tools.length ? toolGuide(creative) : ''
  if (creative?.exclusive) return instructions
  if (creative) bases = undefined
  if (!existing && !scope.selected?.length && stage !== 'review' && bases?.has(hyperwarId)) return hyperwarGuide()
  const edit = stage === 'review' || !!scope.selected?.length || (existing && directEdit(task))
  const create = factory(size, bases)
  const terrain = edit ? [] : availableTerrain(task, bases)
  const geography = terrain.length ? undefined : mapGuidance(task, doc, scope, create, edit)
  const construction = relatedConstruction(task)
  const primary = [
    ...terrain.map((t) => t.key),
    ...(construction ? [construction] : []),
    ...(geography ? [geography.type] : []),
    ...relatedPresets(task),
    ...pieces.filter((k) => task.includes(pieceTitle(k)) || task.includes(k)),
    ...requestedTypes(task),
  ]
  const candidates = edit
    ? []
    : [
        ...new Set(
          primary.length
            ? primary
            : [...rows.flatMap((e) => e.formats?.slice(0, 1) ?? []), ...figureFormats(doc.marks ?? [])],
        ),
      ]
  const current = operationGuide({
    doc,
    scope,
    task,
    focus,
    bases,
    review: stage === 'review',
    create,
    geography,
    presets: candidates.map((kind) =>
      kind === 'mathDiagram' ? 'mathAxes' : kind === 'geographic' ? (geography?.type ?? 'worldMap') : kind,
    ),
  })
  const guide =
    current + (edit || current.includes('KICEDraw.') || current.includes('probabilityKit') ? '' : '\n' + kit)
  if (!instructions) return guide
  return (
    instructions +
    '\n' +
    guide
      .split('\n')
      .reduce(
        (out, line) => (out.length + line.length + instructions.length < 23970 ? out + line + '\n' : out),
        '',
      )
  )
}
export async function prepareExamples(rows: Source[], signal: AbortSignal, reference?: ReferenceImage) {
  const editable = new Map<string, Document>()
  const examples: ReferenceInput[] = []
  const missing: string[] = []
  if (reference)
    examples.push({
      title: tr('사용자가 직접 선택한 원본 이미지'),
      id: 'user-original',
      image: await sampleImage(reference.src, signal, 950),
    })
  const data = await Promise.all(
    rows.map(async (item) => {
      const filename = '/library/' + encodeURIComponent(item.id)
      const result: ReferenceInput = {
        id: item.id,
        title: (
          (item.via ? item.via + ' · ' : '') +
          caption(item) +
          ' · ' +
          item.sub +
          ' · ' +
          (item.evidence ?? '')
        ).slice(0, 440),
      }
      if (item.editable) {
        try {
          const res = await fetch(filename + '.json', { signal })
          if (!res.ok) throw Error()
          const doc = assertFigureSchema(await res.json())
          editable.set(item.id, doc)
          result.spec = describe(doc, {}, item === rows[0] ? 6500 : 2300)
        } catch {
          signal.throwIfAborted()
        }
      }
      try {
        if (!item.duplicateImage) result.image = await sampleImage(filename + '.png', signal)
      } catch {
        signal.throwIfAborted()
      }
      return result
    }),
  )
  for (const item of data)
    if (item.spec || item.image || rows.some((v) => v.id === item.id && v.duplicateImage)) examples.push(item)
    else missing.push(item.id)
  return { examples, editable, missing }
}
