import { t } from '../../src/i18n/index'
import { useEffect, useRef, useState } from 'react'
import { Check, CodeXml, LoaderCircle, RefreshCw, RotateCcw, FileJson2 } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import { presets } from '../../src/assistant/native'
import { decodeAnswer } from '../../src/assistant/decode'
import type { Assistant, Option } from './useAssistant'
type Recovery = NonNullable<NonNullable<Assistant['job']>['recovery']>
function pretty(raw: string) {
  try {
    return JSON.stringify(decodeAnswer(raw), null, 2)
  } catch {
    return raw
  }
}
export function LocalFix({
  value,
  recovery,
  issue,
  accept,
}: {
  value: string
  recovery: Recovery
  issue: string
  accept: (v: Option) => void
}) {
  const [open, toggle] = useState(false)
  const [text, write] = useState(() => pretty(value))
  const [message, notify] = useState(issue)
  const [result, show] = useState<Option>()
  const [busy, check] = useState(false)
  const request = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => request.current?.abort(), [])
  function reset(raw: string) {
    request.current?.abort()
    check(false)
    write(raw)
    notify('')
    show(undefined)
  }
  async function verify() {
    if (busy) return
    check(true)
    notify('')
    const controller = (request.current = new AbortController())
    const { signal } = controller
    try {
      const version = await recovery.run(text, signal)
      if (!signal.aborted) show(version)
    } catch (e) {
      if (!signal.aborted) notify(e instanceof Error ? e.message : t('적용할 수 없는 변경입니다.'))
    } finally {
      if (!signal.aborted) check(false)
    }
  }
  const examples = recovery.hints.split('\n').flatMap((line) => {
    const split = line.indexOf(' → {')
    if (split < 0) return []
    return [{ key: line.slice(0, split), patch: line.slice(split + 3) }]
  })
  return (
    <>
      <button className="ai-link" onClick={() => toggle(true)} data-ui-hint="" aria-description={t('브라우저에서 변경안을 다시 검사합니다')}>
        <CodeXml />
        {t('직접 수정')}
      </button>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (!v) {
            request.current?.abort()
            check(false)
          }
          toggle(v)
        }}
      >
        <DialogContent className="ai-config ai-fix" onOpenAutoFocus={(e) => e.preventDefault()}>
          <DialogTitle>
            <FileJson2 />
            {t('변경안 직접 수정')}
          </DialogTitle>
          <div className="ai-config-scroll">
            <DialogDescription>
              {t('브라우저 안에서 검사하고 그립니다. 추가 모델 요청이나 토큰 사용이 없습니다.')}
            </DialogDescription>
            <div className="ai-fix-bar">
              <button type="button" onClick={() => reset(pretty(value))}>
                <RotateCcw />
                {t('받은 응답 복원')}
              </button>
              <button type="button" onClick={() => reset(pretty(text))}>
                {t('JSON 정리')}
              </button>
              {examples.map((x) => (
                <button
                  type="button"
                  data-ui-hint="" aria-description={t('이 예시로 작성 시작')}
                  key={x.key}
                  onClick={() => reset(pretty(x.patch))}
                >
                  {t('{0} 예시', Object.hasOwn(presets, x.key) ? presets[x.key as keyof typeof presets] : x.key)}
                </button>
              ))}
            </div>
            <textarea
              value={text}
              aria-label={t('AI 변경안 JSON')}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              onChange={(e) => reset(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault()
                  void verify()
                }
                if (e.key !== 'Escape') e.stopPropagation()
              }}
            />
            {message && (
              <div className="ai-problem" role="alert">
                {message}
              </div>
            )}
            {result && (
              <div className="ai-fix-preview">
                <img src={result.image} alt={t('직접 수정한 도판 미리보기')} />
                <span>
                  <Check />
                  {t('검사 통과 · {0}개 수정', result.changes.length)}
                </span>
              </div>
            )}
            {recovery.hints && (
              <details>
                <summary>{t('사용 가능한 명령과 도판 속성')}</summary>
                <pre>{recovery.hints}</pre>
              </details>
            )}
          </div>
          <div className="ai-fix-footer">
            <button
              className="ai-secondary"
              onClick={() => {
                request.current?.abort()
                check(false)
                toggle(false)
              }}
            >
              {t('닫기')}
            </button>
            {result ? (
              <button className="ai-accept-local" onClick={() => accept(result)}>
                <Check />
                {t('시안에 추가')}
              </button>
            ) : (
              <button
                className="ai-accept-local"
                onClick={() => void verify()}
                disabled={busy || !text.trim()}
                data-ui-hint="" aria-description="⌘ / Ctrl Enter"
              >
                {busy ? <LoaderCircle className="ai-spin" /> : <RefreshCw />}{t('검사 및 미리보기')}
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
