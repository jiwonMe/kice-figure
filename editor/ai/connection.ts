import { t } from '../../src/i18n/index'
import { useEffect, useSyncExternalStore } from 'react'
import { apiBase, credentialStore, type Handle } from './credential-store'
export { apiBase, matches } from './credential-store'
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
export type Connection = Configuration & {
  access?: Handle
  configured: boolean
  volatile?: boolean
  loading?: boolean
}
const keys = credentialStore('figure-studio-connections')
export const apiKey = keys.apiKey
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
  return (loading ??= keys
    .load<Connection>()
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
  if (!validModel(c.channel === 'api' ? model : planModel)) throw Error(t('사용할 모델을 입력해 주세요.'))
  if (c.channel === 'chatgpt' && !c.account) throw Error(t('먼저 ChatGPT에 로그인해 주세요.'))
  const old = config.access
  const next = await keys.save<Connection>(
    old,
    base,
    key,
    remember,
    {
      configured: true,
      channel: c.channel,
      base,
      model,
      planModel,
      wire: c.wire,
      stream: c.stream,
      output: c.output,
      account: c.account,
      reviews: c.reviews,
      examples: c.examples,
      lookup: c.lookup,
    },
    (x) => ({ ...x, configured: c.channel !== 'api' }),
  )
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
    await keys.db<void>(true, (meta) => {
      meta.put({ id: 'connection', config: persisted })
    })
  } catch {
    next.volatile = true
  }
  publish(next)
}
export async function clearConnection() {
  await loadConnection()
  await keys.clear()
  publish({ ...initial })
}
