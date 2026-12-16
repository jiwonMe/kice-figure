import { useLayoutEffect, useRef } from 'react'

/** Labels remain local while an IME or an expression is incomplete. */
export function TextField({
  name,
  value,
  hint,
  save,
}: {
  name: string
  value: string
  hint?: string
  save: (text: string) => void
}) {
  const field = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (field.current) field.current.value = value
  }, [value])
  return (
    <label className="km-field" data-inspector-field="" data-property-name={name} data-property-kind="text">
      <span>{name}</span>
      <input
        ref={field}
        aria-label={name}
        data-escape-local=""
        spellCheck={false}
        placeholder={hint}
        defaultValue={value}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={(e) => {
          const next = e.currentTarget.value.trim()
          e.currentTarget.value = value
          if (next !== value) save(next)
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return
          if (e.key === 'Escape') e.currentTarget.value = value
          if (e.key === 'Escape' || e.key === 'Enter') {
            e.preventDefault()
            e.stopPropagation()
            e.currentTarget.blur()
          }
        }}
      />
    </label>
  )
}
