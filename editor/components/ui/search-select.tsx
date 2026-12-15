import { Check, ChevronDown, Search, X } from 'lucide-react'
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
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import './search-select.css'

type Props = Pick<ComponentProps<'button'>, 'id' | 'className' | 'title' | 'disabled' | 'aria-busy'> & {
  'aria-label': string
  value: string | number | undefined
  onValueChange: (value: string) => void
  allowReselect?: boolean
  children: ReactNode
}
type Choice = { index: number; value: string; label: string; title?: string; disabled: boolean }
type Group = { label?: string; items: Choice[] }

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

const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
// Index only the open menu. A model or region list can contain hundreds of names.
function indexGroups(groups: Group[]) {
  return groups.map(({ label, items }) => ({
    label,
    items: items.map((item) => {
      const text = [item.label, item.value, item.title, label].map((s) => normalize(s ?? '')).join(' ')
      const initials = text.replace(/[가-힣]/g, (letter) => letter.normalize('NFD')[0])
      return { ...item, text, initials }
    }),
  }))
}
function matchingGroups(groups: ReturnType<typeof indexGroups>, query: string) {
  const words = query.trim().split(/\s+/).map(normalize)
  if (!words[0]) return groups
  return groups
    .map(({ label, items }) => ({
      label,
      items: items.filter(({ text, initials }) =>
        words.every((word) => text.includes(word) || initials.includes(word)),
      ),
    }))
    .filter((group) => group.items.length)
}

type MenuProps = {
  name: string
  listId: string
  groups: Group[]
  current?: Choice
  initial: string
  choose: (choice: Choice) => void
  tab: () => void
}

function ChoiceMenu({ name, listId, groups, current, initial, choose, tab }: MenuProps) {
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, filter] = useState(initial)
  const [highlight, point] = useState<number>()
  const index = useMemo(() => indexGroups(groups), [groups])
  const visible = useMemo(() => matchingGroups(index, query), [index, query])
  const items = visible.flatMap((g) => g.items)
  const enabled = items.filter((item) => !item.disabled)
  const active =
    enabled.find((item) => item.index === (highlight ?? (query ? undefined : current?.index))) ?? enabled[0]
  const optionId = (item: Choice) => listId + '-' + item.index
  const activeId = active && optionId(active)
  const keyboard = useRef(true)
  const pointerChoice = useRef(false)
  const first = active === enabled[0]
  useLayoutEffect(() => {
    const box = list.current
    if (!box || !keyboard.current) return
    const reveal = () => {
      if (!keyboard.current) return
      if (query && first) box.scrollTop = 0
      const row = activeId && box.ownerDocument.getElementById(activeId)
      if (!row) return
      const top = row.offsetTop
      const bottom = top + row.offsetHeight
      if (top < box.scrollTop) box.scrollTop = top
      else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight
    }
    reveal()
    // Radix applies the available height after the portal is first mounted.
    const resize = new ResizeObserver(reveal)
    resize.observe(box)
    return () => resize.disconnect()
  }, [activeId, query, first])
  function search(text: string) {
    keyboard.current = true
    point(undefined)
    filter(text)
  }
  function navigate(e: KeyboardEvent) {
    e.stopPropagation()
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
    if (e.key === 'Tab') return tab()
    if (e.key === 'Enter') {
      e.preventDefault()
      if (active) choose(active)
      return
    }
    if (!active || e.ctrlKey || e.metaKey || e.altKey) return
    const n = enabled.length
    const i = enabled.indexOf(active)
    const row = list.current?.querySelector<HTMLElement>('[data-active]')
    const page = Math.max(1, Math.floor((list.current?.clientHeight ?? 240) / (row?.offsetHeight || 30)))
    let next
    switch (e.key) {
      case 'ArrowDown':
        next = (i + 1) % n
        break
      case 'ArrowUp':
        next = (i + n - 1) % n
        break
      case 'PageDown':
        next = Math.min(n - 1, i + page)
        break
      case 'PageUp':
        next = Math.max(0, i - page)
        break
      case 'Home':
        if (query) return
        next = 0
        break
      case 'End':
        if (query) return
        next = n - 1
        break
      default:
        return
    }
    e.preventDefault()
    keyboard.current = true
    point(enabled[next].index)
  }
  function option(item: Choice) {
    const selected = item.index === current?.index
    return (
      <div
        key={item.index}
        id={optionId(item)}
        role="option"
        data-value={item.value}
        aria-selected={selected}
        aria-disabled={item.disabled || undefined}
        data-active={active === item || undefined}
        title={item.title || item.label}
        onPointerMove={(e) => {
          if (!item.disabled && e.pointerType === 'mouse' && active !== item) {
            keyboard.current = false
            point(item.index)
          }
        }}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (item.disabled) return
          pointerChoice.current = true
          choose(item)
        }}
      >
        <Check aria-hidden="true" />
        <span>{item.label}</span>
      </div>
    )
  }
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
          aria-label={name + ' 검색'}
          aria-controls={listId}
          aria-activedescendant={activeId}
          placeholder={name + ' 검색'}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {query && (
          <button
            type="button"
            aria-label="검색어 지우기"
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
      <div role="listbox" id={listId} ref={list} aria-label={name}>
        {visible.map((group) =>
          group.label ? (
            <div role="group" aria-label={group.label} key={group.items[0]?.index}>
              <div className="choice-heading" aria-hidden="true">
                {group.label}
              </div>
              {group.items.map(option)}
            </div>
          ) : (
            group.items.map(option)
          ),
        )}
      </div>
      <span role="status" className={items.length ? 'sr-only' : 'choice-empty'}>
        {items.length ? items.length + '개 항목' : '검색 결과가 없습니다'}
      </span>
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
        title={title || current?.title || current?.label || name}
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
          {current?.label ?? '항목 없음'}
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
