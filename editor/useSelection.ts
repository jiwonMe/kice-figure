import { guideCount } from '../src/guide-edit'
import type { DrawingGuideMark } from '../src/guide-types'
import { scienceHandles as grips } from './science-handles'
import { useRef, useState, type MouseEvent } from 'react'
import {
  alignLayers,
  layerMotion,
  markTranslation,
  spacingLayout,
  type Alignment,
  type LayerBox,
  type LayerBounds,
} from '../src/layer-geometry'
import {
  canUngroup,
  editLayers,
  layerClipboard,
  layersIn,
  pasteLayers,
  sameParent,
  type LayerDrop,
  type LayerCommand,
} from '../src/layer-selection'
import { markPath, node, parent, type Document, type Update } from './model'
import {
  alignParts,
  disjoint,
  gripBox,
  canAlignParts,
  duplicateNotes,
  layerIds,
  layerSelection,
  manyParts,
  partHandles,
  partIds,
  partSelection,
  removeParts,
  type Selection,
} from './selection'
import { movement } from './gizmo'
import type { WireRange } from '../src/circuit-edit'
import { annotationIndex, type ScienceMark } from './annotation-handles'
import { scienceKind } from './science-catalog'

export type Command =
  | LayerCommand
  | 'selectAll'
  | 'clear'
  | 'copy'
  | 'cut'
  | 'paste'
  | 'hide'
  | 'showAll'
  | 'parent'
  | 'partDelete'
  | 'partDuplicate'
  | 'sameKind'
export type SelectionTools = ReturnType<typeof useSelection>
type Options = {
  doc: Document
  state: Selection
  hidden: Set<string>
  select: (pick: Selection) => void
  save: (doc: Document, pick: Selection, hidden: Set<string>) => void
  update: Update
  warn: (s: string) => void
  cutWire: (id: string, range: WireRange) => void
}
type MenuSite = { x: number; y: number; under: string[]; editText?: () => void }

export function useSelection({ doc, state, hidden, select, save, update, warn, cutWire }: Options) {
  const [hover, highlight] = useState<string>()
  const [menu, open] = useState<MenuSite>()
  const copied = useRef<{ clip: ReturnType<typeof layerClipboard>; count: number } | undefined>(undefined)
  const bounds = useRef<LayerBounds>(new Map())
  const [, readBounds] = useState<LayerBounds>()

  const ids = layerIds(state),
    parts = partIds(state)
  const mark = node(doc, state.id)
  const soleShape =
    parts.length === 1 &&
    ((mark.type === 'drawingGuide' && guideCount(mark as DrawingGuideMark) === 1) ||
      (mark.type === 'contourDrawing' &&
        mark.shapes.length === 1 &&
        !mark.annotations?.length &&
        parts[0].focus === 'shapes:' + mark.shapes[0].id))
  const multi = ids.length > 1 || parts.length > 1,
    inside = parts.length > 0 && !soleShape
  const handles = parts.length > 1 ? partHandles(doc, state) : []
  const count = parts.length || ids.length
  const choose = (values: string[]) => select(layerSelection(doc, values))
  const toParent = () => select({ id: inside || state.focusWire ? state.id : parent(state.id) })
  const canGroup = ids.length > 1 && sameParent(ids)
  const canRelease = ids.length > 0 && ids.every((id) => canUngroup(node(doc, id)))
  const canCopyParts =
    inside && scienceKind(mark.type) && parts.every((q) => annotationIndex(mark as ScienceMark, q.focus) >= 0)
  const allHidden = ids.length > 0 && ids.every((id) => hidden.has(id))
  const canMove = inside ? handles.length === parts.length : !!layerMotion(doc, ids)
  const canAlign = inside ? canAlignParts(handles) : canMove && ids.length > 1 && !ids.some((id) => hidden.has(id))

  const boxes = inside
    ? handles.map(gripBox)
    : ids.map((id) => bounds.current.get(id)).filter((b): b is LayerBox => !!b)
  const spacing = canAlign && boxes.length === count ? spacingLayout(boxes) : undefined
  function setGap(value: number, key?: string) {
    if (!spacing || value < 0 || !Number.isFinite(value)) return
    const shifts = spacing.offsets(value)
    if (!shifts.some((q) => q.x || q.y)) return
    try {
      const edits = inside
        ? disjoint(
            doc,
            handles.map((h, i) => h.drag(shifts[i].x, shifts[i].y)),
          )
        : ids.flatMap((id, i) => markTranslation(node(doc, id), markPath(id), true)!(shifts[i].x, shifts[i].y))
      update(edits, key)
    } catch (e) {
      warn((e as Error).message)
    }
  }
  function context(e: MouseEvent, pick: Selection | undefined, under: string[] = [], editText?: () => void) {
    if (e.defaultPrevented) return
    e.preventDefault()
    if (pick) select(pick)
    const box = (e.target as Element).getBoundingClientRect()
    const x = e.clientX || box.left + 10,
      y = e.clientY || box.bottom
    open({ x, y, under, editText })
  }
  function align(mode: Alignment) {
    if (!canAlign) return
    try {
      const edits = inside ? alignParts(doc, handles, mode) : alignLayers(doc, ids, bounds.current, mode)
      if (edits.length) update(edits)
    } catch (e) {
      warn((e as Error).message)
    }
  }
  function nudge(x: number, y: number) {
    const multiPart = parts.length > 1 || !!parts[0]?.label
    const drag = multiPart
      ? manyParts(doc, mark, parts.length > 1 ? handles : partHandles(doc, state), true)
      : ids.length > 1
        ? layerMotion(doc, ids)
        : movement(doc, state.id, state.focusPart)
    if (!drag) return false
    try {
      update(drag(x, y), 'nudge-' + JSON.stringify([ids, parts]))
    } catch (e) {
      warn((e as Error).message)
    }
    return true
  }
  function perform(cmd: Command) {
    if (cmd === 'clear') return choose([])
    if (cmd === 'parent') return toParent()
    if (cmd === 'selectAll') {
      const scope = sameParent(ids) ? parent(state.id) : ''
      return choose(layersIn(doc, scope, hidden))
    }
    if (cmd === 'showAll') return save(doc, state, new Set())
    if (cmd === 'paste') {
      if (!copied.current) return
      const { clip, count } = copied.current
      const scope = sameParent(ids) ? parent(state.id) : ''
      const next = pasteLayers(doc, clip, scope, 12 * (count + 1))
      copied.current.count++
      return save(next.doc, layerSelection(next.doc, next.ids), new Set([...hidden, ...next.hidden]))
    }
    if (!ids.length) return
    if (cmd === 'partDelete') {
      if (state.focusWire) return cutWire(state.id, state.focusWire)
      if (soleShape) return perform('delete')
      if (!inside) return
      if (mark.type === 'drawingGuide' && parts.length === guideCount(mark as DrawingGuideMark))
        return perform('delete')
      const next = removeParts(doc, state)
      if (!next) {
        warn('이 선택에는 유지해야 하는 요소가 있습니다. 선택 범위를 확인하세요.')
        return
      }
      return save(next, { id: state.id }, hidden)
    }
    if (cmd === 'partDuplicate') {
      const next = duplicateNotes(doc, state)
      if (next) return save(next.doc, next.pick, hidden)
      return warn('이 요소는 따로 복제할 수 없습니다. Esc로 도판 전체를 선택하세요.')
    }
    if (cmd === 'sameKind') {
      const ref = parts.at(-1)
      if (!ref?.kind) return
      const chosen = new Map<string, typeof ref>()
      for (const grip of allHandles(doc, state.id)) {
        if (!grip.focus || grip.visual?.kind !== ref.kind || chosen.has(grip.focus)) continue
        chosen.set(grip.focus, { kind: ref.kind, focus: grip.focus, label: grip.label })
      }
      if (chosen.size) select(partSelection(state.id, [...chosen.values()]))
      return
    }
    if (cmd === 'hide') {
      const off = new Set(hidden)
      for (const id of ids)
        if (allHidden) off.delete(id)
        else off.add(id)
      return save(doc, layerSelection(doc, ids), off)
    }
    if (cmd === 'copy' || cmd === 'cut') {
      copied.current = { clip: layerClipboard(doc, ids, hidden), count: cmd === 'cut' ? -1 : 0 }
      if (cmd === 'copy') return
      cmd = 'delete'
    }
    const result = editLayers(doc, ids, hidden, cmd)
    if (result) save(result.doc, layerSelection(result.doc, result.ids), result.hidden)
  }
  function reorder(keys: string[], drop: LayerDrop) {
    const result = editLayers(doc, keys, hidden, drop)
    if (result) save(result.doc, layerSelection(result.doc, result.ids), result.hidden)
    highlight(undefined)
  }
  function run(cmd: Command) {
    try {
      perform(cmd)
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e))
    }
  }
  function shortcut(e: KeyboardEvent) {
    const key = e.key.toLowerCase(),
      mod = e.ctrlKey || e.metaKey
    if (mod && e.altKey) return false
    let cmd: Command | undefined
    if (mod) {
      if (key === 'a') cmd = e.shiftKey ? 'clear' : 'selectAll'
      if (key === 'd') cmd = inside ? 'partDuplicate' : 'duplicate'
      if (key === 'g') cmd = e.shiftKey ? 'ungroup' : 'group'
      if (key === 'h' && e.shiftKey) cmd = 'hide'
      if (key === 'c' && !inside && !window.getSelection()?.toString()) cmd = 'copy'
      if (key === 'x' && !window.getSelection()?.toString() && !inside) cmd = 'cut'
      if (key === 'v' && copied.current) cmd = 'paste'
    }
    if (!e.altKey && !inside && ids.length && (e.code === 'BracketLeft' || e.code === 'BracketRight')) {
      const front = e.code === 'BracketRight'
      cmd = front ? (e.shiftKey ? 'front' : 'up') : e.shiftKey ? 'back' : 'down'
    }
    if (!cmd) return false
    e.preventDefault()
    if (!e.repeat || cmd === 'up' || cmd === 'down') run(cmd)
    return true
  }
  return {
    ids,
    parts,
    hover,
    highlight,
    reorder,
    select,
    choose,
    multi,
    count,
    inside,
    canMove,
    canAlign,
    canGroup,
    canRelease,
    canCopyParts,
    allHidden,
    menu,
    context,
    close: () => open(undefined),
    bounds,
    readBounds,
    spacing,
    setGap,
    handles,
    align,
    nudge,
    shortcut,
    run,
    canPaste: !!copied.current,
  }
}

function allHandles(doc: Document, id: string) {
  return grips(node(doc, id), markPath(id))
}
