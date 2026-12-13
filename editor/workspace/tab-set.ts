import { useEffect, useState } from 'react'
import { readRulers } from '../../src/drawing/ruler-guides'
import type { StageMemory } from '../canvas/Stage'

export type ViewSettings = Pick<StageMemory, 'grid' | 'zoom' | 'pan' | 'rulers'>
export type RememberedFile = { id: string; view: ViewSettings }
export type SavedTabs = { files: RememberedFile[]; active: string }
const key = 'kice-figure.tab-set.v1'
export function readView(value: unknown): ViewSettings {
  const { zoom, pan, grid, rulers } = (value ?? {}) as Partial<ViewSettings>
  const view: ViewSettings = { grid: grid === true, rulers: readRulers(rulers) }
  if (typeof zoom === 'number' && Number.isFinite(zoom) && zoom >= 0.05 && zoom <= 10) view.zoom = zoom
  if (pan && Number.isFinite(pan.x) && Number.isFinite(pan.y)) view.pan = { x: pan.x, y: pan.y }
  return view
}
// The tab set contains only local draft IDs and editor view settings.
// Reopening reads current IndexedDB data, so it cannot overwrite a later edit.
function read(): SavedTabs | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!saved || !Array.isArray(saved.files) || !saved.files.length || typeof saved.active !== 'string') return
    const files: RememberedFile[] = []
    for (const f of saved.files) {
      if (typeof f?.id !== 'string' || files.some((t) => t.id === f.id)) continue
      files.push({ id: f.id, view: readView(f.view) })
    }
    if (files.length) return { files, active: saved.active }
  } catch {
    /* A browser with storage disabled still supports working with open files. */
  }
}
export function useTabSet() {
  const [saved, show] = useState(read)
  const [success, notify] = useState(0)
  useEffect(() => {
    const refresh = (e: StorageEvent) => {
      if (e.key === key || e.key === null) show(read())
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  useEffect(() => {
    if (!success) return
    const id = setTimeout(() => notify(0), 2900)
    return () => clearTimeout(id)
  }, [success])
  function store(next?: SavedTabs) {
    if (next) localStorage.setItem(key, JSON.stringify(next))
    else localStorage.removeItem(key)
    show(next)
  }
  function remember(next: SavedTabs) {
    store(next)
    notify(Date.now())
  }
  function remove(id: string) {
    const latest = read()
    if (!latest?.files.some((f) => f.id === id)) return
    const files = latest.files.filter((f) => f.id !== id)
    store(files.length ? { files, active: latest.active === id ? files[0].id : latest.active } : undefined)
  }
  return { saved, remember, remove, success }
}
