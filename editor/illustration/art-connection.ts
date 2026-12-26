import { t } from '../../src/i18n/index'
import { combineChoices, imageChoices, guessWire, type ImageChoice } from '../../src/illustration/model-catalog'
import { useEffect, useState, useSyncExternalStore } from 'react'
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
  auto?: boolean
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
  const base = shared ? ai.base : openAIBase
  const wire = base === routerBase ? 'openrouter' : 'images'
  return {
    source: shared ? 'shared' : 'separate',
    base,
    wire,
    auto: true,
    model: artModels[wire],
    configured: shared,
  }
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
  const selected = profile ?? defaultImageServer(ai)
  const [picking, switching] = useState(false)
  const [catalog, receive] = useState<{ key: string; models: ImageChoice[] }>()
  const identity = JSON.stringify([
    selected.base,
    selected.source,
    selected.source === 'shared' ? ai.access?.id : selected.access?.id,
  ])
  const models = catalog?.key === identity ? catalog.models : []
  const recommended = profile
    ? undefined
    : (models.find((q) => q.id === selected.model) ??
      models.find((q) => q.family === 'banana' || q.family === 'gpt') ??
      models[0])
  const current: ArtProfile = recommended
    ? { ...selected, model: recommended.id, wire: recommended.wire }
    : selected.auto
      ? { ...selected, wire: guessWire(selected.base, selected.model, models) }
      : selected

  const active =
    current.source === 'shared'
      ? configuredApi(ai) && current.base === ai.base && current.configured
      : current.configured
  async function save(p: ArtProfile, key: string | undefined, remember: boolean) {
    const shared = p.source === 'shared'
    const base = shared ? ai.base : imageBase(p.base)
    if (shared && !configuredApi(ai)) throw Error(t('먼저 도판 AI에서 API를 연결하세요.'))
    if (!validModel(p.model) || /\s/.test(p.model.trim())) throw Error(t('사용할 이미지 모델 ID를 확인하세요.'))
    if (!shared && !key?.trim() && !matches(profile?.access, base) && [openAIBase, routerBase].includes(base))
      throw Error(t('이미지 API 키를 입력하세요.'))
    const next = await store.save<ArtProfile>(
      profile?.access,
      base,
      shared ? '' : key,
      remember,
      {
        base,
        source: p.source,
        wire: p.wire,
        auto: p.auto,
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
    if (!active) throw Error(t('이미지 연결을 확인하세요.'))
    const { model, wire, source, base } = current
    const key = source === 'shared' ? await apiKey(ai.access, base) : await store.apiKey(current.access, base)
    if (!key && (base === routerBase || base === openAIBase)) throw Error(t('이미지 API 키를 입력하세요.'))
    const { path, json, form } = imageRequest({
      ...req,
      wire,
      model,
      family: models.find((m) => m.id === model)?.family,
      ...(base === openAIBase && { owner: current.owner ?? (await localOwner()) }),
    })
    const res = await send(base + path, key, signal, form ?? JSON.stringify(json))
    const data = await res.json().catch(() => null)
    return readIllustration(data)
  }
  async function list(p: ArtProfile, typed?: string, signal?: AbortSignal) {
    const shared = p.source === 'shared'
    const base = shared ? ai.base : imageBase(p.base)
    if (shared && (!configuredApi(ai) || p.base !== base)) throw Error(t('도판 AI의 API 연결을 다시 선택하세요.'))
    const key = shared ? await apiKey(ai.access, base) : (typed ?? (await store.apiKey(profile?.access, base)))
    const get = async (images: boolean) => {
      const res = await send(
        base + (images ? '/images/models' : '/models'),
        key,
        signal ?? AbortSignal.timeout(12000),
      )
      return imageChoices(await res.json(), base, images)
    }
    if (base !== routerBase && p.wire !== 'openrouter') return combineChoices(await get(false))
    const both = await Promise.allSettled([get(true), get(false)])
    const lists = both.flatMap((q) => (q.status === 'fulfilled' ? [q.value] : []))
    if (!lists.length) throw (both[0] as PromiseRejectedResult).reason
    return combineChoices(...lists)
  }
  const discovering = !!active && catalog?.key !== identity
  useEffect(() => {
    if (!active || loading || ai.loading || !discovering) return
    const ctrl = new AbortController()
    const resolve = (models: ImageChoice[]) => {
      if (!ctrl.signal.aborted) receive({ key: identity, models })
    }
    void list(selected, undefined, ctrl.signal).then(resolve, () => resolve([]))
    return () => ctrl.abort()
  }, [identity, active, loading, ai.loading, discovering])
  async function pick(model: string) {
    if (!active || picking || model === current.model) return
    switching(true)
    try {
      const wire = current.auto ? guessWire(current.base, model, models) : current.wire
      await save({ ...current, model, wire }, undefined, !!current.access?.remember)
    } finally {
      switching(false)
    }
  }
  const busy = loading || ai.loading || picking || (discovering && current.auto)
  return {
    current,
    loading: loading || ai.loading,
    busy,
    active,
    save,
    clear,
    run,
    list,
    ai,
    models,
    pick,
    discovering,
  }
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
      throw Error(t('응답 시간이 초과됐습니다. 다시 요청하기 전에 제공처에서 처리 내역을 확인하세요.'))
    throw Error(t('이미지 서버에 연결할 수 없습니다. Base URL과 브라우저 요청 허용 여부를 확인하세요.'))
  }
  if (!response.ok) {
    const s = response.status
    const hint =
      s === 401 || s === 403
        ? t('API 키와 이미지 모델 사용 권한을 확인하세요.')
        : s === 402
          ? t('이미지 API 잔액을 확인하세요.')
          : s === 429
            ? t('이용 한도에 도달했습니다. 잠시 후 다시 시도하세요.')
            : s === 413
              ? t('참고 이미지가 너무 큽니다.')
              : s >= 500
                ? t('제공처가 요청을 완료하지 못했습니다.')
                : t('요청 방식, 모델 ID, 화면 비율과 참고 이미지 지원 여부를 확인하세요.')
    throw Error(t('이미지 API {0} · {1}', s, hint))
  }
  return response
}
