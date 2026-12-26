import { t as tr } from '../../src/i18n/index'
import { useState, useRef, useLayoutEffect, useEffect, type KeyboardEvent } from 'react'
import { fillInside } from '../../src/math/fill-controls'
import { construct, ready, type Hit, type Tool } from '../../src/math/construction'
import { removeRows, translate } from '../../src/math/edit'
import { liveIds } from '../../src/math/manipulate'
import { buildWithPoints, hitsFromSelection, pointTools } from '../../src/math/selection'
import { length } from '../../src/math/coordinates'
import { pointKinds } from '../../src/math/source'
import { shortcuts } from './MathTools'
import { canEditLabel } from './labelEditing'
import { useFunctionDraft } from './inspector/useFunctionDraft'
import { lineSpan, revealSource } from './inspector/sourceNavigation'
import type { MathMenu } from './MathPaper'
import type { MathDraft } from './useMathDraft'
import type { Session } from './MathProvider'

export function useStudio(d: MathDraft, session: Session, close: () => void) {
  const [boundaries, bound] = useState<string[]>()
  const [tool, choose] = useState<Tool>('select')
  const [palette, browse] = useState<Tool | 'all' | 'selection'>()
  const [hits, step] = useState<Hit[]>([])
  const [panel, setPanel] = useState<NonNullable<Session['panel']>>(session.panel ?? 'design')
  const [code, write] = useState<string>()
  const [side, show] = useState(false)
  const [graph, setGraph] = useState(false)
  const [field, revealField] = useState<string>()
  const [hand, palm] = useState(false)
  const [space, hold] = useState(false)
  const [labels, label] = useState(true)
  const [grid, display] = useState(false)
  const [gridSnap, magnet] = useState(false)
  function displayGrid(visible: boolean) {
    if (!visible) magnet(false)
    display(visible)
  }
  function snapGrid(on: boolean) {
    if (on) display(true)
    magnet(on)
  }
  const [repeat, keep] = useState(false)
  const [menu, context] = useState<MathMenu>()
  const [epoch, bump] = useState(0)
  const [question, ask] = useState<{ title: string; body: string; accept: string; ok: () => void }>()
  const textarea = useRef<HTMLTextAreaElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const sourceChanged = code !== undefined && code !== d.mark.dsl
  const ids = d.selected
  const rows = d.source.rows.filter((q) => q.kind !== 'Annotation')
  const select = (next: string[]) => {
    if (next.length) setGraph(false)
    d.select(next)
    context(undefined)
  }
  const reset = () => {
    bound(undefined)
    choose('select')
    browse(undefined)
    step([])
    setGraph(false)
    revealField(undefined)
    palm(false)
    context(undefined)
    bump((v) => v + 1)
  }
  const formula = useFunctionDraft(d, graph, panel === 'design', reset)
  const changed = sourceChanged || formula.dirty
  function discard(fn: () => void) {
    if (!changed) return fn()
    ask({
      title: formula.dirty ? tr('적용하지 않은 함수가 있습니다') : tr('적용하지 않은 원문이 있습니다'),
      body: formula.dirty ? tr('함수식과 정의역의 변경을 버리고 마지막 작도로 돌아갑니다.')
        : tr('편집한 원문을 버리고 마지막으로 그려진 작도로 돌아갑니다.'),
      accept: formula.dirty ? tr('함수 변경 버리기') : tr('원문 변경 버리기'),
      ok: () => {
        if (formula.dirty) formula.cancel()
        write(undefined)
        d.cancel()
        fn()
      },
    })
  }
  function requestClose() {
    if (!d.dirty && !changed && !d.busy) return close()
    ask({
      title: tr('수학 작도를 닫을까요?'),
      body: tr('이 창에서 바꾼 내용이 도판에 반영되지 않습니다.'),
      accept: tr('변경 버리기'),
      ok: close,
    })
  }
  function tab(which: typeof panel, after?: () => void) {
    const open = () => {
      if (which !== panel) {
        reset()
        setPanel(which)
      }
      show(true)
      after?.()
    }
    if (which === panel) open()
    else discard(open)
  }
  function source(index: number) {
    tab('source', () => {
      requestAnimationFrame(() => {
        const el = textarea.current
        if (!el) return
        const range = lineSpan(el.value, index)
        if (range) revealSource(el, range)
      })
    })
  }
  function activate(t: Tool) {
    discard(() => {
      reset()
      setPanel('design')
      choose(t)
      show(false)
      if (t !== 'select') select([])
      d.warn(undefined)
      root.current?.focus({ preventScroll: true })
    })
  }
  function selectPanel(next: string[], options?: { menu?: MathMenu; field?: string }) {
    discard(() => {
      reset()
      setPanel('design')
      d.warn(undefined)
      select(next)
      if (options?.menu) context(options.menu)
      if (options?.field) revealField(options.field)
      show(true)
    })
  }
  function fillSelection() {
    activate('fill')
    bound(ids)
    select(ids)
  }
  function openGraph() {
    discard(() => {
      reset()
      setPanel('design')
      setGraph(true)
      show(true)
      select([])
    })
  }
  function load(dsl: string) {
    discard(() => {
      void d.edit({ dsl, ids: [] }, { load: true }).then((r) => {
        if (r) {
          activate('select')
          write(undefined)
        }
      })
    })
  }
  function editCode() {
    return d.edit({ dsl: code ?? d.mark.dsl, ids }).then((v) => {
      if (v) write(undefined)
      else show(true)
      return v
    })
  }
  function remove() {
    if (!ids.length) return
    context(undefined)
    const next = removeRows(d.mark.dsl, ids)
    const run = () => {
      void d.edit(next)
    }
    if (next.affected.length)
      ask({
        title: tr('연결된 요소도 삭제할까요?'),
        body:
          tr('{0} 등 {1}개가 선택한 요소에 연결되어 있습니다.', next.affected.slice(0, 10).join(', '), next.affected.length),
        accept: tr('함께 삭제'),
        ok: run,
      })
    else run()
  }
  function finish(t: Tool, points: Hit[]) {
    context(undefined)
    void d
      .edit(
        () =>
          t === 'fill' && boundaries
            ? fillInside(d.mark.dsl, boundaries, points[0])
            : construct(d.mark.dsl, t, points, { label: labels }),
        {
          arrange: true,
          intersection: t === 'intersect' ? points.at(-1) : undefined,
        },
      )
      .then((r) => {
        if (!r) return
        step([])
        if (!repeat || t === 'text' || t === 'formula') {
          choose('select')
          bound(undefined)
        } else if (boundaries) select(boundaries)
      })
  }
  function pick(hit: Hit) {
    if (d.busy) return
    if (
      tool === 'polygon' &&
      hits.length >= 3 &&
      (hit.id ? hit.id === hits[0].id : length(hit, hits[0]) < (d.source.frame?.width ?? 10) * 0.015)
    )
      return finish(tool, hits)
    if (tool === 'intersect' && !hit.id) {
      d.report(tr('교점이나 선 위를 클릭하세요. 좌표축도 선택할 수 있습니다.'))
      return
    }
    if (hit.id && hits.some((h) => hit.id === h.id)) {
      d.report(tr('같은 요소를 선택했어요. 다른 점이나 선을 클릭하세요.'))
      return
    }
    if (tool === 'point' && hit.id && pointKinds.has(d.source.byId.get(hit.id)?.kind ?? '')) {
      select([hit.id])
      return
    }
    d.warn(undefined)
    if (tool === 'intersect' && !hits.length && hit.withPath)
      return finish(tool, [hit, { ...hit, id: hit.withPath }])
    const all = [...hits, hit]
    if (ready(tool, all, d.source)) finish(tool, all)
    else step(all)
  }
  function fromSelection(t: Tool) {
    return d.result ? hitsFromSelection(d.source, d.result, ids, t) : []
  }
  const selectedPoints = ids.length >= 2 && ids.every((id) => pointKinds.has(d.source.byId.get(id)?.kind ?? ''))
  const candidates: Tool[] = !d.result || panel !== 'design' || d.busy ? [] : selectedPoints
    ? pointTools(ids.length)
    : ids.length === 2
      ? (['intersect', 'foot', 'parallel', 'perpendicular', 'reflect', 'parabola'] as Tool[]).filter(
          (t) => fromSelection(t).length,
        )
      : []
  function constructSelected(t: Tool) {
    if (!candidates.includes(t) || !d.result) return
    reset()
    show(false)
    if (!selectedPoints) return finish(t, fromSelection(t))
    try {
      const next = buildWithPoints(d.mark.dsl, d.source, d.result, ids, t, { label: labels })
      if (next.dsl === d.mark.dsl) select(next.ids)
      else void d.edit(next, { arrange: true })
    } catch (error) {
      d.report(error)
    }
  }
  function escape() {
    if (question) return ask(undefined)
    if (palette) return browse(undefined)
    if (menu) return context(undefined)
    if (d.renaming) return d.rename(undefined)
    if (formula.dirty) return formula.cancel()
    if (side && matchMedia('(max-width: 900px)').matches) return show(false)
    if (hits.length) return step(hits.slice(0, -1))
    if (tool !== 'select' || hand || graph) return reset()
    if (d.error) return d.warn(undefined)
    if (ids.length) return select([])
    requestClose()
  }
  function key(e: KeyboardEvent) {
    if (e.defaultPrevented || e.nativeEvent.isComposing || question) return
    const k = e.key.toLowerCase(),
      mod = e.ctrlKey || e.metaKey
    const target = e.target as Element
    if (panel === 'source' && mod && !e.altKey && (e.code === 'KeyF' || k === 'f')) {
      e.preventDefault()
      e.stopPropagation()
      show(true)
      requestAnimationFrame(() => {
        const editor = root.current?.querySelector('.ms-editor')
        const search = editor?.querySelector<HTMLInputElement>('.ms-source-search input')
        if (search) {
          search.focus()
          search.select()
        } else editor?.querySelector<HTMLButtonElement>('.ms-source-find')?.click()
      })
      return
    }
    if (mod && (e.code === 'KeyF' || k === 'f') && !e.altKey && panel !== 'source') {
      e.preventDefault()
      e.stopPropagation()
      if (e.shiftKey) tab('design')
      else show(true)
      requestAnimationFrame(() => {
        const side = root.current?.querySelector('.ms-side')
        const input = side?.querySelector<HTMLInputElement>(
          e.shiftKey ? '.property-finder input' : '.property-finder input, .ms-search input',
        )
        if (input) {
          input.focus()
          input.select()
        } else side?.querySelector<HTMLButtonElement>(e.shiftKey ? '.property-find' : '.ms-find-element')?.click()
      })
      return
    }
    if (target.closest('textarea,input,select,[role=combobox],[role=slider]')) {
      if (mod && e.key === 'Enter' && panel === 'source' && changed && !d.busy) {
        e.preventDefault()
        void editCode()
      }
      return
    }
    if (changed) return
    if (!e.altKey && ((mod && (e.code === 'KeyK' || k === 'k')) || (!mod && k === '/'))) {
      e.preventDefault()
      e.stopPropagation()
      context(undefined)
      browse('all')
    } else if (mod && k === 'z') {
      e.preventDefault()
      if (!d.busy) {
        reset()
        if (e.shiftKey) void d.redo()
        else void d.undo()
      }
    } else if (mod && k === 'a') {
      e.preventDefault()
      select(rows.map((q) => q.id))
    } else if (mod && k === 'y') {
      e.preventDefault()
      if (!d.busy) void d.redo()
    } else if (k === ' ' && !(e.target as Element).closest('button')) {
      e.preventDefault()
      hold(true)
    } else if (k === 'enter' && tool === 'polygon' && hits.length > 2) {
      e.preventDefault()
      finish(tool, hits)
    } else if (k === 'backspace' || k === 'delete') {
      e.preventDefault()
      if (hits.length) step(hits.slice(0, -1))
      else remove()
    } else if (k === 'f2' && ids.length === 1 && canEditLabel(d.source.byId.get(ids[0]))) {
      e.preventDefault()
      if (!d.busy) d.rename(ids[0])
    } else if (k.startsWith('arrow') && ids.length && !target.closest('.ms-side, .ms-divider')) {
      e.preventDefault()
      const delta = e.shiftKey ? 0.5 : mod ? 0.01 : 0.1
      const x = k === 'arrowleft' ? -delta : k === 'arrowright' ? delta : 0
      const y = k === 'arrowup' ? delta : k === 'arrowdown' ? -delta : 0
      if (!d.busy)
        void d.edit(() => ({ dsl: translate(d.mark.dsl, liveIds(d.source, ids), { x, y }), ids }), {
          merge: 'nudge',
        })
    } else if (!mod && !e.altKey) {
      if (k === 'h') {
        reset()
        palm(!hand)
      }
      const t = (Object.keys(shortcuts) as Tool[]).find((t) => shortcuts[t]?.toLowerCase() === k)
      if (t) {
        e.preventDefault()
        activate(t)
      }
    }
  }
  useEffect(() => {
    const up = (e: globalThis.KeyboardEvent) => {
      if (e.key === ' ') hold(false)
    }
    const blur = () => hold(false)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])
  return {
    root,
    palette,
    browse,
    candidates,
    constructSelected,
    tool,
    boundaries,
    fillSelection,
    activate,
    select,
    selectPanel,
    panel,
    tab,
    graph,
    field,
    openGraph,
    side,
    show,
    hand,
    space,
    palm,
    code,
    write,
    changed,
    discard,
    editCode,
    formula,
    sourceChanged,
    textarea,
    load,
    key,
    source,
    escape,
    requestClose,
    hits,
    pick,
    finish,
    fromSelection,
    remove,
    context,
    menu,
    reset,
    rows,
    question,
    ask,
    epoch,
    grid,
    gridSnap,
    displayGrid,
    snapGrid,
    labels,
    label,
    repeat,
    keep,
  }
}
export function usePaperView() {
  const [el, ref] = useState<HTMLDivElement | null>(null)
  const [size, measure] = useState({ w: 600, h: 465 })
  const [zoom, set] = useState(1)
  const [offset, pan] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number } | undefined>(undefined)
  useLayoutEffect(() => {
    if (!el) return
    const observer = new ResizeObserver(([{ contentRect }]) =>
      measure({ w: contentRect.width, h: contentRect.height }),
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [el])
  function scale(k: number) {
    set(Math.max(0.28, Math.min(8, k)))
  }
  function fit() {
    pan({ x: 0, y: 0 })
    set(1)
  }
  return { ref, size, offset, pan, zoom, scale, drag, fit }
}
