import { useEffect, useState } from 'react'

const keys = { saved: 'kice-figure.library.starred', recent: 'kice-figure.library.recent' }
export type Shelf = keyof typeof keys

function read(key: Shelf, fallback: string[] = []) {
  try {
    const stored = localStorage.getItem(keys[key])
    if (!stored) return []
    const parsed: unknown = JSON.parse(stored)
    if (Array.isArray(parsed)) return [...new Set(parsed.filter((id): id is string => typeof id === 'string'))]
  } catch {
    // Browsing and starring still work with storage disabled.
  }
  return fallback
}

export function useCollections() {
  const [saved, save] = useState<string[]>(() => read('saved'))
  const [recent, remember] = useState<string[]>(() => read('recent'))
  const [temporary, session] = useState(false)
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === keys.saved || !e.key) save(read('saved'))
      if (e.key === keys.recent || !e.key) remember(read('recent'))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  function write(key: Shelf, next: string[]) {
    if (key === 'saved') save(next)
    else remember(next)
    try {
      if (next.length) localStorage.setItem(keys[key], JSON.stringify(next))
      else localStorage.removeItem(keys[key])
    } catch {
      session(true)
    }
  }
  function toggle(id: string) {
    const list = temporary ? saved : read('saved', saved)
    write('saved', list.includes(id) ? list.filter((item) => item !== id) : [id, ...list])
  }
  function visit(id: string) {
    const list = temporary ? recent : read('recent', recent)
    write('recent', [id, ...list.filter((item) => item !== id)].slice(0, 48))
  }
  return { saved, recent, toggle, visit, temporary, clearRecent: () => write('recent', []) }
}
