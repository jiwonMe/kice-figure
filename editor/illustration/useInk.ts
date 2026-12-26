import { t as tr } from '../../src/i18n/index'
import type { BitmapPlateMark as Plate, PlateNote, PlateTool } from '../../src/illustration/bitmap-types'
import { plateGeometry } from '../../src/illustration/bitmap-geometry'
import { shiftNote } from '../../src/illustration/bitmap-edit'
import { useRef, useState } from 'react'
import type { Session } from './IllustrationProvider'

type Edit = { m?: Plate; ids: number[] }
type History = { past: Edit[]; now: Edit; future: Edit[]; merge?: string }
export type Tool = PlateTool | 'select' | 'hand'
export type Side = 'layers' | 'generate' | 'settings' | 'notes'
export function useInk(session: Session) {
  const [history, set] = useState<History>({
    past: [],
    now: {
      m: session.initial,
      ids: session.selected !== undefined && session.selected >= 0 ? [session.selected] : [],
    },
    future: [],
  })
  const [tool, choose] = useState<Tool>('select')
  const [view, changeView] = useState<'edit' | 'print' | 'original'>('edit')
  const [side, panel] = useState<Side>(session.initial ? 'layers' : 'generate')
  const [compact, section] = useState<'canvas' | 'left' | 'right'>(session.initial ? 'canvas' : 'left')
  const [inline, edit] = useState<number>()
  const camera = useRef<{ reset(): void; magnify(factor: number): void }>(null)
  const [holding, hold] = useState(false)
  const [repeat, keep] = useState(true)
  const [snap, magnet] = useState(true)
  const [sequence, series] = useState('A')
  const { now, past, future } = history
  const m = now.m
  const ids = now.ids.filter((i) => m?.notes[i])
  const free = ids.filter((i) => !m?.notes[i].locked && !m?.notes[i].hidden)
  const current = ids.length === 1 ? m?.notes[ids[0]] : undefined
  function select(ids: number[]) {
    const next = [...new Set(ids)]
    set(h => !h.merge && next.length === h.now.ids.length && next.every((id, i) => h.now.ids[i] === id)
      ? h : { ...h, now: { ...h.now, ids: next }, merge: undefined })
  }
  function change(m: Plate, ids?: number[], merge?: string) {
    set((h) => ({
      past: merge && merge === h.merge ? h.past : [...h.past.slice(-59), h.now],
      now: { m, ids: ids ?? h.now.ids },
      future: [],
      merge,
    }))
  }
  function step(back = true) {
    edit(undefined)
    set((h) =>
      back
        ? h.past.length
          ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, future: [h.now, ...h.future] }
          : h
        : h.future.length
          ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) }
          : h,
    )
  }
  function apply(fn: (n: PlateNote, i: number) => PlateNote, targets = free, merge?: string) {
    if (!m || !targets.length) return
    change(
      { ...m, notes: m.notes.map((n, i) => (targets.includes(i) ? fn(n, i) : n)) },
      undefined,
      merge && merge + '.' + targets.join(','),
    )
  }
  function remove(targets = free) {
    if (!m || !targets.length) return
    change({ ...m, notes: m.notes.filter((_, i) => !targets.includes(i)) }, [])
  }
  function duplicate() {
    if (!m || !free.length || free.length + m.notes.length > 512) return
    const extra = free.map((i) => shiftNote(m, m.notes[i], 12, 12))
    change(
      { ...m, notes: [...m.notes, ...extra] },
      extra.map((_, i) => m.notes.length + i),
    )
  }
  function order(front: boolean) {
    if (!m || !free.length) return
    const moved = m.notes.filter((_, i) => free.includes(i))
    const rest = m.notes.filter((_, i) => !free.includes(i))
    change(
      { ...m, notes: front ? [...rest, ...moved] : [...moved, ...rest] },
      moved.map((_, i) => (front ? rest.length + i : i)),
    )
  }
  function align(axis: 'x' | 'y') {
    if (!m || free.length < 2) return
    const centers = free.map((i) => {
      const g = plateGeometry(m, m.notes[i]),
        r = g.bounds
      return g.label ?? { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    })
    const target = centers.reduce((s, c) => s + c[axis], 0) / free.length
    apply((n, i) => {
      const d = target - centers[free.indexOf(i)][axis]
      if (n.kind === 'leader') {
        const delta = d / (axis === 'x' ? m.width : m.height)
        const b = { ...n.b, [axis]: n.b[axis] + delta }
        const via = n.via && axis === 'y' && Math.abs(n.via.y - n.b.y) < 1e-5 ? { ...n.via, y: b.y } : n.via
        return { ...n, b, via }
      }
      return shiftNote(m, n, axis === 'x' ? d : 0, axis === 'y' ? d : 0)
    })
  }
  function mode(next: typeof view) {
    edit(undefined)
    changeView(next)
    section('canvas')
  }
  function activate(t: Tool) {
    choose(t)
    mode('edit')
    if (t !== 'select' && t !== 'hand') select([])
  }
  function left(next: Side) {
    panel(next)
    section('left')
  }
  function reset() {
    camera.current?.reset()
  }
  function load(plate: Plate, resumed = false) {
    if (resumed) set({ past: [], now: { m: plate, ids: [] }, future: [] })
    else change(plate, [])
    reset()
    choose('select')
    changeView('edit')
    panel('layers')
    section('canvas')
  }
  function nudge(dx: number, dy: number) {
    if (m) apply((n) => shiftNote(m, n, dx, dy), free, 'nudge')
  }
  const dirty = m !== session.initial
  return {
    m,
    ids,
    current,
    free,
    dirty,
    select,
    history,
    change,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    step,
    apply,
    remove,
    duplicate,
    order,
    align,
    nudge,
    tool,
    activate,
    view,
    mode,
    side,
    panel,
    left,
    compact,
    section,
    inline,
    edit,
    camera,
    holding,
    hold,
    repeat,
    keep,
    snap,
    magnet,
    sequence,
    series,
    reset,
    load,
  }
}
export type Ink = ReturnType<typeof useInk>
export const sequences = {
  A: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  가: Array.from('가나다라마바사아자차카타파하').map((v) => '(' + v + ')'),
  ㄱ: Array.from('ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'),
  '㉠': Array.from('㉠㉡㉢㉣㉤㉥㉦㉧㉨㉩㉪㉫㉬㉭'),
  '①': Array.from('①②③④⑤⑥⑦⑧⑨⑩'),
}
export function nextLabel(s: Ink) {
  const labels = sequences[s.sequence as keyof typeof sequences]
  const seen = new Set(s.m?.notes.flatMap((n) => ('text' in n ? [n.text] : [])))
  return labels?.find((v) => !seen.has(v)) ?? tr('라벨')
}
