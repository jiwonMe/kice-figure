import { t, localeTag } from '../../src/i18n/index'
import { useState } from 'react'
import { Check, FileSearch, LoaderCircle, Pencil, RefreshCw, RotateCcw, Square, X } from 'lucide-react'
import type { Assistant } from './useAssistant'

export function SearchTerms({ ai }: { ai: Assistant }) {
  const { look, connection: c } = ai
  const [draft, set] = useState<string>()
  const value = look.result.queries.join(' · ')
  function apply() {
    if (draft !== undefined && draft.trim() !== value) look.edit(draft.trim())
    set(undefined)
  }
  if (!ai.auto || c.examples <= ai.pins.length || ai.busy) return null
  if (!look.on) {
    if (c.lookup === 'off' || !c.configured) return null
    return (
      <button className="ai-lookup-hint" aria-label={t('이미지 검색 설정')} onClick={() => ai.setup(true)}>
        <FileSearch />
        {t('{0} 모델로 기출 검색 · 1회 추가 ', c.lookup === 'attach' ? t('첨부 시') : t('보낼 때'))}<span>{t('설정')}</span>
      </button>
    )
  }
  if (ai.files.pending) return null
  if (look.running)
    return (
      <div role="status" className="ai-terms">
        <LoaderCircle className="ai-spin" />
        <span>{t('이미지에서 기출 검색어 추출 중')}</span>
        <button aria-label={t('이미지 검색 중지')} data-ui-hint="" aria-description={t('검색 중지')} onClick={look.stop}>
          <Square />
        </button>
      </div>
    )
  if (draft !== undefined)
    return (
      <div className="ai-terms is-entry">
        <FileSearch />
        <input
          autoFocus
          aria-label={t('이미지 검색어')}
          placeholder={t('예) 빗면 도르래 연결')}
          maxLength={250}
          value={draft}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') {
              e.preventDefault()
              apply()
            }
            if (e.key === 'Escape') set(undefined)
          }}
        />
        <button aria-label={t('검색어 적용')} data-ui-hint="" onClick={apply}>
          <Check />
        </button>
        <button aria-label={t('검색어 수정 취소')} data-ui-hint="" aria-description={t('취소')} onClick={() => set(undefined)}>
          <X />
        </button>
      </div>
    )
  const suggestion =
    look.waiting && c.lookup === 'submit'
      ? t('요청할 때 검색어 추출')
      : look.waiting
        ? t('이미지 검색 준비 중')
        : look.done
          ? t('이미지 검색어 직접 입력')
          : t('기출 검색어 추가')
  return (
    <>
      {look.problem && !look.custom && (
        <p role="status" className="ai-note">
          {look.problem}
        </p>
      )}
      <div className="ai-terms">
        <FileSearch />
        <button
          aria-label={t('이미지 검색어 수정')}
          className="ai-phrase"
          data-ui-hint="" aria-description={
            t('{0} · 클릭해서 검색어 수정{1}', (value || suggestion), (look.tokens ? t(' · 검색어 추출 {0} 토큰', look.tokens.toLocaleString(localeTag())) : ''))
          }
          onClick={() => set(value)}
        >
          <span>{value || (look.custom ? t('사진 유사도만 사용') : suggestion)}</span>
          <Pencil />
        </button>
        {look.custom ? (
          <button aria-label={t('자동 검색어 복원')} data-ui-hint="" onClick={look.reset}>
            <RotateCcw />
          </button>
        ) : look.problem || (look.waiting && c.lookup === 'submit') ? (
          <button
            className="ai-lookup-run"
            onClick={look.run}
            aria-label={t('이미지 검색 실행')}
            data-ui-hint="" aria-description={t('모델에 검색어 추출을 한 번 요청합니다')}
          >
            <RefreshCw />
            {look.problem ? t('다시 검색') : t('지금 검색')}
          </button>
        ) : null}
      </div>
    </>
  )
}
