import { t as tr } from '../../src/i18n/index'
import { patchStop } from '../../src/diagrams/route-strip/edit'
import type { RouteStripMark } from '../../src/diagrams/route-strip/types'
import { gridTextPath } from '../maps/grid/grid-text'
import type {GridMapMark} from '../../src/maps/grid/types'
import {paintCells,pasteCells} from '../../src/maps/grid/edit'
import { formatCardText } from '../../src/diagrams/card-text'
import { renameSeries } from '../../src/maps/pie-edit'
import type { MapObject } from '../../src/maps/map-places'
import { formatSelection, nextOperand, type LabelStyle } from '../../src/print/label-format'
import type { Alignment } from './LabelAlignment'
import { LabelToolbar } from './LabelToolbar'
import { glyphLayout, InlineGlyphs, liveGlyphs } from './InlineGlyphs'
import { replaceSets } from '../../src/diagrams/venn-edit'
import type { SetDiagramMark } from '../../src/types'
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { assertFigureSchema } from '../../src/validate'
import { setRadarValue } from '../../src/charts/radar-data'
import type { RadarChartMark } from '../../src/charts/radar-types'
import { setComboValue } from '../../src/charts/combo-edit'
import type { ComboChartMark } from '../../src/charts/combo-types'
import { displayShare, setPercent } from '../../src/charts/column-share'
import { columnLayout } from '../../src/charts/column-geometry'
import { setColumnValue } from '../../src/charts/column-edit'
import type { ColumnChartMark } from '../../src/charts/column-types'
import { apply, at, markPath, node, type Change, type Document, type Update } from '../model'
import type { LabelBinding, LabelMap } from './text-bindings'
import './inline-text.css'

export type TextHit = {
  key: number
  binding: LabelBinding
  source: SVGSVGElement
  target: SVGGraphicsElement
  cell?: { x: number; y: number; fs: number; height?: number; lineHeight: number; width: number; ratio: number }
  seed?: string
}

function shown(element: SVGElement) {
  return (
    !element.closest('[display="none"],[visibility="hidden"],[opacity="0"],[data-locked]') &&
    element.getClientRects().length > 0
  )
}
// Outlined math and original print labels may span multiple paths. Keep
// the full hit region separate from the line height of the text editor.
function outlinedText(svg: SVGSVGElement, bindings: LabelMap, key: number): TextHit | undefined {
  const binding = bindings.labels[key]
  if (!binding?.outlined) return
  const elements = Array.from(svg.querySelectorAll<SVGGraphicsElement>('path[data-label-index="' + key + '"]')).filter(shown)
  if (!elements.length) return
  const boxes = elements.map(e => e.getBoundingClientRect())
  const left = Math.min(...boxes.map(b => b.left)), right = Math.max(...boxes.map(b => b.right))
  const top = Math.min(...boxes.map(b => b.top)), bottom = Math.max(...boxes.map(b => b.bottom))
  const frame = svg.getBoundingClientRect()
  const lines = binding.value.split(/\r?\n/).length
  const height = bottom - top
  const fs = Math.max(12, Math.min(26, height / lines * .8))
  return {key, binding, source: svg, target: elements[0], cell:{
    x: (left+right)/2-frame.left, y: (top+bottom)/2-frame.top, fs, ratio: .5,
    width: right-left, height: Math.max(fs*1.2, height), lineHeight: Math.max(fs*1.2, height / lines),
  }}
}
export function textAt(
  svg: SVGSVGElement,
  bindings: LabelMap | undefined,
  x: number,
  y: number,
): TextHit | undefined {
  if (!bindings?.labels.length) return
  // A selected object's handles sit above the original type. Test through
  // those handles, keeping the underlying text in SVG paint order.
  for (const el of document.elementsFromPoint(x, y)) {
    if (!svg.contains(el) || el.closest('[data-locked]')) continue
    const raw = el.closest('[data-label-index]')?.getAttribute('data-label-index')
    if (raw == null || !bindings.labels[+raw]) continue
    const t =
      el.closest('text') ?? svg.querySelector<SVGTextElement>('text[data-label-index="' + Number(raw) + '"]')
    if (t) return { key: +raw, binding: bindings.labels[+raw], source: svg, target: t }
  }
  const frame = svg.getBoundingClientRect()
  for (let i=bindings.labels.length-1; i>=0; i--) {
    const hit = outlinedText(svg,bindings,i)
    const c = hit?.cell
    if (c && Math.abs(x-frame.left-c.x)<=c.width/2+3 && Math.abs(y-frame.top-c.y)<=(c.height ?? c.lineHeight)/2+3) return hit
  }
  // Vega may disable pointer events for a non-interactive print group.
  const texts = svg.querySelectorAll<SVGTextElement>('text[data-label-index]')
  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i],
      box = t.getBoundingClientRect()
    if (x < box.left - 2 || x > box.right + 2 || y < box.top - 2 || y > box.bottom + 2 || !shown(t)) continue
    const transform = t.getScreenCTM()
    if (!transform) continue
    const p = new DOMPoint(x, y).matrixTransform(transform.inverse()),
      bounds = t.getBBox()
    if (
      p.x < bounds.x - 2 ||
      p.x > bounds.x + bounds.width + 2 ||
      p.y < bounds.y - 2 ||
      p.y > bounds.y + bounds.height + 2
    )
      continue
    const key = Number(t.dataset.labelIndex)
    if (bindings.labels[key]) return { key, binding: bindings.labels[key], source: svg, target: t }
  }
}

export function textOfLayer(
  svg: SVGSVGElement,
  bindings: LabelMap | undefined,
  id: string,
  flowIndex?: number,
  address?: string,
) {
  if (!bindings) return
  const key = bindings.labels.findIndex(
    (q) =>
      q.id === id &&
      (!address || JSON.stringify(q.path) === address) &&
      (flowIndex === undefined ||
        (q.path.at(-4) === 'nodes' && q.path.at(-3) === flowIndex && q.path.at(-2) === 'label')),
  )
  if (key < 0) return
  const target = svg.querySelector<SVGTextElement>('text[data-label-index="' + key + '"]')
  if (target && shown(target)) return { key, binding: bindings.labels[key], source: svg, target }
  return outlinedText(svg,bindings,key)
}

function dimensions(hit: TextHit, doc: Document) {
  const { key, binding, source, target } = hit
  const fragments = Array.from(
    source.querySelectorAll<SVGGraphicsElement>('[data-label-index="' + key + '"]'),
  ).filter(shown)
  const owner = at(doc, binding.path.slice(0, -1))
  const vertical = owner?.type === 'verticalText' && binding.path.at(-1) === 'text'
  const block = binding.alignment === 'block'
  const live = glyphLayout(hit, doc, fragments)
  if (live) return live
  const svg = source.getBoundingClientRect(),
    t = target.getScreenCTM()!
  if (hit.cell) {
    const c = hit.cell
    const style = getComputedStyle(target)
    return {
      fragments,
      glyphs: undefined,
      x: c.x,
      y: c.y,
      fs: c.fs,
      stretch: 1,
      ratio: c.ratio,
      angle: 0,
      lineHeight: c.lineHeight,
      minWidth: c.width,
      vertical: false,
      height: c.height ?? c.lineHeight,
      spacing: 0,
      wordGap: 0,
      family: style.fontFamily,
      fontWeight: style.fontWeight,
      fontStyle: style.fontStyle,
      fill: '#111',
    }
  }
  const angle = Math.atan2(t.b, t.a),
    scale = Math.hypot(t.c, t.d)
  const u = Math.cos(angle),
    v = Math.sin(angle)
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  const text = fragments.filter((q) => q.tagName === 'text')
  for (const item of text) {
    const r = item.getBBox(),
      m = item.getScreenCTM()!
    for (const a of [r.x, r.x + r.width])
      for (const b of [r.y, r.y + r.height]) {
        const p = new DOMPoint(a, b).matrixTransform(m)
        const x = p.x - svg.left,
          y = p.y - svg.top
        const dx = u * x + v * y,
          dy = -v * x + u * y
        left = Math.min(left, dx)
        right = Math.max(right, dx)
        top = Math.min(top, dy)
        bottom = Math.max(bottom, dy)
      }
  }
  const style = getComputedStyle(text[0] ?? target)
  const align = binding.textStyle?.align
  let anchor = 'middle'
  if (!block && (text.length === 1 || binding.alignment === 'anchor' || binding.path.at(-1) === 'value')) {
    // Positioning script runs turns every SVG fragment into a start-anchored
    // text. Keep the alignment of the authored label in source-edit mode.
    anchor = align && text.length > 1 ? {left: 'start', right: 'end', center: 'middle'}[align] : style.textAnchor
  }
  const ratio = anchor === 'start' ? 0 : anchor === 'end' ? 1 : 0.5
  const fs = Math.max(12, parseFloat(style.fontSize) * scale)
  const w = block && owner?.box?.width ? owner.box.width * scale : 0
  const inside = w - Math.min(w * 0.24, fs * 0.9)
  const cx =
      inside && owner?.align === 'left'
        ? left + inside / 2
        : inside && owner?.align === 'right'
          ? right - inside / 2
          : left + ratio * (right - left),
    cy = (top + bottom) / 2
  const leading = Number(owner?.leading ?? owner?.lineHeight)
  return {
    fragments,
    glyphs: undefined,
    x: cx * u - (vertical ? top : cy) * v,
    y: cx * v + (vertical ? top : cy) * u,
    vertical,
    height: bottom - top,
    spacing: vertical ? Math.max(-fs * 0.3, (owner?.lineHeight ?? owner?.fontSize ?? 16) * scale - fs) : 0,
    wordGap: vertical ? (owner?.wordGap ?? (owner?.fontSize ?? 16) / 3) * scale : 0,
    angle,
    ratio,
    fs,
    stretch: Math.hypot(t.a, t.b) / scale,
    minWidth: Math.max(inside, right - left),
    family: style.fontFamily,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    fill: style.fill,
    lineHeight: leading > 0 ? Math.max(fs, leading * scale) : fs * 1.24,
  }
}

function edits(doc: Document, { id, path }: LabelBinding, raw: string) {
  const original: unknown = at(doc, path)
  const value = Array.isArray(original)
    ? raw.split('\n')
    : typeof original === 'number' && raw.trim() !== '' && Number.isFinite(Number(raw))
      ? Number(raw)
      : raw
  const changes: Change[] = [[path, value]]
  const m = node(doc, id)
  if (m.type==='routeStrip' && path.at(-2)==='distance' && path.at(-4)==='stops') {
    const strip=m as RouteStripMark, i=Number(path.at(-5)),j=Number(path.at(-3))
    const leg=strip.rows[i].stops[j].distance
    return [[markPath(id),patchStop(strip,i,j,{distance:raw?{...leg,text:raw}:undefined})]] as Change[]
  }
  if (m.type==='gridMap') {
    const cell=gridTextPath(path)
    if(cell){
      const grid=m as GridMapMark
      const next=/[\n\t]/.test(raw)?pasteCells(grid,cell,raw):paintCells(grid,[cell],{value: typeof value==='number'?value:raw})
      return [[markPath(id),next]] as Change[]
    }
  }
  if ((m.type === 'koreaMap' || m.type === 'worldMap') && path.at(-4) === 'pieStyle' && path.at(-3) === 'series') {
    return [[markPath(id), renameSeries(m as MapObject, Number(path.at(-2)), raw)]] as Change[]
  }
  if ((m.type === 'comboChart' || m.type === 'bubbleChart' || m.type === 'radarChart') && path.at(-2) === 'labels' && typeof path.at(-1) === 'string') {
    const target = path.slice(0, -1)
    return [[target, { ...at(doc, target), [String(path.at(-1))]: raw }]] as Change[]
  }
  if ((m.type === 'comboChart' || m.type === 'radarChart') && path.at(-2) === 'values') {
    const n = raw.trim() ? Number(raw.trim().replace(/^−/, '-')) : null
    if (n !== null && !Number.isFinite(n)) throw Error(tr('관측값에는 숫자 또는 빈칸을 입력하세요.'))
    const j = Number(path.at(-3)), i = Number(path.at(-1))
    const next = m.type === 'comboChart' ? setComboValue(m as ComboChartMark, j, i, n) : setRadarValue(m as RadarChartMark, j, i, n)
    return [[markPath(id), next]] as Change[]
  }
  if (m.type === 'columnChart' && !m.ticks && path.at(-4) === 'ticks') {
    const ticks = columnLayout(m as ColumnChartMark).ticks.map(({ t }, i) =>
      i === Number(path.at(-3)) ? { ...t, label: { ...t.label, text: raw } } : t,
    )
    return [[[...markPath(id), 'ticks'], ticks]] as Change[]
  }
  if (m.type === 'columnChart' && path.at(-3) === 'values' && path.at(-1) === 'value') {
    if (m.mode === 'percent') {
      const input = raw.trim().replace(/[%％]$/, '').trim()
      if (!input) throw Error(tr('구성비를 입력하세요.'))
      return [[markPath(id), setPercent(m as ColumnChartMark, Number(path.at(-4)), Number(path.at(-2)), Number(input))]] as Change[]
    }
    const n = Number(raw.trim().replace(/^−/, '-'))
    if (!raw.trim() || !Number.isFinite(n)) throw Error(tr('막대 값에는 숫자를 입력하세요.'))
    return [
      [markPath(id), setColumnValue(m as ColumnChartMark, Number(path.at(-4)), Number(path.at(-2)), n)],
    ] as Change[]
  }
  if (m.type === 'setDiagram' && path.at(-3) === 'sets' && path.at(-1) === 'name') {
    const mark = m as SetDiagramMark
    const sets = mark.sets.map((s, i) => (i === path.at(-2) ? { ...s, name: raw } : s))
    return [[markPath(id), replaceSets(mark, sets)]] as Change[]
  }
  if (path.at(-1) === 'value' && path.at(-2) === 'text' && raw.includes('\n') && !Array.isArray(original)) {
    const phase = path.slice(0, -2)
    if (!at(doc, phase).lineBreak) changes.push([[...phase, 'lineBreak'], { value: '\n' }])
  }
  return changes
}

export function InlineText({
  hit,
  doc,
  update,
  close,
  advance,
  tableKeys,
}: {
  hit: TextHit
  doc: Document
  update: Update
  close: () => void
  advance?: (reverse: boolean, applying: boolean) => void
  tableKeys?: { host?: HTMLElement | null; block: (extend: boolean) => void; fill?: (text: string) => void }
}) {
  function initialText(){
    const { id, path } = hit.binding
    const m = node(doc,id)
    if(m.type==='columnChart' && m.mode==='percent' && path.at(-3)==='values' && path.at(-1)==='value'){
      const bar=columnLayout(m as ColumnChartMark).groups[Number(path.at(-4))].bars[Number(path.at(-2))]
      return displayShare(bar.end-bar.start)
    }
    return hit.binding.value
  }
  const [originalText] = useState(initialText)
  const [value, change] = useState(hit.seed ?? originalText)
  const [error, warn] = useState('')
  const [symbols, toggle] = useState(false)
  const host = tableKeys?.host ?? hit.source.closest<HTMLElement>('.stage')!
  const { id, path } = hit.binding
  const owner = at(doc, path.slice(0, -1))
  const mark = node(doc, id)
  const math =
    mark.type !== 'examSpinner' &&
    ((mark.type === 'drawingGuide' && (path.includes('formula') || path.at(-1) === 'label')) ||
      (hit.binding.alignment === 'block' && path.at(-1) === 'text') ||
      (hit.binding.alignment === 'anchor' &&
        !owner?.angle &&
        !owner?.italic &&
        !owner?.stroke &&
        !owner?.align)) &&
    !owner?.haloWidth &&
    !owner?.fill &&
    !owner?.font
  const inlineTools =
    (mark.type === 'table' && path.includes('cells') && (path.at(-1) === 'text' || path.at(-2) === 'cells')) ||
    ((mark.type === 'examCard' || mark.type === 'newsClip') && path.at(-1) === 'text') ||
    (mark.type === 'examDialogue' && path.includes('turns') && path.at(-1) === 'text') ||
    ((mark.type === 'worldMap' || mark.type === 'koreaMap') && path.at(-1) === 'label' && !!owner?.card)
  const nativeFace = mark.font === 'kice:gothic-native' || mark.encode?.update?.font?.value === 'kice:gothic-native'
  const print =
    !nativeFace &&
    !!(doc.page || doc.typography) &&
    (hit.cell !== undefined ||
      /SM JGothic|SM JMyungJo|Latin Modern Math/.test(hit.target.getAttribute('font-family') ?? ''))
  const [layout, setLayout] = useState(() => dimensions(hit, doc))
  useLayoutEffect(() => {
    const svg = hit.source
    let bounds = svg.getBoundingClientRect()
    function measure() {
      if (hit.target.isConnected) setLayout(dimensions(hit, doc))
    }
    const resize = new ResizeObserver(() => {
      const next = svg.getBoundingClientRect()
      if (next.width === bounds.width && next.height === bounds.height) return
      bounds = next
      measure()
    })
    resize.observe(svg)
    document.fonts.addEventListener('loadingdone', measure)
    return () => {
      resize.disconnect()
      document.fonts.removeEventListener('loadingdone', measure)
    }
  }, [hit, doc])
  const native = path.at(-1) === 'value' && path.at(-2) === 'text' && node(doc, id).type === 'text'
  const block = hit.binding.alignment === 'block'
  const initial: Alignment | undefined = native
    ? layout.ratio === 0
      ? 'left'
      : layout.ratio === 1
        ? 'right'
        : 'center'
    : hit.binding.alignment
      ? (owner?.align ?? 'center')
      : undefined
  const [align, changeAlign] = useState<Alignment | undefined>(initial)
  const { glyphs } = layout
  const label = useMemo(() => glyphs && liveGlyphs(glyphs, value, align), [glyphs, value, align])
  const rows = value.split('\n').length
  const offset = glyphs && !glyphs.fixedFirst ? (glyphs.rows - rows) * layout.lineHeight / 2 : 0
  const center = glyphs
    ? glyphs.center + (layout.vertical ? -layout.fs / 2 : offset + (rows - 1) * layout.lineHeight / 2)
    : 0
  const ink = useRef<SVGGElement>(null)
  const field = useRef<HTMLTextAreaElement>(null),
    composing = useRef(false),
    done = useRef(false)
  const measure = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    // Rapid Tab input can replace the SVG while the next field is active.
    // Hide its new glyphs without moving the caret or disturbing composition.
    const fragments = hit.cell
      ? Array.from(hit.source.querySelectorAll<SVGGraphicsElement>('[data-label-index="' + hit.key + '"]'))
      : layout.fragments
    const restore = fragments.map((q) => q.style.visibility)
    for (const q of fragments) q.style.visibility = 'hidden'
    return () => fragments.forEach((q, i) => (q.style.visibility = restore[i]))
  }, [layout, hit.source, hit.key])
  useLayoutEffect(() => {
    const input = field.current!
    input.focus({ preventScroll: true })
    if (hit.seed !== undefined) input.setSelectionRange(hit.seed.length, hit.seed.length)
    else input.select()
  }, [])
  useLayoutEffect(() => {
    const input = field.current!,
      ruler = measure.current!
    if (layout.vertical) {
      input.style.height = Math.ceil(Math.max(ruler.offsetHeight + 6, layout.fs + 5)) + 'px'
      input.style.width = Math.ceil(Math.max(layout.lineHeight, ruler.offsetWidth + 3)) + 'px'
      return
    }
    const width = parseFloat(getComputedStyle(ruler).width)
    const printed = ink.current && glyphs ? ink.current.getBBox().width * glyphs.scaleX : 0
    const scale = printed && width ? printed / width : layout.stretch
    input.style.width = Math.max(width + 4, layout.minWidth / scale, layout.fs * 0.85) + 'px'
    input.style.height = layout.lineHeight * rows + 'px'
    input.style.transform = 'scaleX(' + scale + ')'
  }, [value, layout, label, rows, glyphs])
  function finish(save: boolean, move?: boolean) {
    if (done.current) return
    const applying = save && (value !== originalText || align !== initial)
    if (applying) {
      let changes: Change[]
      try {
        if (layout.vertical && !value.trim()) throw Error(tr('내용을 입력하세요.'))
        changes = value !== originalText ? edits(doc, hit.binding, value) : []
        if (align && align !== initial)
          changes.push(
            native
              ? [[...path.slice(0, -2), 'align'], { value: align }]
              : [[...path.slice(0, -1), 'align'], align],
          )
        assertFigureSchema(apply(doc, changes))
      } catch (e) {
        warn(
          e instanceof Error && /^(집합|막대 값|자료가)/.test(e.message)
            ? e.message
            : value.trim()
              ? tr('이 라벨의 입력 형식을 확인하세요.')
              : tr('비워 둘 수 없는 라벨입니다.'),
        )
        field.current?.focus({ preventScroll: true })
        return
      }
      update(changes)
    }
    done.current = true
    close()
    if (move !== undefined) advance?.(move, applying)
  }
  const range = (input: HTMLTextAreaElement) => ({ start: input.selectionStart, end: input.selectionEnd })
  function decorate(kind: 'blank' | 'underline') {
    if (composing.current || !field.current) return
    const input = field.current
    const result = formatCardText(input.value, input.selectionStart, input.selectionEnd, kind)
    input.value = result.text
    change(result.text)
    input.setSelectionRange(result.start, result.end)
    warn('')
    toggle(false)
  }
  function format(k: LabelStyle) {
    if (composing.current || !field.current) return
    const input = field.current
    const result = formatSelection(input.value, range(input), k)
    input.value = result.value
    change(result.value)
    input.setSelectionRange(result.start, result.end)
    warn('')
    toggle(false)
  }
  function put(s: string) {
    if (composing.current || !field.current) return
    const input = field.current
    input.setRangeText(s, input.selectionStart, input.selectionEnd, 'end')
    change(input.value)
    warn('')
    toggle(false)
  }
  function keyboard(e: KeyboardEvent<HTMLTextAreaElement>) {
    e.stopPropagation()
    if (composing.current || e.nativeEvent.isComposing || e.keyCode === 229) return
    if (tableKeys && e.key === 'F5' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault()
      finish(true)
      if (done.current) tableKeys.block(e.shiftKey)
      return
    }
    if (tableKeys?.fill && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      tableKeys.fill(value)
      finish(false)
      return
    }
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.code === 'KeyA') {
      e.preventDefault()
      e.currentTarget.select()
      return
    }
    if (align && (e.metaKey || e.ctrlKey) && e.altKey && ['KeyL', 'KeyT', 'KeyR'].includes(e.code)) {
      e.preventDefault()
      changeAlign(e.code === 'KeyL' ? 'left' : e.code === 'KeyR' ? 'right' : 'center')
      return
    }
    if (inlineTools && (e.metaKey || e.ctrlKey) && !e.altKey && e.code === 'KeyU') {
      e.preventDefault()
      decorate('underline')
      return
    }
    if (print && (e.metaKey || e.ctrlKey) && !e.altKey) {
      const action =
        e.code === 'KeyI' ? 'italic' : e.code === 'Comma' ? 'sub' : e.code === 'Period' ? 'sup' : undefined
      if (action) {
        e.preventDefault()
        format(action)
        return
      }
    }
    if (symbols && e.key === 'Escape') {
      e.preventDefault()
      toggle(false)
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      finish(false)
    }
    if (e.key === 'Enter' && (layout.vertical || !e.shiftKey || e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      finish(true)
    }
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault()
      const input = e.currentTarget
      const dest = math && nextOperand(input.value, range(input), e.shiftKey)
      if (dest) {
        input.setSelectionRange(dest.start, dest.end)
        return
      }
      if (advance) {
        finish(true, e.shiftKey)
        return
      }
      input.setRangeText('\t', input.selectionStart, input.selectionEnd, 'end')
      change(input.value)
    }
  }
  const q = layout
  const ratio = align && !block ? (align === 'left' ? 0 : align === 'right' ? 1 : 0.5) : q.ratio
  const editor = (
    <div
      className="inline-anchor"
      style={{ left: q.x, top: q.y, transform: 'rotate(' + q.angle + 'rad)' }}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
    >
      <div
        className="inline-field"
        style={{
          top: center,
          transform: q.vertical ? 'translateX(-50%)' : 'translate(' + -ratio * 100 + '%,-50%)',
          writingMode: q.vertical ? 'vertical-rl' : undefined,
          textOrientation: q.vertical ? 'upright' : undefined,
          wordSpacing: q.vertical ? q.wordGap - q.fs : undefined,
          letterSpacing: q.vertical ? q.spacing : label?.letterSpacing,
          fontFamily: label?.family ?? q.family,
          fontSize: q.fs,
          fontWeight: q.fontWeight,
          fontStyle: q.fontStyle,
          lineHeight: q.lineHeight + 'px',
          color: q.fill,
          textAlign: q.vertical
            ? 'start'
            : (align ?? (q.ratio === 0 ? 'left' : q.ratio === 1 ? 'right' : 'center')),
        }}
      >
        <span ref={measure} aria-hidden>
          {value + '\u200b'}
        </span>
        <textarea
          aria-label={tr('라벨 편집')}
          className={label ? 'inline-live' : undefined}
          ref={field}
          style={
            q.vertical
              ? { writingMode: 'vertical-rl', textOrientation: 'upright', wordSpacing: 'inherit' }
              : { transformOrigin: ratio * 100 + '% 50%' }
          }
          rows={1}
          wrap="off"
          spellCheck={false}
          value={value}
          aria-invalid={!!error}
          aria-describedby="inline-keys"
          onChange={(e) => {
            warn('')
            change(e.target.value)
          }}
          onKeyDown={keyboard}
          onBlur={() => finish(true)}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={(e) => {
            composing.current = false
            change(e.currentTarget.value)
          }}
        />
      </div>
      <LabelToolbar
        typography={doc.typography}
        decorate={inlineTools ? decorate : undefined}
        table={mark.type === 'table'}
        {...{ host, field, value, math, print, format, put, finish, symbols, toggle, align, changeAlign }}
      />
      <div
        id="inline-keys"
        className={error ? 'inline-tip invalid' : 'inline-tip'}
        role={error ? 'alert' : undefined}
        style={{
          top: q.vertical
            ? Math.max(q.fs * 1.1, q.height, (value.length + 1) * (q.fs + q.spacing)) + 9
            : center + (q.lineHeight * rows) / 2 + 11,
        }}
      >
        {error || (
          <>
            {tr('Enter 완료')}
            <span />
            {advance
              ? tableKeys ? (tableKeys.fill ? tr('Ctrl Enter 선택 범위에 입력 · Tab 다음 셀') : tr('Tab 다음 셀 · Shift Tab 이전 · F5 셀 블록')) : tr('Tab 다음 라벨 · Shift Tab 이전')
              : q.vertical
                ? tr('띄어쓰기로 단어 구분')
                : math && value.includes('\\frac{')
                  ? tr('Tab 분자 · 분모')
                  : tr('Shift ↵ 줄바꿈')}
            <span />
            {tr('Esc 취소')}
          </>
        )}
      </div>
    </div>
  )
  return (
    <>
      {glyphs && label && <InlineGlyphs {...{glyphs, label, ratio, offset, ink}} />}
      {editor}
    </>
  )
}
