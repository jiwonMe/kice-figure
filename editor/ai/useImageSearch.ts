import { t as tr } from '../../src/i18n/index'
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { readQueries } from '../../src/assistant/protocol'
import { matchImages, descriptorSize, type VisualRow, type Match } from '../../src/assistant/visual'
import type { Connection } from './connection'
import { ProviderError } from '../../src/assistant/wire'
import { complete } from './transport'
import type { Attachment } from './useImageInputs'

let index: Promise<VisualRow[]> | undefined
function visualIndex() {
  return (index ??= fetch('/library/images.json', { signal: AbortSignal.timeout(8000) })
    .then(async (r) => {
      if (!r.ok) throw Error()
      const rows: Record<string, string> = await r.json()
      return Object.entries(rows)
        .map(([id, packed]) => ({ id, signature: Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)) }))
        .filter((v) => v.signature.length === descriptorSize)
    })
    .catch(() => {
      index = undefined
      return []
    }))
}

type Ticket = {
  query?: string
  done: boolean
  error?: string
  finished: Promise<void>
  controller: AbortController
  tokens?: number
}
type Props = {
  active: boolean
  enabled: boolean
  pending: boolean
  files: Attachment[]
  connection: Connection
  busy: boolean
  present: boolean
}
export type ImageSearch = { matches: Match[]; queries: string[]; problem?: string }
const none: ImageSearch = { matches: [], queries: [] }
const message = tr('이미지 검색어를 가져오지 못했습니다. 사진 유사도와 입력한 설명으로 찾습니다.')

/** One shared request for a batch. If Send wins the debounce race it takes
 * the same ticket. Reviews, subsequent prompts, and tab switches never upload
 * an unchanged photo again for query extraction. */
export function useImageSearch({ active, enabled, pending, files, connection, busy, present }: Props) {
  const cache = useRef(new Map<string, Ticket>()).current
  const [revision, update] = useReducer((x: number) => x + 1, 0)
  const [visual, set] = useState<{ files: Attachment[]; matches: Match[] }>()
  const [override, edit] = useState<{ files: Attachment[]; value: string }>()
  const on = enabled && files.length > 0
  const remote = on && connection.configured && connection.lookup !== 'off'
  const immediate = remote && connection.lookup === 'attach'
  const customized = override?.files === files ? override.value : undefined
  function stop() {
    for (const t of cache.values()) if (!t.done) t.controller.abort()
  }
  useEffect(() => () => stop(), [])
  useEffect(() => {
    const ids = new Set(files.map((f) => f.id))
    for (const [id, t] of cache) {
      if (ids.has(id)) continue
      cache.delete(id)
      if (!t.done && ![...cache.values()].some((other) => t.controller === other.controller)) t.controller.abort()
    }
    if (!present || !remote) stop()
    if (!files.length) {
      set(undefined)
      edit(undefined)
    }
  }, [files, remote, present])
  const search = useMemo(() => {
    if (!on || pending) return
    return visualIndex().then((rows) =>
      matchImages(
        rows,
        files.map((v) => v.signature),
      ),
    )
  }, [files, on, pending])
  useEffect(() => {
    let live = true
    void search?.then((matches) => {
      if (live) set({ files, matches })
    })
    return () => {
      live = false
    }
  }, [search])
  function start(retry = false) {
    if (!remote || pending || !present) return
    const fresh = files.filter((f) => !cache.has(f.id) || (retry && cache.get(f.id)?.error))
    if (!fresh.length) return
    const controller = new AbortController()
    const tickets = fresh.map((f) => {
      const task: Ticket = { controller, done: false, finished: Promise.resolve() }
      cache.set(f.id, task)
      return task
    })
    const finished = complete(
      connection,
      { stage: 'image-query', attachments: fresh.map((f) => f.src) },
      () => {},
      AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]),
    )
      .then((result) => {
        controller.signal.throwIfAborted()
        const queries = readQueries(result.text, fresh.length)
        tickets.forEach((t, i) => {
          t.query = queries[i]
        })
        tickets[0].tokens = (result.input ?? 0) + (result.output ?? 0)
      })
      .catch((e) => {
        const legacy = !window.figureStudio && connection.channel === 'chatgpt' && e instanceof ProviderError && e.kind === 'request'
        for (const t of tickets)
          t.error = controller.signal.aborted
            ? tr('이미지 검색을 중지했습니다.')
            : legacy
              ? tr('검색 요청이 거절됐습니다. AI 연결 설정에서 연결 프로그램을 업데이트하거나 모델을 확인하세요.')
              : message
      })
      .finally(() => {
        for (const t of tickets) t.done = true
        if (fresh.some((f) => cache.has(f.id))) update()
      })
    tickets.forEach((t) => (t.finished = finished))
    update()
  }
  useEffect(() => {
    if (!immediate || !active || busy || pending || !present || customized !== undefined) return
    const timer = setTimeout(() => start(), 550)
    return () => clearTimeout(timer)
  }, [immediate, active, busy, pending, files, present, connection, customized])
  function entries() {
    return remote ? files.flatMap((f) => cache.get(f.id) ?? []) : []
  }
  function queries() {
    if (!on) return []
    if (customized !== undefined) return customized.trim() ? [customized.trim()] : []
    return [...new Set(entries().flatMap((t) => (t.query ? [t.query] : [])))]
  }
  const result = useMemo<ImageSearch>(
    () => (on ? { matches: visual?.files === files ? visual.matches : [], queries: queries() } : none),
    [visual, files, revision, customized, on, remote],
  )
  const jobs = entries()
  const tokens = jobs.reduce((n, t) => n + (t.tokens ?? 0), 0)
  const running = jobs.some((t) => !t.done)
  const problem = jobs.find((t) => t.error)?.error
  const waiting = remote && jobs.length < files.length
  async function ready(signal: AbortSignal): Promise<ImageSearch> {
    signal.throwIfAborted()
    if (!on) return none
    if (customized === undefined) start()
    const cancel = () => stop()
    signal.addEventListener('abort', cancel, { once: true })
    try {
      const launched = entries()
      await Promise.all(launched.map((t) => t.finished))
      const matches = await search
      signal.throwIfAborted()
      return { matches: matches ?? [], queries: queries(), problem: launched.find((t) => t.error)?.error }
    } finally {
      signal.removeEventListener('abort', cancel)
    }
  }
  return {
    on,
    tokens,
    immediate,
    waiting,
    running,
    problem,
    ready,
    stop,
    result,
    run: () => start(true),
    edit: (value: string) => edit({ files, value: value.slice(0, 250) }),
    reset: () => edit(undefined),
    custom: customized !== undefined,
    done: jobs.length > 0 && !waiting && !running,
  }
}
