import { t } from '../../src/i18n/index'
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
      title: t(title),
      section: '에셋' as const,
      group: topic(id),
      aliases: [
        title,
        terms,
        t(terms),
        t(topic(id)),
        standard,
        t('통합과학{0}', course(id)),
        ...controls.flatMap((c) => [c.label, t(c.label)]),
      ].join(' '),
    }
  }),
)

// The experiment view is remounted on each switch. The browser belongs to
// the lab session, so its group visibility and filter survive that remount.
export type LabNavigation = {
  collapsed: Set<string>
  edited: Set<ExperimentId>
  editedOnly: boolean
  keyboard: boolean
}
export const Navigator = memo(function Navigator({
  id,
  choose,
  memory,
  edited,
}: {
  id: ExperimentId
  choose: (id: ExperimentId, selection: LabNavigation) => void
  memory?: LabNavigation
  edited: boolean
}) {
  const [query, search] = useState('')
  const [book, select] = useState<number | 'edited'>(memory?.editedOnly ? 'edited' : course(id))
  const [collapsed, fold] = useState<Set<string>>(() => memory?.collapsed ?? new Set())
  const [active, highlight] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const listId = useId()
  const term = query.trim()
  const changed = new Set(memory?.edited)
  if (edited) changed.add(id)
  else changed.delete(id)
  const editedOnly = !term && book === 'edited'
  const flat = !!term || editedOnly
  const ids = term
    ? searchIndex(term).map((row) => row.id)
    : experimentIds.filter((key) => (editedOnly ? changed.has(key) : course(key) === book))
  const shown = flat ? ids : ids.filter((key) => !collapsed.has(topic(key)))
  function change(value: string) {
    search(value)
    highlight(0)
  }
  function go(key: ExperimentId, keyboard: boolean) {
    const opened = new Set(collapsed)
    opened.delete(topic(key))
    choose(key, { collapsed: opened, edited: changed, editedOnly, keyboard })
    fold(opened)
    select(editedOnly ? 'edited' : course(key))
    change('')
    if (key === id && keyboard)
      requestAnimationFrame(() => {
        list.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus()
      })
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
    <nav className="science-nav" aria-label={t('실험 목록')}>
      <div className="science-search">
        <Search />
        <input
          ref={input}
          type="text"
          value={query}
          aria-label={t('실험 검색')}
          aria-keyshortcuts="Control+f Meta+f"
          placeholder={t('실험·변수 검색')}
          autoComplete="off"
          spellCheck={false}
          aria-controls={listId}
          aria-activedescendant={term && shown[active] ? listId + '-' + shown[active] : undefined}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.keyCode === 229) return
            if (e.key === 'Enter' && shown[active]) {
              e.preventDefault()
              go(shown[active], true)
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
            aria-label={t('검색어 지우기')}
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
            {t('통합과학 {0}', n)}
          </button>
        ))}
        <button
          aria-pressed={editedOnly}
          aria-label={t('변경한 실험')}
          aria-description={t('{0}개 · 조건, 측정 지점 또는 도판 구성을 바꾼 실험', changed.size)}
          data-ui-hint={t('이번에 변경한 실험만 보기')}
          onClick={() => {
            select('edited')
            change('')
          }}
        >
          {t('변경됨 ')}<span>{changed.size}</span>
        </button>
      </div>
      {term && (
        <span className="science-match-count" role="status">
          {t('전체 실험에서 {0}개', shown.length)}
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
        {Array.from(new Set(ids.map((key) => (flat ? '' : topic(key))))).map((group) => {
          const items = ids.filter((key) => !group || topic(key) === group)
          const closed = !!group && collapsed.has(group)
          return (
            <section key={group}>
              {group && (
                <button
                  className="science-topic"
                  aria-expanded={!closed}
                  aria-label={t(group)}
                  data-ui-hint={t('{0} · Alt를 누르고 클릭하면 모든 단원이 함께 접히거나 펼쳐집니다', t(group))}
                  onClick={(e) => {
                    const next = new Set(collapsed)
                    const subjects = e.altKey ? ids.map(topic) : [group]
                    for (const name of subjects) closed ? next.delete(name) : next.add(name)
                    fold(next)
                  }}
                >
                  <ChevronDown />
                  {t(group)}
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
                      aria-label={t(definition(key).title)}
                      aria-current={id === key ? 'true' : undefined}
                      data-edited={changed.has(key) ? '' : undefined}
                      aria-description={changed.has(key) ? t('변경한 실험') : undefined}
                      onClick={(e) => go(key, e.detail === 0)}
                    >
                      <Icon />
                      <span>
                        {t(definition(key).title)}
                        {flat && (
                          <small>
                            {t('통합과학 {0} · {1}', course(key), t(topic(key)))}
                          </small>
                        )}
                      </span>
                    </button>
                  )
                })}
            </section>
          )
        })}
        {!ids.length &&
          (editedOnly ? (
            <p>{t('조건을 바꾸거나 측정 지점을 기록하면 이곳에서 다시 열 수 있습니다.')}</p>
          ) : (
            <p>{t('일치하는 실험이 없습니다. 장치나 변수 이름으로 검색해 보세요.')}</p>
          ))}
      </div>
    </nav>
  )
})
