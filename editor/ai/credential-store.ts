import { t } from '../../src/i18n/index'
import { localFigures, unique } from '../workspace/local-figures'
export type Handle = { id: string; address: string; remember: boolean }
type Vault = { key: CryptoKey; iv: Uint8Array<ArrayBuffer>; cipher: ArrayBuffer }
export function apiBase(value: string) {
  const hint = t('Base URL을 확인하세요. HTTPS 주소 또는 로컬 서버 주소를 입력하세요.')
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
async function seal(value: string, address: string): Promise<Vault> {
  if (!crypto.subtle)
    throw Error(t('이 환경에서는 키를 암호화할 수 없습니다. HTTPS에서 열거나 이 창에서만 사용하세요.'))
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(address) },
    key,
    encoder.encode(value),
  )
  return { key, iv, cipher }
}

export function credentialStore(name: string) {
  const db = localFigures(name)
  const localKeys = new Map<string, string>()
  /** Only retrieve credentials for the exact address the user saved. Never put a
   * key in a figure, tab snapshot, model prompt, localStorage, or URL. */
  async function apiKey(h: Handle | undefined, address: string) {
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
    throw Error(t('저장한 키를 열 수 없습니다. 연결 설정에서 다시 입력해 주세요.'))
  }

  async function load<T>() {
    return db<T | undefined>(false, (meta, _, done) => {
      const req = meta.get('connection')
      req.onsuccess = () => done(req.result?.config)
    })
  }
  async function save<T extends { access?: Handle; volatile?: boolean }>(
    old: Handle | undefined,
    base: string,
    key: string | undefined,
    remember: boolean,
    options: T,
    withoutKey: (state: T) => T,
  ) {
    let access = matches(old, base) ? old : undefined,
      vault: Vault | undefined
    if (key !== undefined) {
      const value = key.trim()
      if (/[\r\n]/.test(value) || value.length > 8192) throw Error(t('API 키를 한 줄로 입력해 주세요.'))
      access = undefined
      if (value) {
        if (remember) vault = await seal(value, base)
        access = { id: unique(), address: base, remember }
      }
    }

    const next: T = { ...options, access }
    const persisted = access && !access.remember ? withoutKey({ ...next, access: undefined }) : next
    try {
      await db<void>(true, (meta, store) => {
        if (old && old.id !== access?.id) store.delete(old.id)
        if (vault && access) store.put(vault, access.id)
        meta.put({ id: 'connection', config: persisted })
      })
    } catch {
      if (vault || (old?.remember && old.id !== access?.id))
        throw Error(t('브라우저에 키를 저장하거나 지울 수 없습니다. 저장소 설정을 확인하세요.'))
      next.volatile = true
    }
    if (old && old.id !== access?.id) localKeys.delete(old.id)

    if (access && !access.remember && key !== undefined) localKeys.set(access.id, key.trim())
    return next
  }
  async function clear() {
    await db<void>(true, (meta, store) => {
      store.clear()
      meta.clear()
    })
    localKeys.clear()
  }
  return { load, apiKey, save, clear, db }
}
