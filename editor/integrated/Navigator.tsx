import { memo, useId, useLayoutEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowDownToLine,
  AudioWaveform,
  Bug,
  ChartSpline,
  ChevronDown,
  CloudSun,
  Droplets,
  FlaskConical,
  Leaf,
  Lightbulb,
  Magnet,
  Orbit,
  Plug,
  Ruler,
  Search,
  Sunrise,
  Thermometer,
  Waves,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { course, definition, experimentIds, topic, type ExperimentId } from '../../src/integrated/catalog'
import { quickIndex } from '../../src/workspace/quick-search'

const icons: Record<ExperimentId, LucideIcon> = {
  density: Ruler,
  sampling: AudioWaveform,
  spectrum: Sunrise,
  conductivity: Plug,
  quake: Activity,
  fall: ArrowDownToLine,
  impact: ChartSpline,
  osmosis: Waves,
  enzyme: Orbit,
  selection: Bug,
  redox: Zap,
  neutral: FlaskConical,
  heat: Thermometer,
  population: Leaf,
  climate: CloudSun,
  induction: Magnet,
  power: Droplets,
  light: Lightbulb,
}
const searchIndex = quickIndex(
  experimentIds.map((id) => {
    const { title, terms, controls, standard } = definition(id)
    return {
      id,
      title,
      section: '에셋' as const,
      group: topic(id),
      aliases: [terms, standard, '통합과학' + course(id), ...controls.map((c) => c.label)].join(' '),
    }
  }),
)

export const Navigator = memo(function Navigator({
  id,
  choose,
}: {
  id: ExperimentId
  choose: (id: ExperimentId) => void
}) {
  const [query, search] = useState('')
  const [book, select] = useState(course(id))
  const [collapsed, fold] = useState<Set<string>>(() => new Set())
  const [active, highlight] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const listId = useId()
  const term = query.trim()
  const ids = term ? searchIndex(term).map((row) => row.id) : experimentIds.filter((key) => course(key) === book)
  const shown = term ? ids : ids.filter((key) => !collapsed.has(topic(key)))
  function change(value: string) {
    search(value)
    highlight(0)
  }
  function go(key: ExperimentId) {
    choose(key)
    select(course(key))
    change('')
  }
  useLayoutEffect(() => {
    if (!term) return
    list.current?.querySelector<HTMLElement>('[data-highlighted]')?.scrollIntoView({ block: 'nearest' })
  }, [active, term])
  useLayoutEffect(() => {
    if (term) return
    const item = list.current?.querySelector<HTMLElement>('[aria-current="true"]')
    if (item) item.scrollIntoView({ block: 'nearest' })
    else list.current?.scrollTo(0, 0)
  }, [term, book])
  return (
    <nav className="science-nav" aria-label="실험 목록">
      <div className="science-search">
        <Search />
        <input
          ref={input}
          type="text"
          value={query}
          aria-label="실험 검색"
          aria-keyshortcuts="Control+f Meta+f"
          placeholder="실험·변수 검색"
          autoComplete="off"
          spellCheck={false}
          aria-controls={listId}
          aria-activedescendant={term && shown[active] ? listId + '-' + shown[active] : undefined}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.keyCode === 229) return
            if (e.key === 'Enter' && shown[active]) {
              e.preventDefault()
              go(shown[active])
              return
            }
            if (e.key === 'Escape') {
              e.preventDefault()
              change('')
              if (!query) e.currentTarget.closest<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true })
              return
            }
            if (!shown.length || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return
            e.preventDefault()
            if (term) highlight((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length)
            else list.current?.querySelector<HTMLElement>('[data-experiment]')?.focus()
          }}
        />
        {query ? (
          <button
            onClick={() => {
              change('')
              input.current?.focus()
            }}
            aria-label="검색어 지우기"
          >
            <X />
          </button>
        ) : (
          <kbd aria-hidden="true">{/Mac/.test(navigator.platform) ? '⌘F' : 'Ctrl F'}</kbd>
        )}
      </div>
      <div className="science-books">
        {[1, 2].map((n) => (
          <button
            key={n}
            aria-pressed={!term && n === book}
            onClick={() => {
              select(n)
              change('')
            }}
          >
            통합과학 {n}
          </button>
        ))}
      </div>
      {term && (
        <span className="science-match-count" role="status">
          전체 실험에서 {shown.length}개
        </span>
      )}
      <div
        className="science-list"
        id={listId}
        ref={list}
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.nativeEvent.isComposing) return
          if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
          const target = e.target as HTMLButtonElement
          e.preventDefault()
          e.stopPropagation()
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            if (target.hasAttribute('aria-expanded')) {
              if (target.getAttribute('aria-expanded') !== String(e.key === 'ArrowRight')) target.click()
            } else if (e.key === 'ArrowLeft') {
              target.closest('section')?.querySelector<HTMLButtonElement>('.science-topic')?.focus()
            }
            return
          }
          const buttons = Array.from(e.currentTarget.querySelectorAll('button'))
          const index = buttons.indexOf(target)
          const n =
            e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : index + (e.key === 'ArrowUp' ? -1 : 1)
          if (n < 0) input.current?.focus()
          else buttons[n]?.focus()
        }}
      >
        {Array.from(new Set(ids.map((key) => (term ? '' : topic(key))))).map((group) => {
          const items = ids.filter((key) => !group || topic(key) === group)
          const closed = !!group && collapsed.has(group)
          return (
            <section key={group}>
              {group && (
                <button
                  className="science-topic"
                  aria-expanded={!closed}
                  aria-label={group}
                  onClick={(e) => {
                    const next = new Set(collapsed)
                    const subjects = e.altKey ? ids.map(topic) : [group]
                    for (const name of subjects) closed ? next.delete(name) : next.add(name)
                    fold(next)
                  }}
                >
                  <ChevronDown />
                  {group}
                  <small>{items.length}</small>
                </button>
              )}
              {!closed &&
                items.map((key, i) => {
                  const Icon = icons[key]
                  return (
                    <button
                      key={key}
                      id={listId + '-' + key}
                      className="science-experiment"
                      data-experiment={key}
                      data-highlighted={term && i === active ? '' : undefined}
                      aria-label={definition(key).title}
                      aria-current={id === key ? 'true' : undefined}
                      onClick={() => go(key)}
                    >
                      <Icon />
                      <span>
                        {definition(key).title}
                        {term && (
                          <small>
                            통합과학 {course(key)} · {topic(key)}
                          </small>
                        )}
                      </span>
                    </button>
                  )
                })}
            </section>
          )
        })}
        {!ids.length && <p>일치하는 실험이 없습니다. 장치나 변수 이름으로 검색해 보세요.</p>}
      </div>
    </nav>
  )
})
