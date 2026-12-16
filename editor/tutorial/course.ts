import { useEffect, useState } from 'react'
import catalog from '../../tutorials/science28/catalog.json'

export const { films, boards, bundles, sources, frames } = catalog
export type Board = typeof boards[number]
export type Film = typeof films[number]
export type Cue = { board?: string; step?: number; action: string; words: string; start: number; stop: number }
export type Chapter = { label: string; tip: string; words: string; time: string; start: number; end: number; at: number }
export type Point = [number, number]
export type Step = {
  kind: 'key' | 'file' | 'click' | 'dbl' | 'drag' | 'free' | 'point' | 'type' | 'write' | 'paste'
  label: string
  before: string
  after: string
  entry?: string
  point?: Point
  box?: [number, number, number, number]
  trace?: Point[]
  value?: string
  key?: string
  file?: string
  modifier?: string
  table?: number
}
export type Table = { title: string; text: string; step: number; file: string }
export type Lesson = {
  chapters: Chapter[]
  steps: Step[]
  tables: Table[]
  size: [number, number]
  layers: number
  paths: number
  images: number
  score: { within2Output: number; within2Reference: number }
  ai: string
}

export const assets = '/tutorial-assets/'
export const cover = (part: number) => assets + 'covers/' + part + '.webp'
export const original = (b: Board) => '/library/' + b.ref + '.png'
export const result = (b: Board) => assets + 'png/' + b.id + '.png'
export const editURL = (b: Board, blank = false) => '/editor?' + (blank ? 'recreate=' : 'figure=') + b.ref
export const bound = (x: number, max: number) => Math.min(max, Math.max(0, x || 0))

// Only a selected lesson fetches action history. The other 38 stay on disk.
export function useResource<T>(path: string) {
  const [state, store] = useState<{ data?: T; failed?: boolean }>({})
  useEffect(() => {
    const controller = new AbortController()
    fetch(assets + path + '.json', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error('Missing course data')
        const data = await response.json()
        if (!controller.signal.aborted) store({ data })
      })
      .catch(() => { if (!controller.signal.aborted) store({ failed: true }) })
    return () => controller.abort()
  }, [path])
  return state
}
