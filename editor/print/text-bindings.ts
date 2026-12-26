import { splitAccessPath } from 'vega'
import { structureLayout } from '../../src/chemistry/chemistry-geometry'
import { cladeLayout } from '../../src/biology/living-geometry'
import type { CladogramMark } from '../../src/biology/living-types'
import type { MoleculeMark } from '../../src/chemistry/chemistry-types'
import { defaultLabelText, textAlignmentMode, type TextAlignmentMode, type TextSources } from '../../src/print/text-source'
import { at, lookup, markPath, node, type Document, type Path, type RecordNode } from '../model'

export type LabelBinding = {
  path: Path
  id: string
  value: string
  outlined?: boolean
  alignment?: TextAlignmentMode
  // The SVG may already have replaced the base font with a numeric or math face.
  textStyle?: { font: string; lineHeight: number; align?: 'left' | 'center' | 'right' }
}
export type LabelMap = { labels: LabelBinding[]; groups: (number | undefined)[][] }
type Scene = { name?: string; marktype?: string; items: RecordNode[] }

const direct = (m: RecordNode, key: string): Path | undefined => {
  const v = m[key]
  if (
    typeof v === 'string' ||
    typeof v === 'number' ||
    (Array.isArray(v) && v.every((t) => typeof t === 'string'))
  )
    return [key]
  if (v && typeof v === 'object' && 'value' in v && typeof v.value === 'string') return [key, 'value']
}

/** Text in the live scene may come from a data field. Only edit a literal source row.
 * Keep expressions, transformed values, keys, and generated measures intact. */
function rowPath(doc: Document, id: string, mark: RecordNode, row: number, field?: string): Path | undefined {
  if (!field || !mark.from?.data || mark.from.transform || mark.transform || mark.sort) return
  const dataset = lookup(doc, id, 'data', mark.from.data)
  if (!dataset) return
  const data = at(doc, dataset)
  if (data.transform?.length || !Array.isArray(data.values) || row < 0 || !data.values[row]) return
  const path = [...dataset, 'values', row]
  let value = data.values[row]
  for (const key of splitAccessPath(field)) {
    if (value == null || !Object.hasOwn(value, key)) return
    path.push(Array.isArray(value) ? Number(key) : key)
    value = value[key]
  }
  if (typeof value === 'number' || typeof value === 'string') return path
}

function axisEntry(doc: Document, id: string, m: RecordNode, index: number, value: unknown) {
  const key = lookup(doc, id, 'scales', m.scale ?? m.fillScale)
  const scale = key && at(doc, key)
  if (m.type === 'plotGuide' && Array.isArray(m.values)) {
    if (m.values[index] === value) return [...markPath(id), 'values', index]
    return
  }
  const implicit = m.type === 'plotGuide' ? m.values === 'domain' : !m.from
  const source = implicit
    ? scale?.domain
    : m.type === 'plotGuide'
      ? m.values
      : { data: m.from?.data, field: m.field ?? 'value' }
  if (!implicit && !source) return
  if (Array.isArray(source) && key) {
    if (typeof value === 'string' && source[index] === value) return [...key, 'domain', index]
    return
  }
  if (!source?.field || !source.data || typeof value !== 'string') return
  const p = lookup(doc, id, 'data', source.data)
  const values = p && at(doc, p).values
  if (!Array.isArray(values)) return
  const path = splitAccessPath(source.field)
  const row = values.findIndex((row) => (at(row, path) as unknown) === value)
  if (row < 0 || values.some((r, j) => j !== row && (at(r, path) as unknown) === value)) return
  return rowPath(doc, id, { from: { data: source.data } }, row, source.field)
}

function tableCells(scene: Scene, mark: RecordNode) {
  // Fixed table cells are emitted in row order, before font-specific text
  // layers. Their coordinates survive line wrapping, fitting and merged cells.
  const contents = scene.items[0]?.items
  const layer = mark.tear ? contents?.find((s: Scene) => s.marktype === 'group')?.items[0]?.items : contents
  const boxes = layer?.find((s: Scene) => s.marktype === 'rect') as Scene | undefined
  const locations = new Map<string, Path>()
  let i = 0
  for (const [r, row] of (mark.rows ?? []).entries())
    for (const [c, cell] of row.cells.entries()) {
      const datum = boxes?.items[i++]?.datum
      if (!datum || cell?.diagonal || cell?.fraction || cell?.justify) continue
      locations.set([datum.x, datum.y].join(), [
        'rows',
        r,
        'cells',
        c,
        ...(typeof cell === 'object' ? ['text'] : []),
      ])
    }
  return locations
}

function nativeText(doc: Document, id: string, m: RecordNode, index: number) {
  const phase = m.encode?.update?.text !== undefined ? 'update' : 'enter'
  const v = m.encode?.[phase]?.text
  if (!v || typeof v !== 'object' || Array.isArray(v) || v.scale) return
  if (Object.hasOwn(v, 'value')) return [...markPath(id), 'encode', phase, 'text', 'value']
  if (typeof v.field === 'string') return rowPath(doc, id, m, index, v.field)
}

function atomPath(m: MoleculeMark, branch: number, index: number) {
  const panel = 'structures' in m
  const structure = panel ? m.structures[branch] : m
  const atom = structure && structureLayout(m, structure).atoms[index]
  if (!atom) return
  const path: Path = [...(panel ? ['structures', branch] : []), 'chain', atom.i]
  if (atom.branch) path.push(atom.branch)
  if (typeof at(m, path) !== 'string') path.push('symbol')
  return path
}

export function labelRecorder(doc: Document, origins: TextSources) {
  const labels: LabelBinding[] = [],
    groups: LabelMap['groups'] = []
  const keys = new Map<string, number>()
  function keyOf(path: Path, id: string, fallback: string) {
    const raw: unknown = at(doc, path)
    const text =
      raw === undefined
        ? (defaultLabelText(path) ?? fallback)
        : Array.isArray(raw)
          ? raw.join('\n')
          : typeof raw === 'string' || typeof raw === 'number'
            ? String(raw)
            : undefined
    if (text === undefined) return
    const signature = JSON.stringify([id, path])
    const known = keys.get(signature)
    if (known !== undefined) return known
    keys.set(signature, labels.length)
    return labels.push({ id, path, value: text, ...(defaultLabelText(path) !== undefined && { outlined: true }), alignment: textAlignmentMode(path) }) - 1
  }

  function attach(root: Scene, id: string, lowered: string) {
    const m = node(doc, id),
      base = markPath(id)
    const cells = m.type === 'table' ? tableCells(root, m) : undefined
    const tips = m.type === 'cladogram' ? cladeLayout(m as CladogramMark).tips : undefined
    function pathFor(item: RecordNode, i: number, branch: number, kind?: string): Path | undefined {
      const datum = item.datum?.datum ?? item.datum
      if (m.type === 'text') return nativeText(doc, id, m, i)
      if (m.type === 'plotGuide' || m.type === 'swatchLegend')
        return axisEntry(doc, id, m, i, m.type === 'plotGuide' ? datum?.value : item.text)
      let tail: Path | undefined
      if (m.type === 'verticalText' && !item.angle) tail = ['text']
      if (m.type === 'table') {
        if (datum?.row != null && datum.column != null)
          return rowPath(doc, id, m, datum.row - 1, m.columns?.[datum.column]?.field)
        if (datum?.x != null) tail = cells?.get([datum.x, datum.y].join())
        else if (m.caption && m.caption.text === item.text) tail = ['caption', 'text']
      }
      if (m.type === 'cladogram' && tips?.[i] && datum?.label != null)
        tail = ['tree', ...tips[i].path]
      if (m.type === 'molecule' && datum?.symbol != null) tail = atomPath(m as MoleculeMark, branch, i)
      if (m.type === 'molecule' && m.structures?.[branch] && m.captions && /^\(.+\)$/.test(item.text))
        tail = ['structures', branch, 'caption', 'text']
      if (m.type === 'sarcomere' && datum?.text != null) {
        if (item.datum?.datum) tail = m.endLabels ? ['endLabels', i] : undefined
        else if (!i) tail = ['spanLabel']
        else if (m.regionLabels) tail = ['regionLabels', datum.regionIndex ?? i - 1]
      }
      if (m.type === 'fraction' && kind === 'text') {
        const k = branch === 0 ? 'numerator' : 'denominator'
        tail = direct(m, k)
      }
      return tail && [...base, ...tail]
    }
    function visit(scene: Scene, key: string, branch = 0) {
      const source = origins.get(key)
      if (source || scene.marktype === 'text') {
        const ids = scene.items.map((item, i) => {
          if (item.opacity === 0 || item.fillOpacity === 0) return
          const path = source ?? origins.get(key + ':' + i) ?? pathFor(item, i, branch, scene.marktype)
          const index = path && keyOf(path, id, String(item.text ?? ''))
          if (index !== undefined && scene.marktype === 'text') {
            labels[index].textStyle ??= {
              font: item.font ?? 'sans-serif',
              lineHeight: item.lineHeight ?? (item.fontSize ?? 11) + 2,
              align: item.align,
            }
          }
          return index
        })
        if (ids.some((v) => v !== undefined)) {
          const group = groups.push(ids) - 1
          scene.name = ((scene.name ?? '') + ' kice-text-' + group).trim()
        }
      }
      if (scene.marktype === 'group')
        for (const child of scene.items)
          child.items?.forEach((entry: Scene, i: number) =>
            visit(
              entry,
              key + '.' + i,
              (m.type === 'fraction' ? key === lowered + '.0' : key === lowered) ? i : branch,
            ),
          )
    }
    visit(root, lowered)
  }
  return { attach, bindings: { labels, groups } }
}

/** Strip temporary class names even when building a clean export. */
export function textElements(wrapper: HTMLElement, map?: LabelMap) {
  for (const el of wrapper.querySelectorAll<SVGGElement>('g[class*="kice-text-"]')) {
    const tag = Array.from(el.classList).find((c) => /^kice-text-\d+$/.test(c))
    if (!tag) continue
    el.classList.remove(tag)
    const ids = map?.groups[Number(tag.slice(10))]
    if (!ids) continue
    Array.from(el.children).forEach((item, i) => {
      const key = ids[i]
      if (key === undefined) return
      // Vega represents multiline native text with a wrapper and one child per line.
      if (item.tagName === 'g' && item.querySelector('text')) {
        item.querySelectorAll('text').forEach((t) => t.setAttribute('data-label-index', String(key)))
      } else item.setAttribute('data-label-index', String(key))
    })
  }
}
