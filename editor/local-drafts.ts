import { useEffect, useRef, useState } from 'react'
import type { Document } from './model'
import type { Reference } from './Reference'
import { exportSVG, type Drawing } from './render'

type Content = { doc: Document; hidden: Set<string>; drawing: Drawing }
type Entry = {
  id: string
  revision: string
  title: string
  timestamp: number
  width: number
  height: number
  count: number
  thumbnail?: Blob
  fork: boolean
}
export type Draft = Entry & { doc: Document; hidden: string[]; reference?: Reference }
export type DraftInfo = Entry
export type DraftStatus = 'empty' | 'writing' | 'saved' | 'failure' | 'fork' | 'downloaded'
const unique = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (a) => a.toString(36)).join('-')
const connect = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('kice-figure-drafts', 1)
    request.onupgradeneeded = () => {
      const db = request.result
      db.createObjectStore('recents', { keyPath: 'id' })
      db.createObjectStore('figures')
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('다른 탭에서 저장소를 사용 중입니다.'))
    request.onsuccess = () => resolve(request.result)
  })

// A small index keeps the recent-files picker from reading whole figures.
// Versions and the document always change together in one transaction.
async function transaction<T>(
  write: boolean,
  run: (index: IDBObjectStore, figures: IDBObjectStore, done: (value: T) => void) => void,
) {
  const db = await connect()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(['recents', 'figures'], write ? 'readwrite' : 'readonly')
      let result: T
      tx.onabort = () => reject(tx.error ?? new Error('저장소에 접근할 수 없습니다.'))
      tx.oncomplete = () => resolve(result)
      try {
        run(tx.objectStore('recents'), tx.objectStore('figures'), (value) => (result = value))
      } catch (error) {
        tx.abort()
        reject(error)
      }
    })
  } finally {
    db.close()
  }
}
export function recentFiles() {
  return transaction<Entry[]>(false, (index, _, done) => {
    const req = index.getAll()
    req.onsuccess = () => done((req.result as Entry[]).sort((a, b) => b.timestamp - a.timestamp))
  })
}
export async function loadDraft(id: string) {
  const draft = await transaction<Draft | undefined>(false, (index, figures, done) => {
    const meta = index.get(id),
      data = figures.get(id)
    data.onsuccess = () => done(meta.result && data.result ? { ...meta.result, ...data.result } : undefined)
  })
  if (!draft) throw Error('문서를 찾지 못했습니다. 다른 탭에서 삭제되었을 수 있습니다.')
  return draft
}
export async function deleteDraft(meta: DraftInfo) {
  const removed = await transaction<boolean>(true, (index, figures, done) => {
    const get = index.get(meta.id)
    get.onsuccess = () => {
      if (get.result?.revision !== meta.revision) return done(false)
      index.delete(meta.id)
      figures.delete(meta.id)
      done(true)
    }
  })
  if (!removed) throw Error('다른 탭에서 문서를 변경했습니다. 목록을 다시 열어 확인하세요.')
}

type Session = {
  id: string
  revision?: string
  fork: boolean
  last: Content
  title: string
  ref?: Reference
  pending: Promise<void>
  sequence: number
  failed?: boolean
}

function librarySource(ref?: Reference) {
  // A user-supplied tracing image is intentionally confined to this tab.
  return ref && /^\/library\/[\w.-]+\.png$/.test(ref.src) ? ref : undefined
}
function writeDraft(session: Session, content: Content, title: string, ref?: Reference) {
  const { doc, hidden, drawing } = content
  let thumbnail: Blob | undefined
  if (drawing.svg.length < 350000) {
    const src = hidden.size || drawing.positions?.size ? exportSVG(drawing, hidden) : drawing.svg
    thumbnail = new Blob([src], { type: 'image/svg+xml' })
  }
  const body = { doc, hidden: Array.from(hidden), reference: librarySource(ref) }
  return transaction<Entry>(true, (index, figures, done) => {
    const request = index.get(session.id)
    request.onsuccess = () => {
      // Concurrent changes must never replace a newer edit from another tab.
      const conflict = session.revision !== request.result?.revision
      const meta: Entry = {
        id: conflict ? unique() : session.id,
        revision: unique(),
        fork: session.fork || conflict,
        title,
        timestamp: Date.now(),
        width: drawing.width,
        height: drawing.height,
        count: doc.marks?.length ?? 0,
        thumbnail,
      }
      index.put(meta)
      figures.put(body, meta.id)
      done(meta)
    }
  })
}
export function useLocalDrafts(content: Content | undefined, title: string, ref: Reference | undefined) {
  const session = useRef<Session | undefined>(undefined)
  const [status, show] = useState<DraftStatus>('empty')
  const [current, identify] = useState<string>()
  function start(frame: Content, name: string, source?: Reference, resume?: Draft) {
    session.current = {
      id: resume?.id ?? unique(),
      revision: resume?.revision,
      fork: resume?.fork ?? false,
      last: frame,
      title: name,
      ref: source,
      pending: Promise.resolve(),
      sequence: 0,
    }
    show(resume ? 'saved' : 'empty')
    identify(resume?.id)
  }
  function save() {
    const s = session.current
    if (!s || !content) return
    s.last = content
    s.title = title
    s.ref = ref
    const n = ++s.sequence
    show('writing')
    s.pending = s.pending.then(async () => {
      // Consecutive drags may render faster than storage can commit.
      if (n !== s.sequence) return
      try {
        const meta = await writeDraft(s, content, title, ref)
        s.id = meta.id
        s.revision = meta.revision
        s.fork = meta.fork
        s.failed = false
        if (session.current === s && s.sequence === n) {
          identify(meta.id)
          show(meta.fork ? 'fork' : 'saved')
        }
      } catch {
        if (session.current === s && s.sequence === n) {
          s.failed = true
          show('failure')
        }
      }
    })
    return s.pending
  }
  useEffect(() => {
    const s = session.current
    if (!s || !content) return
    if (
      s.last.doc !== content.doc ||
      s.last.hidden !== content.hidden ||
      s.title !== title ||
      ((s.revision || s.sequence) && librarySource(s.ref) !== librarySource(ref))
    )
      void save()
  }, [content?.doc, content?.hidden, title, ref])
  useEffect(() => {
    if (status !== 'failure' && status !== 'writing') return
    const check = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', check)
    return () => window.removeEventListener('beforeunload', check)
  }, [status])
  async function persist() {
    const s = session.current
    if (!s || !content) return
    if (
      !s.revision ||
      s.failed ||
      s.last.doc !== content.doc ||
      s.last.hidden !== content.hidden ||
      s.title !== title ||
      librarySource(s.ref) !== librarySource(ref)
    )
      await save()
    await s.pending
    if (session.current === s && s.revision && !s.failed) return s.id
  }
  function forget(id: string) {
    if (id === session.current?.id && content) start(content, title, ref)
  }
  function backedUp() {
    if (status === 'failure') show('downloaded')
  }
  return {
    start,
    current,
    persist,
    status,
    save,
    forget,
    backedUp,
    ready: () => session.current?.pending ?? Promise.resolve(),
  }
}
