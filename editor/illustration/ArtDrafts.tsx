import { t, localeTag } from '../../src/i18n/index'
import { useState } from 'react'
import { Check, ChevronRight, Clock3, LoaderCircle, Trash2, TriangleAlert } from 'lucide-react'
import type { Backup } from './useArtDraft'
import { recentLimit } from './draft-store'
import './art-drafts.css'

const fmt = new Intl.DateTimeFormat(localeTag(), {
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})
export function DraftState({ backup: b }: { backup: Backup }) {
  if (b.status === 'empty') return null
  if (b.status === 'error')
    return (
      <button className="art-backup failed" data-ui-hint="" aria-description={t('임시 저장 실패 · 다시 시도')} onClick={b.write}>
        <TriangleAlert />
        <span>{t('저장 재시도')}</span>
      </button>
    )
  const saved = b.status === 'saved'
  const message = saved ? t('임시 저장됨') : t('저장 중')
  return (
    <small className="art-backup" role="status" data-ui-hint={t('{0} · 이 브라우저에서만 보관', message)} aria-label={message}>
      {saved ? <Check /> : <LoaderCircle className="animate-spin" />}
      <span>{message}</span>
    </small>
  )
}
export function DraftList({ backup: b }: { backup: Backup }) {
  const [expanded, expand] = useState(false)
  const [confirm, ask] = useState<string>()
  if (!b.list.length) return null
  return (
    <div className="art-recent">
      <button className="art-saved-toggle" aria-expanded={expanded} onClick={() => expand(!expanded)}>
        <Clock3 />
        {t('삽화 이어 그리기 ')}<b>{b.list.length}</b>
        <ChevronRight />
      </button>
      {expanded && (
        <>
          {b.list.map((item, i) => {
            const deleting = confirm === item.revision
            return (
              <div key={item.id} className="art-stored-row">
                {deleting ? (
                  <>
                    <button onClick={() => ask(undefined)}>{t('취소')}</button>
                    <button
                      className="art-danger"
                      onClick={() => {
                        ask(undefined)
                        void b.remove(item)
                      }}
                    >
                      {t('초안 삭제')}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="art-stored"
                      aria-label={t('삽화 초안 {0} 열기', (i + 1))}
                      onClick={() => void b.resume(item)}
                    >
                      {item.thumbnail && /^data:image\/(?:webp|png);base64,/.test(item.thumbnail) && (
                        <img src={item.thumbnail} alt="" />
                      )}
                      <span>
                        {fmt.format(item.time)}
                        <small>
                          {t('주석 {0}개{1}', item.notes, item.replacing ? t(' · 교체 전후 비교') : '')}
                        </small>
                      </span>
                    </button>
                    <button
                      data-ui-hint="" aria-description={t('초안 삭제')}
                      aria-label={t('삽화 초안 {0} 삭제', (i + 1))}
                      onClick={() => ask(item.revision)}
                    >
                      <Trash2 />
                    </button>
                  </>
                )}
              </div>
            )
          })}
          <small>{t('이 브라우저의 최근 초안 {0}개까지 보관합니다. 적용하면 새 삽화로 들어갑니다.', recentLimit)}</small>
        </>
      )}
    </div>
  )
}
