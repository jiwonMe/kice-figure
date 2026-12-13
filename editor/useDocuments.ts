import { useEffect, useReducer, useRef, useState, type RefObject } from 'react'
import { assertFigureSchema } from '../src/validate'
import type { Document } from './model'
import type { Selection } from './selection'
import type { EditorClipboard } from './useSelection'
import type { Reference } from './Reference'
import type { Draft, DraftStatus } from './local-drafts'
import { draw, type Drawing } from './render'
import { scienceKind } from './science-catalog'
import { caption, type Entry } from './Library'

export type Frame = Selection & { doc: Document; drawing: Drawing; hidden: Set<string> }
export const blank: Document = { figureVersion: 1, page: { width: 660, height: 353 }, marks: [] }
type Seed = { title: string; frame: Frame; reference?: Reference; resume?: Draft }
export type FileControl = {
  rename: (v: string) => void
  exportJSON: () => void
  forget: (id: string) => void
  ready: () => Promise<unknown>
  canClose: () => boolean
  snapshot: () => Seed
  openJSON: () => void
  recent: () => void
  library: () => void
}
export type FileInfo = { title: string; display: string; current?: string; status: DraftStatus; pristine: boolean }
export type FileTab = FileInfo & {
  id: string
  seed: Seed
  starter?: boolean
  control: RefObject<FileControl | null>
}
type Deck = { open: FileTab[]; closed: FileTab[]; active: string }
type Action =
  | { type: 'activate' | 'restore'; id: string }
  | { type: 'move'; id: string; to: number }
  | { type: 'close'; ids: string[]; fallback?: FileTab }
  | { type: 'info'; id: string; info: FileInfo }
  | { type: 'insert'; tabs: FileTab[]; replaceStart?: boolean; nextTo?: string }
const keepClosed = 5
function numberName(title: string, items: FileTab[]) {
  const names = new Set(items.map((t) => t.title))
  if (!names.has(title)) return title
  let n = 2
  while (names.has(title + ' ' + n)) n++
  return title + ' ' + n
}
// Tab identity is independent of the filename, draft revision, and its current place in the strip.
function reduce(deck: Deck, action: Action): Deck {
  const { open, closed, active } = deck
  switch (action.type) {
    case 'activate':
      return active === action.id || !open.some((t) => t.id === action.id) ? deck : { ...deck, active: action.id }
    case 'restore': {
      const tab = closed.find((t) => t.id === action.id)
      if (!tab) return deck
      return { active: tab.id, open: [...open, tab], closed: closed.filter((t) => t !== tab) }
    }
    case 'move': {
      const at = open.findIndex((t) => t.id === action.id)
      if (at < 0 || at === action.to) return deck
      const tabs = open.slice()
      tabs.splice(Math.max(0, action.to), 0, ...tabs.splice(at, 1))
      return { ...deck, open: tabs }
    }
    case 'info': {
      const update = (t: FileTab) => (t.id === action.id ? { ...t, ...action.info } : t)
      return { ...deck, open: open.map(update), closed: closed.map(update) }
    }
    case 'insert': {
      const list = action.replaceStart && open.length === 1 && open[0].pristine ? [] : open.slice()
      const after = action.nextTo ? list.findIndex((t) => t.id === action.nextTo) : -1
      let at = after < 0 ? list.length : after + 1
      let current = active
      for (const next of action.tabs) {
        if (next.current) {
          const duplicate = list.find((t) => t.current === next.current)
          if (duplicate) {
            current = duplicate.id
            continue
          }
        }
        const title = next.current ? next.title : numberName(next.title, list)
        const tab = title === next.title ? next : { ...next, title, display: title, seed: { ...next.seed, title } }
        list.splice(at++, 0, tab)
        current = tab.id
      }
      return {
        open: list,
        active: current,
        closed: closed.filter((t) => !t.current || !list.some((v) => v.current === t.current)),
      }
    }
    case 'close': {
      const dropping = new Set(action.ids)
      const remaining = open.filter((t) => !dropping.has(t.id))
      const i = open.findIndex((t) => t.id === active)
      const near = open.slice(i + 1).find((t) => !dropping.has(t.id)) ?? remaining.at(-1)
      if (!remaining.length && action.fallback) remaining.push(action.fallback)
      if (!remaining.length) return deck
      // Keep the active file at the top of the reopen stack in a batch close.
      const history = open
        .filter((t) => dropping.has(t.id))
        .reverse()
        .sort((a, b) => Number(b.id === active) - Number(a.id === active))
      return {
        open: remaining,
        active: dropping.has(active) ? (near ?? remaining[0]).id : active,
        closed: [...history, ...closed].slice(0, keepClosed),
      }
    }
  }
}
let serial = 0
function makeTab(seed: Seed): FileTab {
  const { title, resume } = seed
  return {
    id: 'figure-' + ++serial,
    title,
    display: title,
    status: resume ? 'saved' : 'empty',
    current: resume?.id,
    pristine: false,
    seed,
    control: { current: null },
  }
}
async function prepare(title: string, content: Promise<unknown>, reference?: Reference, resume?: Draft) {
  const doc = assertFigureSchema(await content),
    drawing = await draw(doc)
  const type = doc.marks?.[0]?.type
  const id = scienceKind(type) || ['worldMap', 'koreaMap', 'circuit'].includes(type ?? '') ? '0' : ''
  return makeTab({ title, frame: { doc, drawing, id, hidden: new Set(resume?.hidden) }, reference, resume })
}
const emptyTab = () => prepare('새 아트보드', Promise.resolve(blank))
const raf = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
export type DocumentWorkspace = ReturnType<typeof useDocuments>
export function useDocuments() {
  const [deck, dispatch] = useReducer(reduce, { open: [], closed: [], active: '' })
  const [rows, catalog] = useState<Entry[]>([])
  const [error, warn] = useState('')
  const [pending, work] = useState(0)
  const clipboard = useRef<EditorClipboard | undefined>(undefined)
  const closing = useRef(false)
  const current = deck.open.find((t) => t.id === deck.active)
  const restore = (id = deck.closed[0]?.id) => {
    if (id) dispatch({ type: 'restore', id })
  }
  const activate = (id: string) => dispatch({ type: 'activate', id })
  const move = (id: string, to: number) => dispatch({ type: 'move', id, to })
  const report = (id: string, info: FileInfo) => dispatch({ type: 'info', id, info })
  useEffect(() => {
    let live = true
    fetch('/library/index.json')
      .then((r) => r.json())
      .then((list) => {
        if (live) catalog(list)
      })
      .catch(() => {
        if (live) warn('기출 목록을 불러올 수 없습니다.')
      })
    emptyTab()
      .then((tab) => {
        if (live) dispatch({ type: 'insert', tabs: [{ ...tab, starter: true }] })
      })
      .catch((e) => warn(String(e)))
    return () => {
      live = false
    }
  }, [])
  const all = [...deck.open, ...deck.closed]
  async function open(title: string, content: Promise<unknown>, source?: Reference, resume?: Draft) {
    const existing = resume && deck.open.find((t) => t.current === resume.id)
    if (existing) {
      activate(existing.id)
      return
    }
    work((n) => n + 1)
    try {
      const tab = await prepare(title, content, source, resume)
      dispatch({ type: 'insert', tabs: [tab], replaceStart: true })
    } catch (e) {
      if (source?.src.startsWith('blob:')) URL.revokeObjectURL(source.src)
      throw e
    } finally {
      work((n) => n - 1)
    }
  }
  async function create() {
    try {
      dispatch({ type: 'insert', tabs: [await emptyTab()] })
    } catch (e) {
      warn(String(e))
    }
  }
  async function upload(files: File[]) {
    if (!files.length) return
    work((n) => n + 1)
    try {
      const tabs: FileTab[] = [],
        failures: string[] = []
      for (const f of files) {
        try {
          tabs.push(await prepare(f.name.replace(/(\.figure)?\.json$/i, ''), f.text().then(JSON.parse)))
        } catch (e) {
          failures.push(f.name + ' · ' + String(e))
        }
      }
      if (tabs.length) dispatch({ type: 'insert', tabs, replaceStart: true })
      if (failures.length) warn(failures.join('\n'))
    } finally {
      work((n) => n - 1)
    }
  }
  async function duplicate(tab: FileTab) {
    try {
      await tab.control.current?.ready()
      await raf()
      const seed = tab.control.current?.snapshot()
      if (!seed) return
      let reference = seed.reference
      if (reference?.src.startsWith('blob:')) {
        const src = URL.createObjectURL(await (await fetch(reference.src)).blob())
        reference = { ...reference, src }
      }
      dispatch({
        type: 'insert',
        nextTo: tab.id,
        tabs: [makeTab({ ...seed, title: seed.title + ' 사본', reference, resume: undefined })],
      })
    } catch (e) {
      warn(String(e))
    }
  }
  async function ready() {
    await Promise.all(deck.open.map((t) => t.control.current?.ready()))
  }
  async function close(ids: string[]) {
    if (closing.current || !ids.length) return
    closing.current = true
    try {
      const tabs = deck.open.filter((t) => ids.includes(t.id))
      // Blur can commit an inline label, which renders asynchronously before autosave.
      await raf()
      await Promise.all(tabs.map((t) => t.control.current?.ready()))
      await raf()
      const blocked = tabs.find((t) => !t.control.current?.canClose())
      if (blocked) {
        activate(blocked.id)
        return
      }
      const fallback = tabs.length === deck.open.length ? await emptyTab() : undefined
      dispatch({ type: 'close', ids, fallback })
    } catch (e) {
      warn(String(e))
    } finally {
      closing.current = false
    }
  }
  function forget(id: string) {
    for (const t of all) t.control.current?.forget(id)
  }
  const title = (name: string) => {
    const entry = rows.find((r) => r.id === name)
    return entry ? caption(entry) : name
  }
  return {
    deck,
    all,
    current,
    activate,
    move,
    restore,
    open,
    create,
    duplicate,
    close,
    ready,
    upload,
    forget,
    clipboard,
    report,
    title,
    rows,
    error,
    warn,
    pending,
  }
}
