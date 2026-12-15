import { ChevronDown } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useId, useMemo, useRef, useState } from 'react'
import { useChoiceList } from './choice-list'
import './search-select.css'
import './search-input.css'

type Suggestions = readonly (string | { id: string; label?: string })[]
type Props = {
  name: string
  listLabel: string
  suggestions: Suggestions
  value: string
  onValueChange: (next: string) => void
  loading?: boolean
  placeholder?: string
}

// One field handles suggestions and arbitrary IDs. Typing alone never accepts a partial match.
export function SearchInput({ name, listLabel, suggestions, value, onValueChange, placeholder, loading }: Props) {
  const anchor = useRef<HTMLSpanElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  const [initial, remember] = useState<string>()
  const available = suggestions.length > 0
  const open = available && initial !== undefined
  const groups = useMemo(() => {
    if (!open) return []
    const items = suggestions.map((s, index) => {
      const id = typeof s === 'string' ? s : s.id
      const label = typeof s === 'string' || !s.label ? id : s.label
      return { value: id, label, title: id, index, disabled: false }
    })
    return [{ items }]
  }, [open, suggestions])
  const { search, navigate, activeId, options } = useChoiceList(
    {
      listId,
      name: listLabel,
      groups,
      current: groups[0]?.items.find((item) => item.value === value),
      initial: '',
      choose(item) {
        onValueChange(item.value)
        dismiss()
        input.current?.focus({ preventScroll: true })
      },
      tab: dismiss,
    },
    true,
  )
  function dismiss() {
    remember(undefined)
    search('')
  }
  function show() {
    if (!available) return
    remember(value)
    search('')
    input.current?.focus({ preventScroll: true })
    input.current?.select()
  }
  return (
    <Popover.Root open={open} onOpenChange={(next) => (next ? show() : dismiss())}>
      <Popover.Anchor asChild>
        <span className="search-entry" ref={anchor} data-options={available || undefined}>
          <input
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-label={name}
            aria-autocomplete="list"
            aria-busy={loading || undefined}
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-activedescendant={open ? activeId : undefined}
            placeholder={placeholder}
            value={value}
            onChange={(e) => {
              const next = e.currentTarget.value
              if (available || loading) {
                if (initial === undefined) remember(value)
                search(next)
              }
              onValueChange(next)
            }}
            onBlur={() => {
              if (!open) dismiss()
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
              if (open) navigate(e)
              else if (available && ['ArrowDown', 'ArrowUp', 'F4'].includes(e.key)) {
                e.preventDefault()
                e.stopPropagation()
                show()
              }
            }}
          />
          {available && (
            <button
              type="button"
              aria-label={listLabel}
              aria-expanded={open}
              aria-haspopup="listbox"
              aria-controls={open ? listId : undefined}
              data-ui-hint={listLabel} aria-description="↓"
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.preventDefault()
                if (open) dismiss()
                else show()
              }}
            >
              <ChevronDown aria-hidden />
            </button>
          )}
        </span>
      </Popover.Anchor>
      {open && (
        <Popover.Portal>
          <Popover.Content
            role="presentation"
            data-select-popup=""
            align="start"
            sideOffset={5}
            collisionPadding={8}
            hideWhenDetached
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onInteractOutside={(e) => {
              if (anchor.current?.contains(e.target as Node)) e.preventDefault()
            }}
            onEscapeKeyDown={(e) => {
              if (e.isComposing || e.keyCode === 229) return e.preventDefault()
              onValueChange(initial!)
            }}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
          >
            {options}
          </Popover.Content>
        </Popover.Portal>
      )}
    </Popover.Root>
  )
}
