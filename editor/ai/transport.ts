import { locale, t } from '../../src/i18n/index'
import { outputMode } from '../../src/assistant/output'
import { apiKey, apiBase, type Configuration, type Connection } from './connection'
import {
  localStudio,
  requestBody,
  type ModelRequest,
  type Account,
  type ModelChoice,
  type Completion,
} from '../../src/assistant/protocol'
import { checkResponse, parseModels, ProviderError, readCompletion } from '../../src/assistant/wire'

type AccountStatus = {
  imageQuery?: boolean
  imageNotes?: boolean
  structured?: boolean
  active?: Account
  saved: Account[]
  login?: 'pending' | 'complete' | 'failed'
}
type Progress = (characters: number) => void
const offline = () =>
  new ProviderError('unavailable', window.figureStudio
    ? t('내장 ChatGPT 연결을 시작하지 못했습니다. 기기의 로그인 정보 저장소를 확인한 후 다시 시도하세요.')
    : t('이 기기의 ChatGPT 연결 프로그램을 실행하고 로컬 네트워크 접근을 허용하세요.'))
const timeout = () => new ProviderError('interrupted', t('응답을 기다리다 시간이 초과됐습니다. 다시 시도하세요.'))
function localError(data: { error?: { kind: ProviderError['kind']; message: string } }) {
  if (data.error) throw new ProviderError(data.error.kind, data.error.message)
}
async function post(path: string, body: object, signal: AbortSignal) {
  let res: Response
  try {
    const endpoint = window.figureStudio ? await window.figureStudio.chatGPT() : { base: localStudio, key: '1' }
    res = await fetch(endpoint.base + '/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Figure-Studio': endpoint.key },
      body: JSON.stringify(body),
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
      signal,
    })
  } catch {
    if (signal.aborted) throw signal.reason
    throw offline()
  }
  if (!res.ok) {
    const value = await res.json().catch(() => null)
    if (value) localError(value)
    throw offline()
  }
  return res
}
export async function localAction<T = void>(
  path: 'status' | 'login' | 'logout' | 'welcome' | 'models' | 'cancel',
  body: object = {},
  signal?: AbortSignal,
): Promise<T> {
  const limit = AbortSignal.timeout(path === 'status' && !window.figureStudio ? 3500 : 35000)
  const res = await post(path, body, signal ? AbortSignal.any([limit, signal]) : limit)
  return res.json()
}
export const accountStatus = (attempt?: string, signal?: AbortSignal) =>
  localAction<AccountStatus>('status', { attempt }, signal)
export const planModels = async (account: string, signal?: AbortSignal) =>
  (await localAction<{ models: ModelChoice[] }>('models', { account }, signal)).models

// A user gesture creates the window before any async work. Only a one-use,
// loopback launch URL crosses into the page, never an OAuth credential.
export async function connectAccount(id: string | undefined, signal: AbortSignal) {
  const desktop = window.figureStudio
  const popup = desktop ? null : window.open('about:blank', '_blank', 'popup=yes,width=560,height=760')
  if (!popup && !desktop) throw Error(t('로그인 팝업을 열 수 없습니다. 이 사이트에서 팝업을 허용해 주세요.'))
  if (popup) {
    popup.opener = null
    popup.document.body.textContent = t('Figure Studio · ChatGPT 연결 준비 중…')
  }
  let attempt: string | undefined
  try {
    const started = await localAction<{ attempt: string }>('login', { account: id }, signal)
    attempt = started.attempt
    if (!/^[a-zA-Z0-9_-]+$/.test(attempt)) throw offline()
    if (desktop) await desktop.login(attempt)
    else popup!.location.replace(localStudio + '/start/' + attempt)
    const until = Date.now() + 10 * 60 * 1000
    while (Date.now() < until) {
      signal.throwIfAborted()
      await new Promise((resolve) => setTimeout(resolve, 1100))
      const next = await accountStatus(attempt, signal)
      if (next.login === 'complete' && next.active) return next
      if (next.login === 'failed')
        throw Error(t('계정을 연결하지 못했습니다. 로그인과 ChatGPT 플랜 사용 권한을 확인해 주세요.'))
    }
    throw timeout()
  } catch (e) {
    if (attempt) void localAction('cancel', { attempt }).catch(() => {})
    throw e
  } finally {
    // The loopback callback closes its own window. The opener was deliberately detached.
    if (!attempt) popup?.close()
  }
}
async function fromLocal(c: Configuration, request: ModelRequest, progress: Progress, signal: AbortSignal) {
  const res = await post('draw', { request, account: c.account, model: c.planModel, output: c.output }, signal)
  if (!res.body) throw offline()
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      buffer += value ?? ''
      const lines = buffer.split('\n')
      buffer = lines.pop()!
      for (const s of lines) {
        if (!s) continue
        const msg = JSON.parse(s)
        localError(msg)
        if (typeof msg.characters === 'number') progress(msg.characters)
        if (typeof msg.data?.text === 'string') return msg.data as Completion
      }
      if (done) throw new ProviderError('interrupted', t('연결 프로그램이 작업을 끝내기 전에 응답이 끊겼습니다.'))
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
async function direct(address: string, key: string, signal: AbortSignal, body?: object) {
  try {
    return await fetch(address, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(key ? { Authorization: 'Bearer ' + key } : {}),
      },
      signal,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    if (signal.aborted) throw signal.reason
    throw new ProviderError(
      'unavailable',
      t('서버에 연결할 수 없습니다. Base URL과 브라우저 요청 허용(CORS) 여부를 확인하세요.'),
    )
  }
}
export async function compatibleModels(c: Connection, key?: string, signal?: AbortSignal) {
  const address = apiBase(c.base)
  const limit = AbortSignal.timeout(18000)
  const res = await direct(
    address + '/models',
    key ?? (await apiKey(c.access, address)),
    signal ? AbortSignal.any([signal, limit]) : limit,
  )
  await checkResponse(res)
  return parseModels(await res.json())
}
export async function complete(
  c: Connection,
  request: ModelRequest,
  progress: Progress,
  cancel: AbortSignal,
): Promise<Completion> {
  const limit = AbortSignal.timeout(210000)
  const signal = AbortSignal.any([cancel, limit])
  try {
    signal.throwIfAborted()
    // The connector runs outside this page, so the request carries the language.
    if (locale() === 'en' && (request.stage === 'compose' || request.stage === 'review' ||
      request.stage === 'repair' || request.stage === 'object-design'))
      request = { ...request, language: 'en' }
    if (c.channel === 'chatgpt') return await fromLocal(c, request, progress, signal)
    const base = apiBase(c.base)
    const credential = await apiKey(c.access, base)
    const mode = outputMode(c.model, c.output, new URL(base).hostname === 'api.openai.com')
    const body = requestBody(c.model, request, c.wire, c.stream, mode)
    const result = await direct(
      base + (c.wire === 'chat' ? '/chat/completions' : '/responses'),
      credential,
      signal,
      body,
    )
    const completion = await readCompletion(result, c.wire, progress)
    if (credential.length >= 8 && completion.text.includes(credential))
      throw new ProviderError('response', t('민감한 정보가 포함된 응답을 차단했습니다. 연결 설정을 확인하세요.'))
    return completion
  } catch (e) {
    if (limit.aborted) throw timeout()
    if (cancel.aborted) throw cancel.reason
    if (e instanceof ProviderError) throw e
    if (e instanceof TypeError)
      throw new ProviderError('interrupted', t('모델과의 연결이 끊겼습니다. 서버와 네트워크 상태를 확인해 주세요.'))
    throw e
  }
}
