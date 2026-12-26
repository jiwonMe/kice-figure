import { t as tr } from '../../src/i18n/index'
import { useEffect, useReducer, useRef, useState, type RefObject } from 'react'
import type { EntryPoint } from '../../src/workspace/product-events'
import { workspaceEvent, editorError } from './analytics'
import { developSurveys } from '../../src/earth/isoline/open'
import { assertFigureSchema } from '../../src/validate'
import type { Document } from '../model'
import type { Selection } from '../canvas/selection'
import type { EditorClipboard } from '../canvas/useSelection'
import { initialReference, type Reference } from '../assets/Reference'
import { useTabSet, type ViewSettings, type RememberedFile } from './tab-set'
import { useWorkspaceSave } from './workspace-save'
import type { SavedLabs } from '../lab/autosave'
import { selectLayers } from '../../src/workspace/layer-selection'
import { loadDraft } from './local-drafts'
import type { Draft, DraftStatus } from './local-drafts'
import { draw, type Drawing } from '../render'
import { failStartup, showStartup } from '../startup'
import { initialLayer, type FigureFormat } from '../science-catalog'
import {
  caption,
  clearEntryLink,
  linkedExample,
  loadLibrary,
  readEntry,
  readOriginal,
  recordChoice,
  type Entry,
} from '../assets/library-data'

export type Frame = Selection & { doc: Document; drawing: Drawing; hidden: Set<string> }
export const blank: Document = { figureVersion: 1, page: { width: 660, height: 353 }, marks: [] }
type Seed = {
  diskToken?: string
  entry?: EntryPoint
  library?: { query: string }
  empty?: boolean
  title: string
  frame: Frame
  reference?: Reference
  resume?: Draft
  labs?: SavedLabs
  view?: ViewSettings
}
export type FileControl = {
  rename: (v: string) => void
  saveFile: () => void
  exportSVG: () => void
  exportJSON: () => void
  forget: (id: string) => void
  ready: () => Promise<unknown>
  canClose: () => boolean
  persist: () => Promise<RememberedFile | undefined>
  snapshot: () => Seed
  canvasEdit: (doc: Document, valid: () => boolean) => Promise<boolean>
  openJSON: () => void
  recent: () => void
  library: () => void
  search: () => void
}
export type FileInfo = {
  title: string
  display: string
  current?: string
  savedAt?: number
  status: DraftStatus
  pristine: boolean
  ai?: 'running' | 'ready'
}
export type FileTab = FileInfo & {
  id: string
  seed: Seed
  starter?: boolean
  control: RefObject<FileControl | null>
}
type Deck = { open: FileTab[]; closed: FileTab[]; active: string }
type Action =
  | { type: 'activate' | 'restore'; id: string }
  | { type: 'startup'; tabs: FileTab[]; active: string }
  | { type: 'restoreSet'; tabs: FileTab[]; current: string }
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
    case 'startup':
      return open.length ? deck : { open: action.tabs, active: action.active, closed: [] }
    case 'restoreSet': {
      const restored = action.tabs.map((item) => open.find((t) => t.current === item.current) ?? item)
      const inSet = (t: FileTab) => restored.some((r) => r.current === t.current)
      const others = open.length === 1 && open[0].pristine ? [] : open.filter((t) => !inSet(t))
      const current = restored.find((t) => t.current === action.current) ?? restored[0]
      return { open: [...others, ...restored], active: current.id, closed: closed.filter((t) => !inSet(t)) }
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
async function prepare(
  title: string,
  content: Promise<unknown>,
  reference?: Reference,
  resume?: Draft,
  preferred?: FigureFormat,
) {
  const doc = developSurveys(assertFigureSchema(await content)),
    drawing = await draw(doc)
  if (reference?.keep && reference.local instanceof Blob && !reference.src)
    reference = { ...reference, src: URL.createObjectURL(reference.local) }
  const id = initialLayer(doc.marks ?? [], preferred)
  return makeTab({ title, frame: { doc, drawing, id, hidden: new Set(resume?.hidden) }, reference, resume })
}
async function emptyTab(name = tr('새 아트보드')) {
  const tab = await prepare(name, Promise.resolve(blank))
  tab.seed.empty = true
  return tab
}
const raf = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
export type DocumentWorkspace = ReturnType<typeof useDocuments>
export function useDocuments() {
  const [deck, dispatch] = useReducer(reduce, { open: [], closed: [], active: '' })
  const [link] = useState(linkedExample)
  const [rows, catalog] = useState<Entry[]>([])
  const [error, warn] = useState('')
  const [pending, work] = useState(0)
  const tabSet = useTabSet()
  const autosave = useWorkspaceSave(deck)
  const clipboard = useRef<EditorClipboard | undefined>(undefined)
  const closing = useRef(false)
  const current = deck.open.find((t) => t.id === deck.active)
  useEffect(() => {
    if (deck.open.length > 1) workspaceEvent('tabs')
    if (autosave.problem) editorError('autosave')
  }, [deck.open.length, autosave.problem])
  const restore = (id = deck.closed[0]?.id) => {
    if (id) dispatch({ type: 'restore', id })
  }
  const activate = (id: string) => dispatch({ type: 'activate', id })
  const move = (id: string, to: number) => dispatch({ type: 'move', id, to })
  const report = (id: string, info: FileInfo) => dispatch({ type: 'info', id, info })
  useEffect(() => {
    let live = true
    const saved = autosave.saved
    const count = saved?.files.length ?? 0
    // One step each for the editor bundle and the first render, plus the
    // documents to prepare. Only a library link needs to wait for the index.
    const documents = Math.max(1, count + (link ? 1 : 0))
    const total = 2 + documents + (link && !link.math ? 1 : 0)
    const entries = loadLibrary()
      .then((list) => {
        if (live) catalog(list)
        return list
      })
      .catch(() => {
        if (live) warn(tr('기출 목록을 불러올 수 없습니다.'))
        return undefined
      })
    async function fromLink() {
      if (!link) return
      if (link.mode === 'open' && !link.math && link.id === 'world-globe') {
        showStartup(tr('세계지도 예제를 여는 중…'), count + 1, total)
        const tab = await prepare(tr('세계지리 · 정사 도법'), import('../../examples/world-globe.figure.json').then(m => m.default))
        tab.seed.entry = 'example'
        return tab
      }
      if (link.math) {
        showStartup(link.shared ? tr('KICEDraw 도면을 여는 중…') : tr('수학 작도 예제를 여는 중…'), count + 1, total)
        const { mathExample, sharedMathExample } = await import('../math/files')
        const { title, figure } = link.shared ? await sharedMathExample(link.shared) : await mathExample(link.id)
        const tab = await prepare(title, Promise.resolve(figure))
        tab.seed.entry = 'example'
        return tab
      }
      showStartup(tr('기출 목록을 불러오는 중…'), count + 1, total)
      const list = await entries
      if (!live || !list) return
      // Only fetch assets whose IDs were published with this build.
      const entry = list.find((row) => row.id === link.id)
      if (!entry) {
        warn(tr('이 링크의 기출을 찾을 수 없습니다. 기출 라이브러리에서 다시 선택하세요.'))
        return
      }
      recordChoice(entry, link.mode)
      showStartup(link.mode === 'blank' ? tr('기출 원본을 불러오는 중…') : tr('기출 도판을 여는 중…'), count + 2, total)
      if (link.mode === 'blank') {
        const source = initialReference(await readOriginal(entry))
        const page = { width: source.width, height: source.height }
        return prepare(tr('{0}-재현', entry.id), Promise.resolve({ ...blank, page }), source)
      }
      const next = await prepare(entry.id, readEntry(entry), undefined, undefined, entry.format)
      next.seed.entry = entry.editable ? 'example' : 'image'
      return next
    }
    async function start() {
      const tabs: FileTab[] = []
      let active = ''
      if (saved) {
        for (const [i, item] of saved.files.entries()) {
          if (!live) return
          showStartup(tr('이전 탭 복원 중 · {0}/{1}', i + 1, count), i + 1, total)
          try {
            const draft = item.draft ? await loadDraft(item.draft) : undefined
            const tab = draft
              ? await prepare(draft.title, Promise.resolve(draft.doc), draft.reference, draft)
              : await emptyTab(item.blank)
            tab.seed.view = item.view
            tab.seed.labs = item.labs
            const frame = tab.seed.frame
            const ids = selectLayers(frame.doc, item.layers)
            frame.id = ids.at(-1) ?? ''
            if (ids.length > 1) frame.layers = ids
            if (!draft && !item.labs?.length && saved.files.length === 1) tab.starter = true
            tabs.push(tab)
            if (i === saved.active) active = tab.id
          } catch {
            /* Missing or outdated drafts need not block the other files. */
          }
        }
        if (!live) return
        const omitted = saved.files.length - tabs.length
        if (omitted) editorError('restore')
        if (tabs.some((t) => t.current)) workspaceEvent('restore')
        if (omitted)
          warn(tr('이전 작업 중 {0}개를 복원할 수 없습니다. 최근 문서에서 저장 상태를 확인하세요.', omitted))
        if (tabs.some((t) => t.current || t.seed.labs?.length) || tabs.length > 1) autosave.announce(tabs.length)
      }
      if (link) {
        try {
          const next = await fromLink()
          if (!live) return
          if (next) {
            if (tabs.length === 1 && tabs[0].starter) tabs.pop()
            tabs.push(next)
            active = next.id
          }
        } catch {
          if (!live) return
          editorError('library')
          warn(link.shared
            ? tr('KICEDraw 도면을 열 수 없습니다. 전체 링크를 다시 복사하거나 .kicedraw 원본을 열어 주세요.')
            : tr('연결된 도판을 열 수 없습니다. 기출 라이브러리에서 다시 선택하세요.'))
        }
      }
      if (!tabs.length) {
        showStartup(tr('새 아트보드를 만드는 중…'), total - 2, total)
        tabs.push({ ...(await emptyTab()), starter: true })
      }
      if (!live) return
      showStartup(tr('작업 화면을 준비하는 중…'), total - 1, total)
      const selected = tabs.find(tab => tab.id === active) ?? tabs[0]
      const library = new URLSearchParams(location.search).get('library')
      if (library !== null) selected.seed.library = { query: library.trim().slice(0, 160) }
      clearEntryLink()
      dispatch({ type: 'startup', tabs, active: selected.id })
    }
    void start().catch((e) => {
      if (live) failStartup(e)
    })
    return () => {
      live = false
    }
  }, [])
  const all = [...deck.open, ...deck.closed]
  async function open(
    title: string,
    content: Promise<unknown>,
    source?: Reference,
    resume?: Draft,
    preferred?: FigureFormat,
  ) {
    const existing = resume && deck.open.find((t) => t.current === resume.id)
    if (existing) {
      activate(existing.id)
      return
    }
    work((n) => n + 1)
    try {
      const tab = await prepare(title, content, source, resume, preferred)
      if (!resume && !source)
        tab.seed.entry = tab.seed.frame.doc.marks?.[0]?.type === 'image' ? 'image' : 'example'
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
  async function upload(files: (File & { diskToken?: string })[]) {
    if (!files.length) return
    work((n) => n + 1)
    try {
      const tabs: FileTab[] = [],
        failures: string[] = []
      for (const f of files) {
        try {
          if (/\.(kicedraw|dsl)$/i.test(f.name)) {
            const { readMathFile, mathDocument } = await import('../math/files')
            tabs.push(await prepare(f.name.replace(/\.(kicedraw|dsl)$/i, ''), readMathFile(f).then(mathDocument)))
          } else {
            const tab = await prepare(f.name.replace(/(\.figure)?\.json$/i, ''), f.text().then(JSON.parse))
            tab.seed.diskToken = f.diskToken
            tabs.push(tab)
          }
        } catch (e) {
          failures.push(f.name + ' · ' + String(e))
        }
      }
      if (tabs.length) dispatch({ type: 'insert', tabs, replaceStart: true })
      if (failures.length) {
        editorError('upload')
        warn(failures.join('\n'))
      }
    } finally {
      work((n) => n - 1)
    }
  }
  function addProposal(tab: FileTab, frame: Frame) {
    dispatch({
      type: 'insert',
      nextTo: tab.id,
      tabs: [makeTab({ title: tab.title + ' · AI', frame, entry: 'ai' })],
    })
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
        tabs: [
          makeTab({ ...seed, title: tr('{0} 사본', seed.title), reference, resume: undefined, entry: 'duplicate' }),
        ],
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
  async function saveSet() {
    if (!current || pending) return
    work((n) => n + 1)
    try {
      await ready()
      const files: RememberedFile[] = []
      for (const tab of deck.open) {
        const item = await tab.control.current?.persist()
        if (!item) {
          activate(tab.id)
          throw Error(tr('{0} 문서를 저장할 수 없어 이전 탭 구성을 유지합니다.', tab.display))
        }
        files.push(item)
      }
      tabSet.remember({ files, active: files[deck.open.indexOf(current)].id })
      workspaceEvent('save-set')
    } catch (e) {
      editorError('save-set')
      warn(String(e))
    } finally {
      work((n) => n - 1)
    }
  }
  async function openSet() {
    const saved = tabSet.saved
    if (!saved || pending) return
    work((n) => n + 1)
    try {
      const tabs: FileTab[] = []
      for (const { id, view } of saved.files) {
        const present = deck.open.find((t) => t.current === id)
        if (present) {
          tabs.push(present)
          continue
        }
        try {
          const d = await loadDraft(id)
          const next = await prepare(d.title, Promise.resolve(d.doc), d.reference, d)
          next.seed.view = view
          tabs.push(next)
        } catch {
          /* An individual draft can have been removed in another window. */
        }
      }
      if (tabs.length) {
        dispatch({ type: 'restoreSet', tabs, current: saved.active })
        workspaceEvent('open-set')
      }
      const omitted = saved.files.length - tabs.length
      if (omitted) warn(tr('저장된 탭 중 {0}개를 열 수 없습니다. 최근 문서에서 저장 상태를 확인하세요.', omitted))
    } finally {
      work((n) => n - 1)
    }
  }
  function forget(id: string) {
    try {
      tabSet.remove(id)
    } catch {
      /* The draft has already been deleted. */
    }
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
    addProposal,
    close,
    ready,
    upload,
    forget,
    clipboard,
    tabSet,
    autosave,
    saveSet,
    openSet,
    report,
    title,
    rows,
    error,
    warn,
    pending,
  }
}
