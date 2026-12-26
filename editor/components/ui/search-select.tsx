import { t } from '../../../src/i18n/index'
import { ChevronDown, Search, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import {
  Children,
  Fragment,
  isValidElement,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { useChoiceList, type Choice, type Group, type MenuProps } from './choice-list'
import './search-select.css'

type Props = Pick<ComponentProps<'button'>, 'id' | 'className' | 'title' | 'disabled' | 'aria-busy'> & {
  'aria-label': string
  value: string | number | undefined
  onValueChange: (value: string) => void
  allowReselect?: boolean
  children: ReactNode
}
// Treat option and optgroup JSX as declarations only. No hidden form controls
// or duplicate lists are needed, including for a large model catalogue.
function choicesOf(children: ReactNode) {
  const groups: Group[] = []
  const choices: Choice[] = []
  function visit(nodes: ReactNode, group?: Group, disabled = false) {
    Children.forEach(nodes, (node) => {
      if (!isValidElement<ComponentProps<'option'> & { label?: string }>(node)) return
      const props = node.props
      if (node.type === Fragment) return visit(props.children, group, disabled)
      if (node.type === 'optgroup') {
        const section = { label: props.label, items: [] }
        groups.push(section)
        return visit(props.children, section, !!props.disabled)
      }
      if (node.type !== 'option') return
      const text = Children.toArray(props.children).join('').trim()
      const choice = {
        index: choices.length,
        value: String(props.value ?? text),
        label: props.label ?? (text || String(props.value ?? '')),
        title: props.title,
        disabled: disabled || !!props.disabled,
      }
      choices.push(choice)
      if (group) group.items.push(choice)
      else if (groups.length && !groups.at(-1)!.label) groups.at(-1)!.items.push(choice)
      else groups.push({ items: [choice] })
    })
  }
  visit(children)
  return { groups, choices }
}

function ChoiceMenu(props: MenuProps) {
  const { name, listId } = props
  const input = useRef<HTMLInputElement>(null)
  const { search, query, navigate, activeId, pointerChoice, options } = useChoiceList(props)
  return (
    <Popover.Content
      role="presentation"
      data-select-popup=""
      sideOffset={5}
      collisionPadding={8}
      align="start"
      hideWhenDetached
      onOpenAutoFocus={(e) => {
        e.preventDefault()
        input.current?.focus({ preventScroll: true })
      }}
      onCloseAutoFocus={(e) => {
        // Keep the canvas keyboard shortcuts available after a click. A newly
        // mounted editor (e.g. a custom font name) also owns its own focus.
        if (pointerChoice.current || document.activeElement !== document.body) e.preventDefault()
      }}
      onEscapeKeyDown={(e) => {
        if (e.isComposing || e.keyCode === 229) e.preventDefault()
      }}
      onKeyDown={navigate}
      onKeyUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="choice-search">
        <Search aria-hidden="true" />
        <input
          ref={input}
          role="searchbox"
          aria-label={t('{0} 검색', name)}
          aria-controls={listId}
          aria-activedescendant={activeId}
          placeholder={t('{0} 검색', name)}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {query && (
          <button
            type="button"
            aria-label={t('검색어 지우기')}
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              search('')
              input.current?.focus()
            }}
          >
            <X />
          </button>
        )}
      </div>
      {options}
    </Popover.Content>
  )
}

export function SearchSelect({
  children,
  value,
  onValueChange,
  allowReselect,
  className,
  disabled,
  title,
  ...props
}: Props) {
  const { groups, choices } = useMemo(() => choicesOf(children), [children])
  const current = choices.find((o) => o.value === String(value)) ?? choices.find((o) => !o.disabled) ?? choices[0]
  const [initial, setInitial] = useState<string | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const listId = useId()
  const unavailable = disabled || !choices.length
  const open = initial !== null && !unavailable
  useLayoutEffect(() => {
    if (unavailable) setInitial(null)
  }, [unavailable])
  const labelId = listId + '-label'
  const name = props['aria-label']
  return (
    <Popover.Root open={open} onOpenChange={(next) => setInitial(next ? '' : null)}>
      <Popover.Trigger
        {...props}
        ref={trigger}
        role="combobox"
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        aria-describedby={labelId}
        className={['search-select', className].filter(Boolean).join(' ')}
        data-select-trigger=""
        data-value={current?.value ?? ''}
        value={current?.value ?? ''}
        disabled={unavailable}
        data-ui-hint={title || current?.title || current?.label || name}
        data-hint-overflow={title || current?.title ? undefined : ''}
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'F4') {
            e.preventDefault()
            setInitial('')
          } else if (e.key.length === 1 && e.key !== ' ' && !e.altKey) {
            e.preventDefault()
            setInitial(e.key)
          }
          e.stopPropagation()
        }}
      >
        <span id={labelId} data-select-label="">
          {current?.label ?? t('항목 없음')}
        </span>
        <ChevronDown aria-hidden="true" data-select-chevron="" />
      </Popover.Trigger>
      {open && (
        <Popover.Portal>
          <ChoiceMenu
            name={name}
            listId={listId}
            groups={groups}
            current={current}
            initial={initial}
            choose={(item) => {
              setInitial(null)
              if (allowReselect || item.value !== String(value)) onValueChange(item.value)
            }}
            tab={() => {
              trigger.current?.focus({ preventScroll: true })
              setInitial(null)
            }}
          />
        </Popover.Portal>
      )}
    </Popover.Root>
  )
}
