import { t } from '../../src/i18n/index'
import { useState } from 'react'
import { Eye, LocateFixed, Scan, X } from 'lucide-react'
import type { EditOption } from './frame-recovery'
import type { Output } from './math-runtime'

type Props = {
  option: EditOption
  show: (draft?: Output) => void
  apply: () => void
  dismiss: () => void
}

export function EditProposal({ option, show, apply, dismiss }: Props) {
  const [pinned, pin] = useState(false)
  const preview = () => show(option.result)
  const reset = () => {
    if (!pinned) show()
  }
  const frame = option.kind === 'frame'
  return (
    <div
      className="mc-margin"
      data-slot={frame ? 'math-margin' : 'math-nearby'}
      role="status"
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {frame ? <Scan aria-hidden /> : <LocateFixed aria-hidden />}
      <span>
        {frame ? t('인쇄 영역을 벗어났어요') : option.cause}
        <small>{frame ? t('인쇄 크기 유지 · 작도 범위 +{0}%', option.percent) : option.label}</small>
      </span>
      <button
        type="button"
        data-ui-hint="" aria-description={pinned ? t('원본 보기') : t('변경 미리보기')}
        aria-label={t('변경 미리보기')}
        aria-pressed={pinned}
        onClick={() => {
          show(pinned ? undefined : option.result)
          pin(!pinned)
        }}
      >
        <Eye />
      </button>
      <button
        type="button"
        className="mc-confirm"
        data-ui-hint="" aria-description={t('적용 (Enter)')}
        onMouseEnter={preview}
        onMouseLeave={reset}
        onFocus={preview}
        onBlur={reset}
        onClick={apply}
      >
        {frame ? t('여백 늘리고 적용') : t('가까운 위치 적용')}
      </button>
      <button type="button" aria-label={t('변경 취소')} data-ui-hint="" aria-description={t('변경 취소 (Esc)')} onClick={dismiss}>
        <X />
      </button>
    </div>
  )
}
