import { useEffect, useSyncExternalStore } from 'react'
import { apiBase, apiKey, type Connection, useConnection } from '../ai/connection'
import { credentialStore, matches, type Handle } from '../ai/credential-store'
import { unique } from '../workspace/local-figures'
import {
  artModels,
  routerBase,
  openAIBase,
  imageRequest,
  readIllustration,
  type ArtWire,
  type IllustrationRequest,
} from '../../src/illustration/image-api'
import { validModel } from '../../src/assistant/protocol'

const store = credentialStore('figure-studio-illustration')
type Source = 'separate' | 'shared'
export type ArtProfile = {
  source: Source
  wire: ArtWire
  model: string
  base: string
  access?: Handle
  owner?: string
  volatile?: boolean
  configured?: boolean
}
export const configuredApi = (c: Connection) => c.channel === 'api' && c.configured
export function defaultImageServer(ai: Connection): ArtProfile {
  const shared = configuredApi(ai)
  const base = shared ? ai.base : routerBase
  const wire = base === routerBase ? 'openrouter' : 'images'
  return { source: shared ? 'shared' : 'separate', base, wire, model: artModels[wire], configured: shared }
}
export function imageBase(value: string) {
  const base = apiBase(value).replace(/\/images(?:\/generations|\/edits|\/models)?$/, '')
  return base === 'https://openrouter.ai' ? routerBase : base
}
let state: { profile?: ArtProfile; loading: boolean } = { loading: true }
let ready: Promise<void> | undefined
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
function update(profile?: ArtProfile) {
  state = { profile, loading: false }
  listeners.forEach((fn) => fn())
}
export function useArtConnection() {
  const ai = useConnection()
  const { profile, loading } = useSyncExternalStore(subscribe, () => state)
  useEffect(() => {
    ready ??= store
      .load<ArtProfile>()
      .then(update)
      .catch(() => update())
  }, [])
  const current = profile ?? defaultImageServer(ai)
  const active =
    current.source === 'shared'
      ? configuredApi(ai) && current.base === ai.base && current.configured
      : current.configured
  async function save(p: ArtProfile, key: string | undefined, remember: boolean) {
    const shared = p.source === 'shared'
    const base = shared ? ai.base : imageBase(p.base)
    if (shared && !configuredApi(ai)) throw Error('먼저 도판 AI에서 API를 연결하세요.')
    if (!validModel(p.model) || /\s/.test(p.model.trim())) throw Error('사용할 이미지 모델 ID를 확인하세요.')
    if (!shared && !key?.trim() && !matches(profile?.access, base) && [openAIBase, routerBase].includes(base))
      throw Error('이미지 API 키를 입력하세요.')
    const next = await store.save<ArtProfile>(
      profile?.access,
      base,
      shared ? '' : key,
      remember,
      {
        base,
        source: p.source,
        wire: p.wire,
        model: p.model.trim(),
        owner: profile?.owner ?? unique(),
        configured: true,
      },
      (q) => ({ ...q, configured: false }),
    )
    update(next)
  }
  async function clear() {
    await store.clear()
    update(undefined)
  }
  async function run(req: Omit<IllustrationRequest, 'wire' | 'model' | 'owner'>, signal: AbortSignal) {
    if (!active) throw Error('이미지 연결을 확인하세요.')
    const { model, wire, source, base } = current
    const key = source === 'shared' ? await apiKey(ai.access, base) : await store.apiKey(current.access, base)
    if (!key && (base === routerBase || base === openAIBase)) throw Error('이미지 API 키를 입력하세요.')
    const { path, json, form } = imageRequest({
      ...req,
      wire,
      model,
      ...(base === openAIBase && { owner: current.owner ?? (await localOwner()) }),
    })
    const res = await send(base + path, key, signal, form ?? JSON.stringify(json))
    const data = await res.json().catch(() => null)
    return readIllustration(data)
  }
  async function list(p: ArtProfile, typed?: string, signal?: AbortSignal) {
    const shared = p.source === 'shared'
    const base = shared ? ai.base : imageBase(p.base)
    const key = shared ? await apiKey(ai.access, base) : (typed ?? (await store.apiKey(profile?.access, base)))
    const path = p.wire === 'openrouter' ? '/images/models' : '/models'
    const res = await send(base + path, key, signal ?? AbortSignal.timeout(12000))
    const packet = await res.json().catch(() => null)
    const models = Array.isArray(packet?.data) ? packet.data : []
    const ids: string[] = models
      .filter(
        (x: any) =>
          !Array.isArray(x?.architecture?.output_modalities) || x.architecture.output_modalities.includes('image'),
      )
      .map((q: any) => q?.id ?? q)
      .filter(validModel)
    return Array.from(new Set(ids)).sort(
      (a, b) =>
        Number(!/image|banana|flux/i.test(a)) - Number(!/image|banana|flux/i.test(b)) || a.localeCompare(b),
    )
  }
  return { current, loading: loading || ai.loading, active, save, clear, run, list, ai }
}
export type ArtConnection = ReturnType<typeof useArtConnection>
// Installation-scoped, random and never derived from a name, file, or credential.
let fallback: string | undefined
async function localOwner() {
  const slot = 'figure.image.safety'
  try {
    const raw = localStorage.getItem(slot)
    if (raw && /^[a-z0-9-]{8,64}$/.test(raw)) return raw
    const id = unique()
    localStorage.setItem(slot, id)
    return id
  } catch {
    return (fallback ??= unique())
  }
}
async function send(address: string, key: string, signal: AbortSignal, body?: string | FormData) {
  const expiry = AbortSignal.timeout(body ? 240000 : 16000)
  let response: Response
  try {
    response = await fetch(address, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(typeof body === 'string' && { 'Content-Type': 'application/json' }),
        ...(key && { Authorization: 'Bearer ' + key }),
      },
      body,
      signal: AbortSignal.any([signal, expiry]),
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    })
  } catch {
    signal.throwIfAborted()
    if (expiry.aborted)
      throw Error('응답 시간이 초과됐습니다. 다시 요청하기 전에 제공처에서 처리 내역을 확인하세요.')
    throw Error('이미지 서버에 연결할 수 없습니다. Base URL과 브라우저 요청 허용 여부를 확인하세요.')
  }
  if (!response.ok) {
    const s = response.status
    const hint =
      s === 401 || s === 403
        ? 'API 키와 이미지 모델 사용 권한을 확인하세요.'
        : s === 402
          ? '이미지 API 잔액을 확인하세요.'
          : s === 429
            ? '이용 한도에 도달했습니다. 잠시 후 다시 시도하세요.'
            : s === 413
              ? '참고 이미지가 너무 큽니다.'
              : s >= 500
                ? '제공처가 요청을 완료하지 못했습니다.'
                : '요청 방식, 모델 ID, 화면 비율과 참고 이미지 지원 여부를 확인하세요.'
    throw Error('이미지 API ' + s + ' · ' + hint)
  }
  return response
}
