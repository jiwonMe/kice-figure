import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronRight, LoaderCircle, RefreshCw, Trash2 } from 'lucide-react'
import { artModels, nanoBanana, openAIBase, routerBase, type ArtWire } from '../../src/illustration/image-api'
import { matches } from '../ai/credential-store'
import { configuredApi, imageBase, type ArtConnection, type ArtProfile } from './art-connection'

const protocols: Record<ArtWire, string> = {
  openrouter: 'OpenRouter Images',
  images: 'OpenAI Images',
  chat: 'Chat Completions · 이미지 출력',
}
export function ArtSettings({ connection: c, close }: { connection: ArtConnection; close: () => void }) {
  const [p, update] = useState<ArtProfile>(c.current)
  const [remember, saveKey] = useState(c.current.access?.remember ?? true)
  const [key, type] = useState<string>()
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const [models, found] = useState<string[]>()
  const [confirm, ask] = useState(false)
  const request = useRef<AbortController | undefined>(undefined)
  const shared = p.source === 'shared'
  const same = !shared && matches(c.current.access, p.base)
  useEffect(() => () => request.current?.abort(), [])
  function change(q: Partial<ArtProfile>) {
    fail('')
    ask(false)
    if (q.source || q.base !== undefined || q.wire) {
      request.current?.abort()
      found(undefined)
      if (q.source || q.base !== undefined) type(undefined)
    }
    update({ ...p, ...q })
  }
  function preset(wire: ArtWire) {
    const base = wire === 'openrouter' ? routerBase : openAIBase
    change({
      base,
      wire,
      model: artModels[wire],
      source: configuredApi(c.ai) && c.ai.base === base ? 'shared' : 'separate',
    })
  }
  function toggleSource() {
    if (!shared) {
      const base = c.ai.base,
        wire = base === routerBase ? 'openrouter' : 'images'
      change({ source: 'shared', base, wire, model: artModels[wire] })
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
    if (!entries.length) fail('서버에 표시되는 모델이 없습니다. 모델 ID를 직접 입력하세요.')
  }
  const choices = Array.from(
    new Set([
      ...(models ?? []),
      ...(p.wire === 'images'
        ? ['gpt-image-2.5-flare', 'gpt-image-2.5-sunburst', 'gpt-image-2']
        : [nanoBanana, 'google/gemini-3.1-flash-image-preview']),
    ]),
  )
  return (
    <form
      className="art-settings art-stack"
      onSubmit={(e) => {
        e.preventDefault()
        void task(async () => {
          if (shared && p.base !== c.ai.base) throw Error('도판 AI 주소가 변경됐습니다. 연결을 다시 선택하세요.')
          if (!shared && imageBase(p.base) !== p.base.trim().replace(/\/+$/, '') && key?.trim()) {
            const next = imageBase(p.base)
            if (new URL(next).origin !== new URL(p.base).origin) throw Error('주소를 확인하세요.')
          }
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
        <div className="art-vendor">
          <button
            type="button"
            aria-pressed={p.base === routerBase && p.wire === 'openrouter'}
            onClick={() => preset('openrouter')}
          >
            <span className="art-star">✦</span>
            <div>
              <b>Nano Banana 3</b>
              <small>OpenRouter</small>
            </div>
            <ChevronRight />
          </button>
          <button
            type="button"
            aria-pressed={p.base === openAIBase && p.wire === 'images'}
            onClick={() => preset('images')}
          >
            <span className="art-star">◉</span>
            <div>
              <b>GPT Image</b>
              <small>OpenAI</small>
            </div>
            <ChevronRight />
          </button>
        </div>
        {configuredApi(c.ai) ? (
          <label className="art-switch">
            <input type="checkbox" checked={shared} onChange={toggleSource} />
            도판 AI와 같은 API 주소·키 사용
          </label>
        ) : (
          <p>이미지 생성은 별도 API에서 처리합니다. ChatGPT 로그인은 도판·주석 편집에 사용할 수 있습니다.</p>
        )}
        {shared ? (
          <small>{p.base}</small>
        ) : (
          <>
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
                  type(e.target.value)
                  fail('')
                }}
                placeholder={same ? '연결된 키 유지' : 'API 키 입력'}
              />
            </label>
            {!same || key ? (
              <label className="art-switch">
                <input type="checkbox" checked={remember} onChange={(e) => saveKey(e.target.checked)} />이
                브라우저에 키 저장
              </label>
            ) : (
              <small>{c.current.access?.remember ? '이 브라우저에 저장된 키 사용' : '이번 창에서만 사용'}</small>
            )}
          </>
        )}
        <label>
          요청 방식
          <select value={p.wire} onChange={(e) => change({ wire: e.target.value as ArtWire })}>
            {Object.entries(protocols).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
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
              <select
                value={models.includes(p.model) ? p.model : ''}
                onChange={(e) => change({ model: e.target.value })}
              >
                <option value="" disabled>
                  모델 선택
                </option>
                {models.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <small>
              {models.includes(p.model)
                ? '선택한 모델을 목록에서 확인했습니다.'
                : '직접 입력한 모델입니다. 목록에는 없습니다.'}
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
