import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { readView, type ViewSettings } from './tab-set'
import type { FileTab } from './useDocuments'
import type { SavedLabs } from '../lab/autosave'

// Document bytes live only in IndexedDB. Keep the frequent pan/selection updates
// small, and let the reload of each browser tab take precedence over the last
// workspace used anywhere in this browser. The explicit saved tab set is separate.
const key = 'kice-figure.workspace.v1'
const preference = 'kice-figure.reopen.v1'
type Place = { draft?: string; blank?: string; view: ViewSettings; layers: string[]; labs?: SavedLabs }
type Layout = { files: Place[]; active: number }
type Documents = { open: FileTab[]; active: string }

function store(area: 'sessionStorage' | 'localStorage', name: string, value: string) {
  try {
    window[area].setItem(name, value)
    return true
  } catch {
    return false
  }
}
function read(area: 'sessionStorage' | 'localStorage', name: string) {
  try {
    return window[area].getItem(name)
  } catch {
    return null
  }
}
function previous(): Layout | undefined {
  try {
    const value = JSON.parse(read('sessionStorage', key) ?? read('localStorage', key) ?? 'null')
    if (!Array.isArray(value?.files) || !value.files.length) return
    const files: Place[] = []
    const ids = new Set<string>()
    let active = 0
    for (const [index, entry] of value.files.entries()) {
      if (!entry || typeof entry !== 'object') continue
      const draft = typeof entry.draft === 'string' && entry.draft.length < 150 ? entry.draft : undefined
      const blank = typeof entry.blank === 'string' ? entry.blank.slice(0, 180) : undefined
      if ((!draft && !blank) || (draft && ids.has(draft))) continue
      if (draft) ids.add(draft)
      if (index === value.active) active = files.length
      const valid = (id: unknown) => typeof id === 'string' && id.length <= 200 && /^\d+(\.\d+)*$/.test(id)
      const layers = Array.isArray(entry.layers) ? entry.layers.filter(valid) : []
      const labs = Array.isArray(entry.labs) ? entry.labs : undefined
      files.push({ draft, blank, view: readView(entry.view), layers, labs })
    }
    if (files.length) return { active, files }
  } catch {
    /* A damaged workspace index must never prevent opening a new file. */
  }
}
function capture({ open, active }: Documents): Layout | undefined {
  if (!open.length) return
  const files: Place[] = []
  let index = 0
  for (const tab of open) {
    // A first write has no usable draft ID yet. Do not replace the previous
    // good index with an incomplete one while this transaction commits.
    if (!tab.current && tab.status === 'writing') return
    const snapshot = tab.control.current?.snapshot()
    if (!snapshot) return
    const { frame, view, title } = snapshot
    if (!tab.current && (!tab.seed.empty || frame.doc !== tab.seed.frame.doc)) continue
    if (active === tab.id) index = files.length
    files.push({
      ...(tab.current ? { draft: tab.current } : { blank: title }),
      view: view ?? {},
      labs: snapshot.labs,
      layers: frame.layers ?? (frame.id ? [frame.id] : []),
    })
  }
  return { active: index, files }
}
const enabled = () => read('localStorage', preference) !== 'off'
export function useWorkspaceSave(deck: Documents) {
  const [reopen, enable] = useState(enabled)
  const [saved] = useState(() =>
    reopen && !new URL(location.href).searchParams.has('new') ? previous() : undefined,
  )
  const [problem, problemIs] = useState(false)
  const [restored, announce] = useState(0)
  const latest = useRef(deck)
  const timer = useRef<number | undefined>(undefined)
  const last = useRef<string | undefined>(undefined)
  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    const layout = capture(latest.current)
    if (!layout) return
    const text = JSON.stringify(layout)
    if (last.current === text) return
    const owned = store('sessionStorage', key, text)
    // A new empty window is not an edit to the last nonempty workspace.
    const initialBlank = last.current === undefined && layout.files.length <= 1 &&
      !layout.files[0]?.draft && !layout.files[0]?.labs?.length
    const shared = initialBlank || store('localStorage', key, text)
    if (owned && shared) last.current = text
    problemIs(!owned || !shared)
  }, [])
  const changed = useCallback(() => {
    if (timer.current === undefined) timer.current = window.setTimeout(flush, 140)
  }, [flush])
  useLayoutEffect(() => {
    latest.current = deck
    flush()
  }, [deck, flush])
  useEffect(() => {
    const url = new URL(location.href)
    if (url.searchParams.has('new')) {
      url.searchParams.delete('new')
      history.replaceState(history.state, '', url)
    }
    const storage = (e: StorageEvent) => {
      if (!e.key || e.key === preference) enable(enabled())
    }
    const hidden = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('storage', storage)
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.clearTimeout(timer.current)
      window.removeEventListener('storage', storage)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [flush])
  useEffect(() => {
    if (!restored) return
    const id = setTimeout(() => announce(0), 3500)
    return () => clearTimeout(id)
  }, [restored])
  function toggle(value: boolean) {
    if (store('localStorage', preference, value ? 'on' : 'off')) enable(value)
    else problemIs(true)
  }
  return { changed, flush, toggle, saved, reopen, restored, announce, problem }
}
