import { t } from '../../../src/i18n/index'
import { X } from 'lucide-react'
import { useRef, type KeyboardEventHandler } from 'react'
import './search-field.css'

type Props = {
  name: string
  value: string
  clearLabel?: string
  placeholder: string
  onValueChange: (text: string) => void
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>
}

export function SearchField({
  name,
  value,
  placeholder,
  clearLabel = t('{0} 지우기', name),
  onValueChange,
  onKeyDown,
}: Props) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={ref}
        role="searchbox"
        aria-label={name}
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
      {value && (
        <button
          type="button"
          className="clear-search"
          data-ui-hint={clearLabel}
          aria-label={clearLabel}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onValueChange('')
            ref.current?.focus({ preventScroll: true })
          }}
        >
          <X aria-hidden />
        </button>
      )}
    </>
  )
}
