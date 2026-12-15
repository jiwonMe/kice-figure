import { CheckBox } from '@/components/ui/check'
import { SearchSelect } from '@/components/ui/search-select'
import { guessWire, matchChoice, imageFamily, type ImageChoice } from '../../src/illustration/model-catalog'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, LoaderCircle, RefreshCw, Trash2 } from 'lucide-react'
import { artModels, nanoBanana, openAIBase, routerBase, type ArtWire } from '../../src/illustration/image-api'
import { matches } from '../ai/credential-store'
import { configuredApi, imageBase, type ArtConnection, type ArtProfile } from './art-connection'

const protocols: Record<ArtWire, string> = {
  openrouter: 'OpenRouter Images',
  images: 'OpenAI Images',
  chat: 'Chat Completions · 이미지 출력',
}
export function ArtSettings({ connection: c, close }: { connection: ArtConnection; close: () => void }) {
  const [p, update] = useState<ArtProfile>(() =>
    c.current.source === 'shared' && !c.active ? { ...c.current, source: 'separate' } : c.current,
  )
  const [remember, saveKey] = useState(c.current.access?.remember ?? true)
  const [key, type] = useState<string>()
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const [loaded, found] = useState<ImageChoice[] | undefined>()
  const models =
    loaded ??
    (p.base === c.current.base && p.source === c.current.source && !key && c.models.length ? c.models : undefined)
  const [confirm, ask] = useState(false)
  const request = useRef<AbortController | undefined>(undefined)
  const shared = p.source === 'shared'
  const same = !shared && matches(c.current.access, p.base)
  useEffect(() => () => request.current?.abort(), [])
  function change(q: Partial<ArtProfile>) {
    fail('')
    ask(false)
    if (q.source || q.base !== undefined) {
      request.current?.abort()
      found(undefined)
      type(undefined)
    }
    const next = { ...p, ...q }
    if (next.auto) next.wire = guessWire(next.base, next.model, q.base !== undefined || q.source ? [] : models)
    update(next)
  }
  function preset(wire: ArtWire) {
    const base = wire === 'openrouter' ? routerBase : openAIBase
    change({
      base,
      wire,
      auto: true,
      model: artModels[wire],
      source: configuredApi(c.ai) && c.ai.base === base ? 'shared' : 'separate',
    })
  }
  function toggleSource() {
    if (!shared) {
      const base = c.ai.base,
        wire = base === routerBase ? 'openrouter' : 'images'
      change({ source: 'shared', base, wire, auto: true, model: artModels[wire] })
    } else change({ source: 'separate' })
  }
  async function task(action: () => Promise<void>) {
    fail('')
    wait(true)
    try {
      await action()
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') fail(e instanceof Error ? e.message : '연결을 확인하세요.')
    } finally {
      wait(false)
    }
  }
  async function listModels() {
    request.current?.abort()
    const controller = (request.current = new AbortController())
    const entries = await c.list(p, key?.trim(), controller.signal)
    if (controller.signal.aborted) return
    found(entries)
    const match =
      entries.find((q) => q.id === p.model) ?? entries.find((q) => q.family === imageFamily(p.model)) ?? entries[0]
    if (match) update({ ...p, model: match.id, wire: p.auto ? match.wire : p.wire })
    if (!entries.length) fail('서버에 표시되는 모델이 없습니다. 모델 ID를 직접 입력하세요.')
  }
  const choices = models?.length
    ? models.map((q) => q.id)
    : [
        nanoBanana,
        'nanobanana',
        'google/gemini-3.1-flash-image-preview',
        'gpt-image-2.5-flare',
        'gpt-image-2',
        'gpt-image-1.5',
        'gpt-image-1',
      ]
  const match = models?.find((q) => q.id === p.model)
  function chooseFamily(f: 'banana' | 'gpt') {
    const id =
      matchChoice(models ?? [], f, p.model)?.id ??
      (f === 'banana' ? nanoBanana : p.base === routerBase ? 'openai/gpt-image-2.5-flare' : artModels.images)
    change({ model: id })
  }
  return (
    <form
      className="art-settings art-stack"
      onSubmit={(e) => {
        e.preventDefault()
        void task(async () => {
          if (shared && p.base !== c.ai.base) throw Error('도판 AI 주소가 변경됐습니다. 연결을 다시 선택하세요.')
          if (!shared) imageBase(p.base)
          await c.save(p, same && !key ? undefined : key, remember)
          close()
        })
      }}
    >
      <header className="art-heading">
        <button type="button" onClick={close} title="돌아가기">
          <ArrowLeft />
        </button>
        <h3>이미지 연결</h3>
      </header>
      <fieldset className="art-stack" disabled={busy}>
        {configuredApi(c.ai) ? (
          <label className="art-switch">
            <CheckBox checked={shared} onCheckedChange={toggleSource} />
            도판 AI와 같은 API 주소·키 사용
          </label>
        ) : (
          <p>이미지 생성은 별도 API에서 처리합니다. ChatGPT 로그인은 도판·주석 편집에 사용할 수 있습니다.</p>
        )}
        {shared ? (
          <small>{p.base}</small>
        ) : (
          <>
            <div className="art-pills" aria-label="서버 주소 채우기">
              <button type="button" aria-pressed={p.base === openAIBase} onClick={() => preset('images')}>
                OpenAI 서버
              </button>
              <button type="button" aria-pressed={p.base === routerBase} onClick={() => preset('openrouter')}>
                OpenRouter 서버
              </button>
            </div>
            <label>
              Base URL
              <input
                type="url"
                aria-label="이미지 Base URL"
                required
                spellCheck={false}
                value={p.base}
                onChange={(e) => change({ base: e.target.value })}
              />
            </label>
            <label>
              이미지 API 키
              <input
                type="password"
                value={key ?? ''}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  found(undefined)
                  type(e.target.value)
                  fail('')
                }}
                placeholder={same ? '연결된 키 유지' : 'API 키 입력'}
              />
            </label>
            {!same || key ? (
              <label className="art-switch">
                <CheckBox checked={remember} onCheckedChange={saveKey} />이
                브라우저에 키 저장
              </label>
            ) : (
              <small>{c.current.access?.remember ? '이 브라우저에 저장된 키 사용' : '이번 창에서만 사용'}</small>
            )}
          </>
        )}
        <label>
          요청 방식
          <SearchSelect
            aria-label="이미지 요청 방식"
            value={p.auto ? 'auto' : p.wire}
            onValueChange={(next) =>
              change(next === 'auto' ? { auto: true } : { auto: false, wire: next as ArtWire })
            }
          >
            <option value="auto">자동 · {protocols[p.wire]}</option>
            {Object.entries(protocols).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </SearchSelect>
        </label>
        <div className="art-segment" aria-label="이미지 모델 종류">
          <button
            type="button"
            aria-pressed={(match?.family ?? imageFamily(p.model)) === 'banana'}
            onClick={() => chooseFamily('banana')}
          >
            Nano Banana
          </button>
          <button
            type="button"
            aria-pressed={(match?.family ?? imageFamily(p.model)) === 'gpt'}
            onClick={() => chooseFamily('gpt')}
          >
            GPT Image
          </button>
        </div>
        <label>
          이미지 모델 ID
          <input
            required
            spellCheck={false}
            list="art-known-models"
            autoComplete="off"
            value={p.model}
            onChange={(e) => change({ model: e.target.value })}
          />
        </label>
        <datalist id="art-known-models">
          {choices.map((k) => (
            <option key={k} value={k} />
          ))}
        </datalist>
        <button type="button" className="art-subtle" onClick={() => void task(listModels)}>
          <RefreshCw />
          서버 모델 목록 확인
        </button>
        {!!models?.length && (
          <>
            <label>
              서버의 모델 {models.length}개
              <SearchSelect
                aria-label="서버의 모델"
                value={match ? p.model : ''}
                onValueChange={(next) => change({ model: next })}
              >
                <option value="" disabled>
                  모델 선택
                </option>
                {models.map(({ id: k }) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </SearchSelect>
            </label>
            <small>
              {match ? '선택한 모델을 목록에서 확인했습니다.' : '직접 입력한 모델입니다. 목록에는 없습니다.'}
            </small>
          </>
        )}
        <p>
          저장한 키는 같은 Base URL에만 전송합니다. 도판 파일에는 포함되지 않습니다. 제공처별 이미지 생성 요금이
          부과될 수 있습니다.
        </p>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button className="art-primary" type="submit" disabled={busy}>
        {busy ? <LoaderCircle className="art-spin" /> : <Check />}이미지 연결 저장
      </button>
      {c.current.source === 'separate' && c.current.configured && (
        <button
          className="art-danger"
          type="button"
          disabled={busy}
          onClick={() =>
            confirm
              ? void task(async () => {
                  await c.clear()
                  close()
                })
              : ask(true)
          }
        >
          <Trash2 />
          {confirm ? '이미지 연결과 키 지우기 확인' : '이미지 연결 삭제'}
        </button>
      )}
    </form>
  )
}
