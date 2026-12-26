import { t } from '../../src/i18n/index';
import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react'
import {
  CheckSquare2,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Hash,
  Layers3,
  ListFilter,
  MousePointerClick,
  Palette,
  Search,
  Type,
  Table2,
  X,
} from 'lucide-react'
import { findProperties, propertyIndex, type PropertyEntry } from './property-index'
import { propertyPage, type PropertyPage, type InspectorPages } from '../panel-memory'
import './property-navigation.css'

export type SetExpanded = (open: boolean) => void
const Sections = createContext<{ peers: Set<SetExpanded>; path: string } | null>(null)
export function SectionLevel({ children, name }: { children: ReactNode; name?: string }) {
  const parent = useContext(Sections)
  const [peers] = useState(() => new Set<SetExpanded>())
  const path = parent ? parent.path + '\0' + name : ''
  return <Sections.Provider value={{ peers, path }}>{children}</Sections.Provider>
}
type Navigation = {
  page: PropertyPage
  pendingText?: InspectorPages['pendingText']
  indexing: boolean
  open: () => void
  register: Map<HTMLElement, SetExpanded>
  refresh: () => void
  folded: boolean
  canFold: boolean
  fold: () => void
}
const Navigation = createContext<Navigation | null>(null)
export function useInspector() {
  return !!useContext(Sections)
}
const triggerSelector = ':scope > [data-section-trigger], :scope > .sheet-title > [data-section-trigger]'
const directTrigger = (section: HTMLElement) => section.querySelector<HTMLButtonElement>(triggerSelector)
const container = (section: HTMLElement) => section.parentElement?.closest<HTMLElement>('[data-property-section]')

export function usePendingText() {
  return useContext(Navigation)?.pendingText
}
export function useSection(open: boolean, name: string) {
  const level = useContext(Sections)
  const siblings = level?.peers
  const nav = useContext(Navigation)
  const page = nav?.page
  const key = (level?.path ?? '') + '\0' + name
  const [expand, change] = useState(() => page?.expanded.get(key) ?? open)
  const set = useCallback(
    (next: boolean) => {
      page?.expanded.set(key, next)
      change(next)
    },
    [page, key],
  )
  const section = useRef<HTMLElement>(null)
  const register = nav?.register,
    refresh = nav?.refresh
  useLayoutEffect(() => {
    const element = section.current
    if (!element || !register || !siblings) return
    siblings.add(set)
    register.set(element, set)
    refresh?.()
    return () => {
      siblings.delete(set)
      register.delete(element)
      refresh?.()
    }
  }, [register, refresh, siblings, set])
  useLayoutEffect(() => {
    refresh?.()
  }, [expand, refresh])
  function toggle(next: boolean, all: boolean) {
    if (all && siblings) siblings.forEach((change) => change(next))
    else set(next)
  }
  const trigger = {
    'data-section-trigger': '',
    'aria-expanded': expand,
    'data-ui-hint': nav ? t('{0} · 클릭해 접거나 펼치기 · Alt로 같은 단계 모두 변경', name) : undefined,
    onClick: (e: MouseEvent<HTMLButtonElement>) => toggle(!expand, e.altKey),
    onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        e.stopPropagation()
        const parent = section.current && container(section.current)
        if (!expand && parent && e.key === 'ArrowLeft' && !e.altKey) directTrigger(parent)?.focus()
        else toggle(e.key === 'ArrowRight', e.altKey)
        return
      }
      if (!siblings || !register || !section.current || e.altKey) return
      if (!['Home', 'End', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
      e.preventDefault()
      e.stopPropagation()
      // Component registration order changes as dependent controls appear.
      // Move through headings in document order, at the current depth.
      const group = [...register.keys()]
        .filter((element) => siblings.has(register.get(element)!))
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
      const i = group.indexOf(section.current)
      if (i < 0) return
      const next =
        e.key === 'Home' ? group[0] : e.key === 'End' ? group.at(-1) : group[i + (e.key === 'ArrowUp' ? -1 : 1)]
      if (next) directTrigger(next)?.focus()
    },
  }
  return { section, expand, page, key, mounted: expand || nav?.indexing, trigger, inspector: !!nav }
}

const icons: Record<string, typeof Hash> = {
  text: Type,
  paint: Palette,
  flag: CheckSquare2,
  choice: ListFilter,
  action: MousePointerClick,
}
function PropertyFinder({
  root,
  close,
  go,
}: {
  root: RefObject<HTMLDivElement | null>
  close: (restore?: boolean) => void
  go: (entry: PropertyEntry) => void
}) {
  const list = useId(),
    [query, search] = useState(''),
    [active, select] = useState(0)
  const [entries, index] = useState<PropertyEntry[]>([])
  const box = useRef<HTMLInputElement>(null),
    results = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (root.current) index(propertyIndex(root.current))
    box.current?.focus()
  }, [root])
  const matches = findProperties(entries, query)
  useLayoutEffect(() => {
    results.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [active, query])
  const empty = !query.trim()
  return (
    <div
      className="property-finder"
      role="search"
      aria-label={t('선택한 대상의 속성 찾기')}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (e.key === 'Escape') {
          e.preventDefault()
          close()
          return
        }
        if (e.target !== box.current || !matches.length) return
        if (e.key === 'Enter') {
          e.preventDefault()
          if (!e.repeat) go(matches[active])
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          select((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length)
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close(false)
      }}
    >
      <div className="finder-input">
        <Search />
        <input
          ref={box}
          role="combobox"
          aria-autocomplete="list"
          aria-label={t('속성 검색')}
          placeholder={t('이름이나 초성으로 속성 찾기')}
          value={query}
          autoComplete="off"
          spellCheck={false}
          aria-expanded
          aria-controls={list}
          aria-activedescendant={matches[active] ? list + '-' + active : undefined}
          onChange={(e) => {
            search(e.target.value)
            select(0)
            if (results.current) results.current.scrollTop = 0
          }}
        />
        <button type="button" aria-label={t('속성 검색 닫기')} data-ui-hint={t('닫기 · Esc')} onClick={() => close()}>
          <X />
        </button>
      </div>
      <div className="finder-title" role="status">
        {empty ? t('섹션 바로가기') : t('검색 결과 · {0}', matches.length)}
      </div>
      <div ref={results} className="finder-list" role="listbox" aria-label={t('속성 검색 결과')} id={list}>
        {matches.map((entry, i) => {
          const Icon =
            entry.kind === 'sheet' ? Table2 : entry.section ? Layers3 : (icons[entry.kind ?? ''] ?? Hash)
          return (
            <div
              role="option"
              key={i}
              aria-selected={active === i}
              id={list + '-' + i}
              onPointerMove={() => select(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(entry)}
            >
              <Icon />
              <div>
                <b>{entry.title}</b>
                {entry.path.length > 0 && <small>{entry.path.join(' › ')}</small>}
              </div>
              {entry.preview && (
                <span className="finder-preview" data-ui-hint={entry.preview} data-hint-overflow="">
                  {entry.swatch && <i aria-hidden="true" style={{ backgroundColor: entry.swatch }} />}
                  <span>{entry.preview}</span>
                </span>
              )}
              <ChevronRight />
            </div>
          )
        })}
      </div>
      {!matches.length && (
        <p>
          {empty
            ? t('지금 편집할 수 있는 섹션이 없습니다.')
            : t('일치하는 속성이 없습니다. 다른 이름으로 검색해 보세요.')}
        </p>
      )}
      <footer>
        <kbd>↑</kbd>
        <kbd>↓</kbd>{t(' 이동 ')}<kbd>Enter</kbd>{t(' 선택 ')}<kbd>Esc</kbd>{t(' 닫기')}
      </footer>
    </div>
  )
}

type PanelProps = {
  className?: string
  studio?: 'lab' | 'math'
  children: ReactNode
  page?: PropertyPage
  pendingText?: InspectorPages['pendingText']
}
export function PropertyPanel({ className = '', studio, children, page: saved, pendingText }: PanelProps) {
  const root = useRef<HTMLDivElement>(null)
  const [localPage] = useState(propertyPage)
  const page = saved ?? localPage
  useLayoutEffect(() => {
    const list = root.current?.querySelector<HTMLElement>(':scope > .scroll')
    if (!list || !saved) return
    list.scrollTop = saved.top
    const remember = () => {
      if (list.clientHeight) saved.top = list.scrollTop
    }
    list.addEventListener('scroll', remember, { passive: true })
    return () => {
      remember()
      list.removeEventListener('scroll', remember)
    }
  }, [saved])
  const [indexing, show] = useState(false)
  const [register] = useState(() => new Map<HTMLElement, SetExpanded>())
  const [fold, setFold] = useState<'none' | 'open' | 'closed'>('none')
  const sections = () => [...register.keys()].filter((e) => !container(e))
  const [refresh] = useState(() => () => {
    const top = sections()
    setFold(
      !top.length
        ? 'none'
        : top.some((e) => directTrigger(e)?.getAttribute('aria-expanded') === 'true')
          ? 'open'
          : 'closed',
    )
  })
  const folded = fold === 'closed'
  function foldAll() {
    for (const section of sections()) register.get(section)?.(folded)
    root.current?.querySelector('.scroll')?.scrollTo({ top: 0 })
  }
  function close(restore = true) {
    show(false)
    if (!restore) return
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLButtonElement>('.property-find')?.focus({ preventScroll: true }),
    )
  }
  function go({ element, section }: PropertyEntry) {
    for (const [section, set] of register) if (section.contains(element)) set(true)
    for (
      let ancestor: HTMLElement | null = element;
      ancestor && ancestor !== root.current;
      ancestor = ancestor.parentElement
    ) {
      if (ancestor instanceof HTMLDetailsElement) ancestor.open = true
    }
    show(false)
    requestAnimationFrame(() => {
      if (!root.current?.contains(element)) return
      const initial = section
        ? (directTrigger(element) ??
          element.querySelector<HTMLElement>(':scope > summary,:scope > button,header button'))
        : element.matches('button,textarea,input')
          ? element
          : (element.querySelector<HTMLElement>(
              'input:enabled,textarea:enabled,button[data-active=true]:enabled,button[aria-pressed=true]:enabled,button[role=combobox]:enabled',
            ) ?? element.querySelector<HTMLElement>('button:enabled'))
      if (initial) initial.focus({ preventScroll: true })
      else {
        if (!element.hasAttribute('tabindex')) element.tabIndex = -1
        element.focus({ preventScroll: true })
      }
      element.scrollIntoView({ block: section ? 'start' : 'center', inline: 'nearest' })
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        element.animate([{ outline: '2px solid #40aaff' }, { outline: '2px solid transparent' }], {
          duration: 1100,
        })
    })
  }
  const nav = {
    page,
    pendingText,
    indexing,
    open: () => show(true),
    register,
    refresh,
    folded,
    canFold: fold !== 'none',
    fold: foldAll,
  }
  return (
    <aside
      className={[studio ? studio + '-inspector' : 'right', 'dialkit-root dialkit-panel-controls', className]
        .join(' ')
        .trim()}
      aria-label={studio === 'lab' ? t('실험 조건') : studio === 'math' ? t('작도 속성') : undefined}
      data-mode="inline"
    >
      <Navigation.Provider value={nav}>
        <div ref={root} className="property-content" inert={indexing}>
          <SectionLevel>{children}</SectionLevel>
        </div>
        {indexing && <PropertyFinder root={root} close={close} go={go} />}
      </Navigation.Provider>
    </aside>
  )
}

export function PropertyTools() {
  const nav = useContext(Navigation)
  if (!nav) return null
  const Fold = nav.folded ? ChevronsUpDown : ChevronsDownUp
  const title = nav.folded ? t('모든 섹션 펼치기') : t('모든 섹션 접기')
  return (
    <div className="property-tools">
      <button
        type="button"
        className="property-find"
        aria-keyshortcuts="Control+Shift+f Meta+Shift+f"
        aria-label={t('속성 찾기')}
        data-ui-hint={t('속성 찾기 · ⌘/Ctrl ⇧ F')}
        onClick={nav.open}
      >
        <Search />
      </button>
      {nav.canFold && (
        <button type="button" aria-label={title} data-ui-hint={title} onClick={nav.fold}>
          <Fold />
        </button>
      )}
    </div>
  )
}
