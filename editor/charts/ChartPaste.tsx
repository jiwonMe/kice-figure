import { CheckBox } from '@/components/ui/check'
import { Check, X } from 'lucide-react'

type Props = {
  name: string
  hint: string
  placeholder: string
  value: string
  change: (v: string) => void
  error: string
  close: () => void
  apply: () => void
  transpose?: boolean
  flip?: (v: boolean) => void
}
export function ChartPaste({
  name,
  hint,
  placeholder,
  value,
  change,
  error,
  close,
  apply,
  transpose,
  flip,
}: Props) {
  return (
    <>
      <div className="plot-ink-row">
        <strong>표 붙여넣기</strong>
        <button data-ui-hint="" aria-description="닫기 (Esc)" aria-label="표 붙여넣기 취소" onClick={close}>
          <X />
        </button>
      </div>
      <p>{hint}</p>
      <textarea
        aria-label={name}
        autoFocus
        placeholder={placeholder}
        value={value}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') {
            e.stopPropagation()
            e.preventDefault()
            close()
          } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && value.trim()) {
            e.stopPropagation()
            e.preventDefault()
            apply()
          }
        }}
      />
      {flip && (
        <label className="plot-table-options">
          <CheckBox checked={!!transpose} onCheckedChange={flip} />
          행과 열 바꾸기
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="plot-ink-row">
        <strong>기존 표를 교체합니다</strong>
        <button
          className="plot-submit"
          data-ui-hint="" aria-description="적용 (Ctrl/⌘ + Enter)"
          aria-label="표 적용"
          onClick={apply}
          disabled={!value.trim()}
        >
          <Check />
          적용
        </button>
      </div>
    </>
  )
}
