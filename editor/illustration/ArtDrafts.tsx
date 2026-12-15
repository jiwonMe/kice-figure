import { useState } from 'react'
import { Check, ChevronRight, Clock3, LoaderCircle, Trash2, TriangleAlert } from 'lucide-react'
import type { Backup } from './useArtDraft'
import { recentLimit } from './draft-store'
import './art-drafts.css'

const fmt = new Intl.DateTimeFormat('ko-KR', {
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})
export function DraftState({ backup: b }: { backup: Backup }) {
  if (b.status === 'empty') return null
  if (b.status === 'error')
    return (
      <button className="art-backup failed" data-ui-hint="" aria-description="임시 저장 실패 · 다시 시도" onClick={b.write}>
        <TriangleAlert />
        <span>저장 재시도</span>
      </button>
    )
  const saved = b.status === 'saved'
  const message = saved ? '임시 저장됨' : '저장 중'
  return (
    <small className="art-backup" role="status" data-ui-hint={message + ' · 이 브라우저에서만 보관'} aria-label={message}>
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
        삽화 이어 그리기 <b>{b.list.length}</b>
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
                    <button onClick={() => ask(undefined)}>취소</button>
                    <button
                      className="art-danger"
                      onClick={() => {
                        ask(undefined)
                        void b.remove(item)
                      }}
                    >
                      초안 삭제
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="art-stored"
                      aria-label={'삽화 초안 ' + (i + 1) + ' 열기'}
                      onClick={() => void b.resume(item)}
                    >
                      {item.thumbnail && /^data:image\/(?:webp|png);base64,/.test(item.thumbnail) && (
                        <img src={item.thumbnail} alt="" />
                      )}
                      <span>
                        {fmt.format(item.time)}
                        <small>
                          주석 {item.notes}개{item.replacing ? ' · 교체 전후 비교' : ''}
                        </small>
                      </span>
                    </button>
                    <button
                      data-ui-hint="" aria-description="초안 삭제"
                      aria-label={'삽화 초안 ' + (i + 1) + ' 삭제'}
                      onClick={() => ask(item.revision)}
                    >
                      <Trash2 />
                    </button>
                  </>
                )}
              </div>
            )
          })}
          <small>이 브라우저의 최근 초안 {recentLimit}개까지 보관합니다. 적용하면 새 삽화로 들어갑니다.</small>
        </>
      )}
    </div>
  )
}
