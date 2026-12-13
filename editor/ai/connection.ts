import { useEffect, useSyncExternalStore } from 'react'
import { localFigures, unique } from '../workspace/local-figures'
import type { OutputMode } from '../../src/assistant/output'
import { validModel, type Wire } from '../../src/assistant/protocol'

export type Configuration = {
  channel: 'api' | 'chatgpt'
  base: string
  model: string
  wire: Wire
  stream: boolean
  output: OutputMode
  account?: string
  planModel: string
  reviews: number
  examples: number
  lookup: 'attach' | 'submit' | 'off'
}
type Handle = { id: string; address: string; remember: boolean }
type Vault = { key: CryptoKey; iv: Uint8Array<ArrayBuffer>; cipher: ArrayBuffer }
export type Connection = Configuration & {
  access?: Handle
  configured: boolean
  volatile?: boolean
  loading?: boolean
}
const db = localFigures('figure-studio-connections')
const initial: Connection = {
  configured: false,
  channel: 'api',
  base: 'https://api.openai.com/v1',
  wire: 'chat',
  model: 'gpt-4.1-mini',
  stream: true,
  output: 'auto',
  planModel: '',
  reviews: 1,
  examples: 3,
  lookup: 'attach',
}
export function modelName(c: Configuration) {
  return c.channel === 'api' ? c.model : c.planModel
}
export function apiBase(value: string) {
  const hint = 'Base URL을 확인하세요. HTTPS 주소 또는 로컬 서버 주소를 입력하세요.'
  let u: URL
  try {
    u = new URL(value.trim())
  } catch {
    throw Error(hint)
  }
  const loopback = ['127.0.0.1', '[::1]', 'localhost'].includes(u.hostname)
  if (
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    !(u.protocol === 'https:' || (u.protocol === 'http:' && loopback))
  )
    throw Error(hint)
  u.pathname = u.pathname.replace(/\/+$/, '').replace(/\/(?:chat\/completions|responses|models)$/, '')
  if (u.hostname === 'api.openai.com' && u.pathname === '/') u.pathname = '/v1'
  return u.href.replace(/\/+$/, '')
}
export function matches(h: Handle | undefined, base: string) {
  try {
    return !!h && h.address === apiBase(base)
  } catch {
    return false
  }
}
const encoder = new TextEncoder()
const localKeys = new Map<string, string>()
async function seal(value: string, address: string): Promise<Vault> {
  if (!crypto.subtle)
    throw Error('이 환경에서는 키를 암호화할 수 없습니다. HTTPS에서 열거나 이 창에서만 사용하세요.')
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(address) },
    key,
    encoder.encode(value),
  )
  return { key, iv, cipher }
}
/** Only retrieve credentials for the exact address the user saved. Never put a
 * key in a figure, tab snapshot, model prompt, localStorage, or URL. */
export async function apiKey(h: Handle | undefined, address: string) {
  if (!h || !matches(h, address)) return ''
  const key = !h.remember ? localKeys.get(h.id) : undefined
  if (key) return key
  if (h.remember) {
    try {
      const entry = await db<Vault | undefined>(false, (_, store, done) => {
        const task = store.get(h.id)
        task.onsuccess = () => done(task.result)
      })
      if (entry) {
        const data = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: entry.iv, additionalData: encoder.encode(h.address) },
          entry.key,
          entry.cipher,
        )
        return new TextDecoder().decode(data)
      }
    } catch {}
  }
  throw Error('저장한 키를 열 수 없습니다. 연결 설정에서 다시 입력해 주세요.')
}

let config: Connection = { ...initial, loading: true },
  loading: Promise<void> | undefined
const listeners = new Set<() => void>()
function publish(next: Connection) {
  config = next
  listeners.forEach((f) => f())
}
function subscribe(f: () => void) {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}
export function loadConnection() {
  return (loading ??= db<Connection | undefined>(false, (meta, _, done) => {
    const read = meta.get('connection')
    read.onsuccess = () => done(read.result?.config)
  })
    .then((c) => {
      if (config.loading) publish({ ...initial, ...c, loading: false })
    })
    .catch(() => {
      publish({ ...initial, volatile: true })
    }))
}
export function useConnection() {
  useEffect(() => {
    void loadConnection()
  }, [])
  return useSyncExternalStore(subscribe, () => config)
}
export async function saveConnection(c: Configuration, key?: string, remember = true) {
  await loadConnection()
  const base = apiBase(c.base)
  const model = c.model.trim(),
    planModel = c.planModel.trim()
  if (!validModel(c.channel === 'api' ? model : planModel)) throw Error('사용할 모델을 입력해 주세요.')
  if (c.channel === 'chatgpt' && !c.account) throw Error('먼저 ChatGPT에 로그인해 주세요.')
  const old = config.access
  let access = matches(old, base) ? old : undefined,
    vault: Vault | undefined
  if (key !== undefined) {
    const value = key.trim()
    if (/[\r\n]/.test(value) || value.length > 8192) throw Error('API 키를 한 줄로 입력해 주세요.')
    access = undefined
    if (value) {
      if (remember) vault = await seal(value, base)
      access = { id: unique(), address: base, remember }
      if (!remember) localKeys.set(access.id, value)
    }
  }
  const next: Connection = {
    configured: true,
    channel: c.channel,
    base,
    model,
    planModel,
    wire: c.wire,
    stream: c.stream,
    output: c.output,
    access,
    account: c.account,
    reviews: c.reviews,
    examples: c.examples,
    lookup: c.lookup,
  }
  const persisted =
    access && !access.remember ? { ...next, access: undefined, configured: c.channel !== 'api' } : next
  try {
    await db<void>(true, (meta, store) => {
      if (old && old.id !== access?.id) store.delete(old.id)
      if (vault && access) store.put(vault, access.id)
      meta.put({ id: 'connection', config: persisted })
    })
  } catch {
    if (vault || (old?.remember && old.id !== access?.id))
      throw Error('브라우저에 키를 저장하거나 지울 수 없습니다. 저장소 설정을 확인하세요.')
    next.volatile = true
  }
  if (old && old.id !== access?.id) localKeys.delete(old.id)
  publish(next)
  return next
}
export async function disconnectPlan(id: string) {
  await loadConnection()
  if (config.account !== id) return
  const next = {
    ...config,
    account: undefined,
    planModel: '',
    configured: config.channel === 'api' && config.configured,
  }
  const persisted = next.access && !next.access.remember ? { ...next, access: undefined, configured: false } : next
  try {
    await db<void>(true, (meta) => {
      meta.put({ id: 'connection', config: persisted })
    })
  } catch {
    next.volatile = true
  }
  publish(next)
}
export async function clearConnection() {
  await loadConnection()
  await db<void>(true, (meta, store) => {
    store.clear()
    meta.clear()
  })
  localKeys.clear()
  publish({ ...initial })
}
